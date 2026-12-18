/**
 * Deterministic seeded RNG + tiny math helpers shared by the Soulspire scene.
 * Everything procedural in `scene/**` derives from these, so the city looks
 * identical on every load.
 */

export type Rng = () => number;

/** Fast deterministic PRNG (mulberry32). Returns floats in [0, 1). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform float in [min, max). */
export function randRange(rand: Rng, min: number, max: number): number {
  return min + rand() * (max - min);
}

/** Uniform integer in [min, max] (inclusive). */
export function randInt(rand: Rng, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

/** Clamp to [min, max]. */
export function clamp(x: number, min: number, max: number): number {
  return x < min ? min : x > max ? max : x;
}

/** Linear interpolation. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smooth 0..1 easing (clamped). */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Frame-rate independent lerp factor for `exp(-rate * dt)` smoothing. */
export function dampFactor(dt: number, rate: number): number {
  return 1 - Math.exp(-rate * dt);
}
