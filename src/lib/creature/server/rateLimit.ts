/**
 * SERVER-ONLY. Best-effort, in-memory rate limiting.
 *
 * On Vercel each function instance has its own memory, and instances come and go,
 * so this slows down casual abuse from one visitor but is NOT a guarantee.
 * Before public deployment, add a platform-level rule (see docs/PHASE-2.md).
 */

interface Window {
  limit: number;
  ms: number;
}

const WINDOWS: Record<'visitor' | 'device' | 'global', Window[]> = {
  visitor: [
    { limit: 8, ms: 60_000 },
    { limit: 60, ms: 60 * 60_000 },
  ],
  device: [{ limit: 30, ms: 60_000 }],
  // Cap for this instance as a whole, whoever is asking.
  global: [{ limit: 400, ms: 60 * 60_000 }],
};

const hits = new Map<string, number[]>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 5 * 60_000) return;
  lastSweep = now;
  for (const [key, times] of hits) {
    if (times.every((t) => now - t > 60 * 60_000)) hits.delete(key);
  }
}

/** Seconds until the next request is allowed, or 0 if this one may proceed. */
function check(key: string, windows: Window[], now: number): number {
  const times = (hits.get(key) ?? []).filter((t) => now - t < 60 * 60_000);
  for (const { limit, ms } of windows) {
    const inWindow = times.filter((t) => now - t < ms);
    if (inWindow.length >= limit) return Math.ceil((inWindow[0]! + ms - now) / 1000);
  }
  return 0;
}

function record(key: string, now: number) {
  const times = hits.get(key) ?? [];
  times.push(now);
  hits.set(key, times);
}

export function takeRateLimit(kind: 'visitor' | 'device', id: string): { ok: true } | { ok: false; retryAfter: number } {
  const now = Date.now();
  sweep(now);
  const key = `${kind}:${id}`;
  const retryAfter = Math.max(check(key, WINDOWS[kind], now), check('global', WINDOWS.global, now));
  if (retryAfter > 0) return { ok: false, retryAfter };
  record(key, now);
  record('global', now);
  return { ok: true };
}
