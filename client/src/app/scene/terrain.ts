/**
 * Deterministic seeded RNG (mulberry32) + value-noise helpers used to build
 * the procedural mountain. Same seed → same mountain, every load.
 */

/** Small fast deterministic PRNG. Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hashes a string into a 32-bit seed (FNV-1a style). */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Piecewise-linear 1D value noise with smoothstep interpolation. */
export function makeRidgeNoise(seed: number): (x: number) => number {
  const rand = mulberry32(seed);
  const anchors: number[] = [];
  for (let i = 0; i < 64; i++) anchors.push(rand());
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  return (x: number): number => {
    const xf = Math.floor(x);
    const frac = x - xf;
    const i0 = ((xf % 64) + 64) % 64;
    const i1 = (i0 + 1) % 64;
    const a = anchors[i0];
    const b = anchors[i1];
    return a + (b - a) * smooth(frac);
  };
}
