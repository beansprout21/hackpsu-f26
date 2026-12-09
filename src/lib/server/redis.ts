// Shared Upstash Redis client. Upstash names first, then the Vercel Marketplace (KV_*) names;
// null when neither is configured (callers fall back to in-memory state).
import { Redis } from "@upstash/redis";

let client: Redis | null | undefined;

export function getRedis(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  client = url && token ? new Redis({ url, token, enableTelemetry: false }) : null;
  return client;
}
