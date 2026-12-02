// ─── A limit on the shared server key ────────────────────────────────────────
//
// The live demo lets anyone use the server's AI key. This caps how often one
// address can call it, so a script can't run up the bill. Requests that bring
// the user's own key are never limited. The count lives in the server's memory:
// it resets when an instance restarts, which is fine for a soft limit.

/**
 * Returns `allow(key, now?)`: true while `key` has made fewer than `limit`
 * calls in the last `windowMs`, and records the call; false once it hasn't.
 * Keeps at most `maxKeys` keys, forgetting the oldest first.
 */
export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 5000,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}) {
  const hits = new Map<string, number[]>();

  return function allow(key: string, now: number = Date.now()): boolean {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    // Re-inserting moves the key to the end, so the first key is the stalest
    hits.delete(key);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    while (hits.size > maxKeys) {
      const stalest = hits.keys().next().value;
      if (stalest === undefined) break;
      hits.delete(stalest);
    }
    return true;
  };
}

/** Calls per address per hour on the shared key: plenty for a person, not for a script */
export const SERVER_KEY_LIMIT = 40;

export const serverKeyLimiter = createRateLimiter({
  limit: SERVER_KEY_LIMIT,
  windowMs: 60 * 60 * 1000,
});

/** The caller's address as the hosting platform reports it */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || "unknown";
  return headers.get("x-real-ip") ?? "unknown";
}
