// Simple sliding-window in-memory rate limiter. Survives for the
// lifetime of a single Next process. For a horizontally-scaled
// deployment, swap this for Redis; for a single-container prod, this
// is enough to stop trivial brute-force.

interface Bucket {
  windowStart: number;
  count: number;
}

const buckets = new Map<string, Bucket>();
// Housekeep occasionally so the Map doesn't grow unboundedly for
// low-traffic apps that live for days.
let housekeepAt = 0;

function housekeep(now: number) {
  if (now < housekeepAt) return;
  housekeepAt = now + 5 * 60 * 1000;
  for (const [key, bucket] of buckets) {
    if (now - bucket.windowStart > 60 * 60 * 1000) buckets.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export function rateLimit(
  key: string,
  opts: { limit: number; windowMs: number }
): RateLimitResult {
  const now = Date.now();
  housekeep(now);

  const existing = buckets.get(key);
  if (!existing || now - existing.windowStart >= opts.windowMs) {
    buckets.set(key, { windowStart: now, count: 1 });
    return { allowed: true, remaining: opts.limit - 1, retryAfterMs: 0 };
  }

  existing.count += 1;
  if (existing.count > opts.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: opts.windowMs - (now - existing.windowStart),
    };
  }

  return {
    allowed: true,
    remaining: opts.limit - existing.count,
    retryAfterMs: 0,
  };
}

export function clientIp(headers: Headers): string {
  // Caddy forwards the real client IP as X-Forwarded-For.
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "unknown";
}
