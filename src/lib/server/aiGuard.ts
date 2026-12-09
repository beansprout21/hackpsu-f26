// AI rate limit + spend guard. Every AI route runs inside withAiGuard(); getClient() returns null
// when the guard denies the request, so the route uses its existing template fallback. The app keeps
// working; only the AI wording is skipped. Never logs IPs, questions, or plan data.
//
// Limits (all env-overridable, server-only):
//   AI_RATE_LIMIT_PER_10MIN   per IP per route, default per route below
//   AI_DAILY_BUDGET_USD       estimated Anthropic spend per UTC day across all users, default 1.50
//   AI_DAILY_CALL_CAP         AI calls per UTC day across all users, default 400 (second backstop)
// Counters live in Upstash Redis when configured (shared across serverless instances); otherwise in
// memory (per instance, so the effective limit is higher, but still bounded per instance).
import { AsyncLocalStorage } from "node:async_hooks";
import { getRedis } from "./redis";

export type AiRoute = "chat" | "plan" | "profile" | "extract";

const WINDOW_SECONDS = 10 * 60;
const DEFAULT_PER_WINDOW: Record<AiRoute, number> = { chat: 30, plan: 8, profile: 8, extract: 6 };
const DEFAULT_DAILY_BUDGET_USD = 1.5;
const DEFAULT_DAILY_CALL_CAP = 400;

// USD per million tokens (input, output), from Anthropic's published pricing (cached 2026-11-03).
// Unknown models price as Opus 5.5 so the estimate errs high.
const PRICES: Record<string, [number, number]> = {
  "claude-sonnet-5-5": [2, 10],
  "claude-sonnet-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-opus-5-5": [4, 20],
};
const FALLBACK_PRICE: [number, number] = [4, 20];

export type GuardDecision = { allowed: true } | { allowed: false; reason: "rate_limited" | "daily_budget" | "daily_calls" };

interface GuardStore {
  decision: GuardDecision;
}
const als = new AsyncLocalStorage<GuardStore>();

const num = (v: string | undefined, d: number) => {
  const n = v === undefined || v === "" ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};
export const limits = () => ({
  perWindow: (route: AiRoute) => num(process.env.AI_RATE_LIMIT_PER_10MIN, DEFAULT_PER_WINDOW[route]),
  budgetMicroUsd: Math.round(num(process.env.AI_DAILY_BUDGET_USD, DEFAULT_DAILY_BUDGET_USD) * 1e6),
  callCap: num(process.env.AI_DAILY_CALL_CAP, DEFAULT_DAILY_CALL_CAP),
});

// ---------- counter store: Redis when configured, else memory ----------
interface Counter {
  incr(key: string, by: number, ttlSeconds: number): Promise<number>;
  get(key: string): Promise<number>;
}

const mem = new Map<string, { value: number; expires: number }>();
const memoryCounter: Counter = {
  async incr(key, by, ttl) {
    const now = Date.now();
    const cur = mem.get(key);
    const live = cur && cur.expires > now ? cur : { value: 0, expires: now + ttl * 1000 };
    live.value += by;
    mem.set(key, live);
    return live.value;
  },
  async get(key) {
    const cur = mem.get(key);
    return cur && cur.expires > Date.now() ? cur.value : 0;
  },
};

function redisCounter(): Counter | null {
  const redis = getRedis();
  if (!redis) return null;
  return {
    async incr(key, by, ttl) {
      const value = await redis.incrby(key, by);
      if (value === by) await redis.expire(key, ttl);
      return value;
    },
    async get(key) {
      return Number((await redis.get<number>(key)) ?? 0);
    },
  };
}

// Redis errors fall back to memory for that call: a Redis outage must not take AI down or let it run unbounded.
async function withCounter<T>(fn: (c: Counter) => Promise<T>): Promise<T> {
  const r = redisCounter();
  if (r) {
    try {
      return await fn(r);
    } catch (error) {
      console.warn(`[ai-guard] redis error (${error instanceof Error ? error.name : "unknown"}); using memory`);
    }
  }
  return fn(memoryCounter);
}

// Test hook: clears in-memory counters.
export function resetGuardMemory() {
  mem.clear();
}

const day = () => new Date().toISOString().slice(0, 10);
const DAY_TTL = 2 * 24 * 60 * 60;
const spendKey = () => `ai:spend:${day()}`;
const callsKey = () => `ai:calls:${day()}`;

// Client identity for rate limiting: first X-Forwarded-For hop (Vercel sets it), else X-Real-IP.
// Only a short hash-like bucket key is stored, never logged.
export function clientKey(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || request.headers.get("x-real-ip")?.trim() || "unknown";
  return ip.slice(0, 64);
}

export async function checkGuard(request: Request, route: AiRoute): Promise<GuardDecision> {
  const l = limits();
  return withCounter(async (c) => {
    const [spent, calls] = await Promise.all([c.get(spendKey()), c.get(callsKey())]);
    if (spent >= l.budgetMicroUsd) return { allowed: false, reason: "daily_budget" } as const;
    if (calls >= l.callCap) return { allowed: false, reason: "daily_calls" } as const;
    const bucket = Math.floor(Date.now() / 1000 / WINDOW_SECONDS);
    const hits = await c.incr(`ai:rl:${route}:${clientKey(request)}:${bucket}`, 1, WINDOW_SECONDS + 5);
    if (hits > l.perWindow(route)) return { allowed: false, reason: "rate_limited" } as const;
    return { allowed: true } as const;
  });
}

// Runs a route handler with the guard decision in scope. getClient() reads it via aiGuardDenied().
export async function withAiGuard<T>(request: Request, route: AiRoute, fn: (decision: GuardDecision) => Promise<T>): Promise<T> {
  let decision: GuardDecision;
  try {
    decision = await checkGuard(request, route);
  } catch {
    decision = { allowed: true };
  }
  if (!decision.allowed) console.log(`[ai-guard] route=${route} denied reason=${decision.reason}`);
  return als.run({ decision }, () => fn(decision));
}

// Why AI is off for the current request, or null when it may run (or outside any guarded route).
export function aiGuardDenied(): string | null {
  const d = als.getStore()?.decision;
  return d && !d.allowed ? d.reason : null;
}

export function estimateMicroUsd(model: string, usage: { input_tokens?: number | null; output_tokens?: number | null; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null } | undefined): number {
  if (!usage) return 0;
  const [inP, outP] = PRICES[model] ?? FALLBACK_PRICE;
  const input = (usage.input_tokens ?? 0) + 1.25 * (usage.cache_creation_input_tokens ?? 0) + 0.1 * (usage.cache_read_input_tokens ?? 0);
  return Math.ceil(input * inP + (usage.output_tokens ?? 0) * outP); // tokens x $/MTok = micro-USD
}

// Records one finished AI call against today's budget. Never throws.
export async function recordAiUsage(model: string, usage: Parameters<typeof estimateMicroUsd>[1]): Promise<void> {
  const micro = estimateMicroUsd(model, usage);
  try {
    await withCounter(async (c) => {
      await Promise.all([c.incr(spendKey(), micro, DAY_TTL), c.incr(callsKey(), 1, DAY_TTL)]);
    });
  } catch {
    // Accounting must never break a user's answer.
  }
}

export async function todaysUsage(): Promise<{ microUsd: number; calls: number }> {
  return withCounter(async (c) => ({ microUsd: await c.get(spendKey()), calls: await c.get(callsKey()) }));
}
