export interface CacheEnv {
  PORTFOLIO_KV?: KVNamespace;
}

const memoryRateMap = new Map<string, { count: number; resetAt: number }>();
const memoryCache = new Map<string, { value: string; expiresAt: number }>();

/**
 * Per-IP sliding-window rate limiter using Cloudflare KV in prod
 * and an in-memory isolate fallback during local preview.
 */
export async function checkRateLimit(
  env: CacheEnv,
  ip: string,
  bucket: string,
  maxRequests = 25,
  windowSeconds = 60
): Promise<{ allowed: boolean; remaining: number }> {
  const now = Date.now();
  const key = `rl:${bucket}:${ip}`;

  if (env.PORTFOLIO_KV) {
    try {
      const existing = await env.PORTFOLIO_KV.get(key);
      const count = existing ? parseInt(existing, 10) : 0;
      if (count >= maxRequests) {
        return { allowed: false, remaining: 0 };
      }
      await env.PORTFOLIO_KV.put(key, String(count + 1), {
        expirationTtl: windowSeconds,
      });
      return { allowed: true, remaining: Math.max(0, maxRequests - count - 1) };
    } catch {
      // Fall through to in-memory limiter if KV errors
    }
  }

  const entry = memoryRateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    memoryRateMap.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return { allowed: true, remaining: Math.max(0, maxRequests - entry.count) };
}

export async function getCachedValue(env: CacheEnv, key: string): Promise<string | null> {
  if (env.PORTFOLIO_KV) {
    try {
      return await env.PORTFOLIO_KV.get(key);
    } catch {
      // Fall back
    }
  }
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value;
}

export async function setCachedValue(
  env: CacheEnv,
  key: string,
  value: string,
  ttlSeconds: number
): Promise<void> {
  if (env.PORTFOLIO_KV) {
    try {
      await env.PORTFOLIO_KV.put(key, value, { expirationTtl: ttlSeconds });
      return;
    } catch {
      // Fall back
    }
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}
