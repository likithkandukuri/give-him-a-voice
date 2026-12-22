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

type Kind = 'visitor' | 'device' | 'speak';

const WINDOWS: Record<Kind | 'global' | 'global-speak', Window[]> = {
  visitor: [
    { limit: 8, ms: 60_000 },
    { limit: 60, ms: 60 * 60_000 },
  ],
  device: [{ limit: 30, ms: 60_000 }],
  // /api/creature-speak: turning a reply into the robot's voice. Counted separately from
  // questions, so playing a reply aloud never uses up a visitor's chat allowance.
  speak: [
    { limit: 20, ms: 60_000 },
    { limit: 150, ms: 60 * 60_000 },
  ],
  // Cap for this instance as a whole, whoever is asking.
  global: [{ limit: 400, ms: 60 * 60_000 }],
  'global-speak': [{ limit: 1000, ms: 60 * 60_000 }],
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

export function takeRateLimit(kind: Kind, id: string): { ok: true } | { ok: false; retryAfter: number } {
  const now = Date.now();
  sweep(now);
  const key = `${kind}:${id}`;
  const globalKey = kind === 'speak' ? 'global-speak' : 'global';
  const retryAfter = Math.max(check(key, WINDOWS[kind], now), check(globalKey, WINDOWS[globalKey], now));
  if (retryAfter > 0) return { ok: false, retryAfter };
  record(key, now);
  record(globalKey, now);
  return { ok: true };
}
