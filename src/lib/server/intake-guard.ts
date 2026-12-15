import { createHash } from "node:crypto";
import { INTAKE_RESERVATION_MICRODOLLARS } from "./intake-provider";

export const INTAKE_DAILY_CAP_MICRODOLLARS = 5_000_000;
export const INTAKE_RATE_LIMIT = 5;
export const INTAKE_RATE_WINDOW_SECONDS = 600;
export type GuardResult = "allowed" | "rate-limit" | "daily-cap";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 32);

// Atomic admission, before any paid call. Failed or timed-out attempts are not
// refunded, since a provider may have billed work even without a usable answer.
export const INTAKE_GUARD_SCRIPT = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
local attempts = tonumber(redis.call('GET', KEYS[2]) or '0')
if attempts >= tonumber(ARGV[1]) then return 'rate-limit' end
if used + tonumber(ARGV[3]) > tonumber(ARGV[4]) then return 'daily-cap' end
redis.call('INCRBY', KEYS[1], ARGV[3])
redis.call('EXPIRE', KEYS[1], 172800)
local current = redis.call('INCR', KEYS[2])
if current == 1 then redis.call('EXPIRE', KEYS[2], ARGV[2]) end
return 'allowed'
`;

export function createDevelopmentGuard() {
  const rates = new Map<string, { count: number; until: number }>();
  const budgets = new Map<string, { day: string; used: number }>();
  return (apiKey: string, ip: string, now = Date.now()): GuardResult => {
    const day = new Date(now).toISOString().slice(0, 10);
    const key = hash(apiKey);
    const rateKey = `${key}:${hash(ip)}`;
    for (const [id, rate] of rates) if (rate.until <= now) rates.delete(id);
    const rate = rates.get(rateKey) ?? {
      count: 0,
      until: now + INTAKE_RATE_WINDOW_SECONDS * 1000,
    };
    const budget =
      budgets.get(key)?.day === day ? budgets.get(key)! : { day, used: 0 };
    if (
      rate.count >= INTAKE_RATE_LIMIT ||
      (rates.size >= 10_000 && !rates.has(rateKey))
    )
      return "rate-limit";
    if (
      budget.used + INTAKE_RESERVATION_MICRODOLLARS >
      INTAKE_DAILY_CAP_MICRODOLLARS
    )
      return "daily-cap";
    rates.set(rateKey, { ...rate, count: rate.count + 1 });
    budgets.set(key, {
      day,
      used: budget.used + INTAKE_RESERVATION_MICRODOLLARS,
    });
    return "allowed";
  };
}
const developmentGuard = createDevelopmentGuard();

export async function reserveIntakeAttempt(
  apiKey: string,
  ip: string,
  env: NodeJS.ProcessEnv = process.env,
  fetcher: typeof fetch = fetch,
): Promise<GuardResult> {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token && env.NODE_ENV !== "production")
    return developmentGuard(apiKey, ip);
  if (!url || !token || new URL(url).protocol !== "https:")
    throw new Error("Shared intake guard is not configured");
  const key = hash(apiKey);
  const day = new Date().toISOString().slice(0, 10);
  // The common hash tag keeps both keys in one Redis cluster slot.
  const prefix = `trim:intake:{${key}}`;
  const response = await fetcher(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      "EVAL",
      INTAKE_GUARD_SCRIPT,
      "2",
      `${prefix}:budget:${day}`,
      `${prefix}:ip:${hash(ip)}`,
      String(INTAKE_RATE_LIMIT),
      String(INTAKE_RATE_WINDOW_SECONDS),
      String(INTAKE_RESERVATION_MICRODOLLARS),
      String(INTAKE_DAILY_CAP_MICRODOLLARS),
    ]),
    signal: AbortSignal.timeout(3000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Intake guard unavailable");
  const body = await response.json();
  if (
    body.error ||
    !["allowed", "rate-limit", "daily-cap"].includes(body.result)
  )
    throw new Error("Invalid intake guard response");
  return body.result;
}
