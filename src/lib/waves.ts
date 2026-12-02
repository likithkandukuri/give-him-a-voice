/** Deterministic waveform shapes for the "silence to voice" visuals. */

function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** A hand-drawn-looking speech waveform as an SVG path, centred on height / 2. */
export function inkWavePath(width: number, height: number, seed = 3): string {
  const rand = random(seed);
  const mid = height / 2;
  const points: string[] = [];
  const step = 5;
  for (let x = 0, i = 0; x <= width; x += step, i++) {
    // Syllable-like swells: an envelope that rises and falls several times.
    const envelope = Math.abs(Math.sin((x / width) * Math.PI * 3.2)) * 0.85 + 0.1;
    const amp = (mid - 4) * envelope * (0.45 + rand() * 0.55);
    const y = mid + (i % 2 === 0 ? -amp : amp);
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return points.join(' ');
}

/** Bar heights between 0.2 and 1 for an animated level meter. */
export function barHeights(count: number, seed = 5): number[] {
  const rand = random(seed);
  return Array.from({ length: count }, (_, i) => {
    const envelope = Math.abs(Math.sin((i / count) * Math.PI * 2.4)) * 0.6 + 0.3;
    return Math.min(1, Math.max(0.2, envelope * (0.6 + rand() * 0.5)));
  });
}
