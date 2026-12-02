/**
 * Builds a CSS clip-path polygon with ragged, torn-paper edges.
 * Deterministic: the same seed always tears the same way, so builds are stable.
 */

function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

interface TornOptions {
  top?: boolean;
  bottom?: boolean;
  /** Deepest tear, in pixels. */
  depth?: number;
  /** Points per edge. */
  steps?: number;
}

export function tornClip(seed: number, { top = true, bottom = true, depth = 9, steps = 34 }: TornOptions = {}): string {
  const rand = random(seed);
  const edge = (y: (d: number) => string, reverse: boolean) => {
    const points: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = ((reverse ? steps - i : i) / steps) * 100;
      // Mostly shallow nicks with the occasional deeper bite.
      const d = rand() < 0.18 ? depth * (0.6 + rand() * 0.4) : depth * rand() * 0.45;
      points.push(`${x.toFixed(2)}% ${y(d)}`);
    }
    return points;
  };
  const topEdge = top ? edge((d) => `${d.toFixed(1)}px`, false) : ['0% 0%', '100% 0%'];
  const bottomEdge = bottom ? edge((d) => `calc(100% - ${d.toFixed(1)}px)`, true) : ['100% 100%', '0% 100%'];
  return `polygon(${[...topEdge, ...bottomEdge].join(', ')})`;
}
