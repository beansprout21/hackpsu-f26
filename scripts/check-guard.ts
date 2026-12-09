// AI rate limit + spend guard checks (no network, no AI). Run: npx tsx scripts/check-guard.ts
// Forces the in-memory counter (Redis env unset) and a fake API key so getClient() would otherwise build a client.
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.KV_REST_API_URL;
delete process.env.AI_DISABLED;
process.env.ANTHROPIC_API_KEY = "test-key-not-used";

import { getClient } from "@/lib/ai/client";
import { aiGuardDenied, checkGuard, estimateMicroUsd, recordAiUsage, resetGuardMemory, todaysUsage, withAiGuard } from "@/lib/server/aiGuard";

let failures = 0;
const ok = (name: string, pass: boolean, detail = "") => {
  if (!pass) failures++;
  console.log(`  ${pass ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const req = (ip: string) => new Request("http://localhost/api/chat", { method: "POST", headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } });

async function main() {
  console.log("# ai guard");

  // 1. Per-IP, per-route window.
  resetGuardMemory();
  process.env.AI_RATE_LIMIT_PER_10MIN = "3";
  const results = [];
  for (let i = 0; i < 5; i++) results.push((await checkGuard(req("1.1.1.1"), "chat")).allowed);
  ok("rate limit: first 3 allowed, then denied", JSON.stringify(results) === JSON.stringify([true, true, true, false, false]), JSON.stringify(results));
  ok("rate limit: other IP unaffected", (await checkGuard(req("2.2.2.2"), "chat")).allowed);
  ok("rate limit: other route unaffected", (await checkGuard(req("1.1.1.1"), "plan")).allowed);
  const denied = await checkGuard(req("1.1.1.1"), "chat");
  ok("rate limit: reason is rate_limited", !denied.allowed && denied.reason === "rate_limited");
  delete process.env.AI_RATE_LIMIT_PER_10MIN;

  // 2. getClient() inside a guarded request.
  resetGuardMemory();
  process.env.AI_RATE_LIMIT_PER_10MIN = "1";
  const first = await withAiGuard(req("3.3.3.3"), "chat", async () => ({ client: getClient() !== null, denied: aiGuardDenied() }));
  const second = await withAiGuard(req("3.3.3.3"), "chat", async () => ({ client: getClient() !== null, denied: aiGuardDenied() }));
  ok("getClient: allowed request gets a client", first.client && first.denied === null);
  ok("getClient: limited request gets null (template fallback)", !second.client && second.denied === "rate_limited");
  ok("getClient: outside a guarded route is unaffected", getClient() !== null && aiGuardDenied() === null);
  delete process.env.AI_RATE_LIMIT_PER_10MIN;

  // 3. Cost estimate.
  ok("estimate: Sonnet 5.5 1M in + 100k out = $3.00", estimateMicroUsd("claude-sonnet-5-5", { input_tokens: 1_000_000, output_tokens: 100_000 }) === 3_000_000);
  ok("estimate: Haiku 5.5 is cheap", estimateMicroUsd("claude-haiku-5-5", { input_tokens: 2000, output_tokens: 500 }) === 450);
  ok("estimate: unknown model prices high (Opus)", estimateMicroUsd("claude-mystery", { input_tokens: 1000, output_tokens: 0 }) === 4000);
  ok("estimate: missing usage is 0", estimateMicroUsd("claude-sonnet-5-5", undefined) === 0);

  // 4. Daily budget.
  resetGuardMemory();
  process.env.AI_DAILY_BUDGET_USD = "0.01";
  ok("budget: allowed under budget", (await checkGuard(req("4.4.4.4"), "plan")).allowed);
  await recordAiUsage("claude-sonnet-5-5", { input_tokens: 3000, output_tokens: 600 }); // 6000 + 6000 = $0.012
  const usage = await todaysUsage();
  ok("budget: usage recorded", usage.microUsd === 12_000 && usage.calls === 1, JSON.stringify(usage));
  const over = await checkGuard(req("5.5.5.5"), "plan");
  ok("budget: denied once spent >= budget, for every IP", !over.allowed && over.reason === "daily_budget");
  delete process.env.AI_DAILY_BUDGET_USD;

  // 5. Daily call cap.
  resetGuardMemory();
  process.env.AI_DAILY_CALL_CAP = "2";
  await recordAiUsage("claude-haiku-5-5", { input_tokens: 10, output_tokens: 10 });
  ok("call cap: allowed under cap", (await checkGuard(req("6.6.6.6"), "chat")).allowed);
  await recordAiUsage("claude-haiku-5-5", { input_tokens: 10, output_tokens: 10 });
  const capped = await checkGuard(req("6.6.6.6"), "chat");
  ok("call cap: denied at cap", !capped.allowed && capped.reason === "daily_calls");
  delete process.env.AI_DAILY_CALL_CAP;

  // 6. Bad env values fall back to defaults instead of disabling the guard.
  resetGuardMemory();
  process.env.AI_DAILY_BUDGET_USD = "abc";
  ok("env: non-numeric budget uses the default", (await checkGuard(req("7.7.7.7"), "chat")).allowed);
  delete process.env.AI_DAILY_BUDGET_USD;

  console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
  process.exit(failures ? 1 : 0);
}

main();
