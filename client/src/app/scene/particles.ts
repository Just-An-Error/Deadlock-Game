/**
 * Particle layers for the Soulspire scene: high star field, drifting ember and
 * soul motes around the Patron's tower, and the gold celebration burst.
 * Pure three.js Points systems with deterministic seeds for the ambient layers.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  PointsMaterial,
  type Texture,
} from 'three';
import { mulberry32, randRange, type Rng } from './rng';

/** A built Points layer whose draw count 'low' quality may shrink. */
export interface PointsLayer {
  points: Points;
  material: PointsMaterial;
  count: number;
}

/** Deterministic per-particle float in [0, 1) derived from index + salt. */
function hash01(i: number, salt: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/**
 * Star field: a wide dome of soft dots high above the skyline. A few are warm
 * amber, most are cold white-blue. Twinkles only on 'high' quality.
 */
export function buildStars(count: number, dot: Texture): PointsLayer {
  const rand = mulberry32(0x57a2c0de);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const cool = new Color(0xbdd0ec);
  const warm = new Color(0xffd9a8);
  const c = new Color();
  const radius = 820;
  for (let i = 0; i < count; i++) {
    const elevation = Math.asin(0.06 + rand() * 0.92); // 3°..~80°
    const azimuth = (rand() - 0.5) * 2.3; // mostly in front of the camera
    const ce = Math.cos(elevation);
    positions[i * 3] = Math.sin(azimuth) * ce * radius;
    positions[i * 3 + 1] = Math.sin(elevation) * radius;
    positions[i * 3 + 2] = -Math.cos(azimuth) * ce * radius;
    const isWarm = rand() < 0.12;
    const bright = 0.35 + rand() * 0.65;
    c.copy(isWarm ? warm : cool).multiplyScalar(bright * (rand() < 0.08 ? 1.6 : 1));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const material = new PointsMaterial({
    size: 2.1,
    map: dot,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexColors: true,
    sizeAttenuation: false,
    fog: false,
  });
  const points = new Points(geometry, material);
  points.renderOrder = -5;
  points.frustumCulled = false;
  return { points, material, count };
}

/** Star twinkle: subtle global size shimmer (skipped in 'low' quality). */
export function updateStars(layer: PointsLayer, time: number): void {
  layer.material.size = 2.1 * (0.86 + 0.14 * Math.sin(time * 1.6));
}

/**
 * Ember / soul motes: amber and teal additive embers rising through the tower
 * precinct. `count` is the high-quality count; 'low' halves it via drawRange.
 */
export function buildSoulMotes(count: number, dot: Texture, rng: Rng = mulberry32(0x5eed01)): PointsLayer {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const amber = new Color(0xffbf5e);
  const amberHi = new Color(0xffd98a);
  const teal = new Color(0x3fd0a4);
  const tealDim = new Color(0x2a9c8c);
  const c = new Color();
  for (let i = 0; i < count; i++) {
    positions[i * 3] = randRange(rng, -118, 118);
    positions[i * 3 + 1] = randRange(rng, 4, 182);
    positions[i * 3 + 2] = randRange(rng, -22, 105);
    const roll = rng();
    if (roll < 0.3) c.copy(rng() < 0.4 ? tealDim : teal);
    else c.copy(rng() < 0.35 ? amberHi : amber);
    const bright = 0.55 + rng() * 0.45;
    colors[i * 3] = c.r * bright;
    colors[i * 3 + 1] = c.g * bright;
    colors[i * 3 + 2] = c.b * bright;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const material = new PointsMaterial({
    size: 1.65,
    map: dot,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexColors: true,
    sizeAttenuation: true,
    fog: false,
  });
  const points = new Points(geometry, material);
  points.renderOrder = 8;
  points.frustumCulled = false;
  return { points, material, count };
}

/** Advances the ember drift: slow rise, gentle sway, vertical wrap-around. */
export function updateSoulMotes(layer: PointsLayer, time: number, dt: number, visibleCount: number): void {
  const attr = layer.points.geometry.getAttribute('position') as BufferAttribute;
  const array = attr.array as Float32Array;
  const n = Math.min(visibleCount, attr.count);
  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    const speed = 1.3 + (i % 9) * 0.24;
    let y = array[i3 + 1]! + speed * dt;
    if (y > 186) y = 2;
    array[i3 + 1] = y;
    array[i3] = array[i3]! + Math.sin(time * 0.32 + i * 0.41) * 0.55 * dt;
    array[i3 + 2] = array[i3 + 2]! + Math.cos(time * 0.27 + i * 0.57) * 0.4 * dt;
  }
  attr.needsUpdate = true;
}

/**
 * Golden celebration burst: ~220 gold / white-hot sparks erupting from the
 * Patron's eye and rising past the spire before fading.
 */
export class CelebrationBurst {
  readonly points: Points;
  readonly count: number;
  private readonly material: PointsMaterial;
  private readonly velocities: Float32Array;
  private readonly origin: { x: number; y: number; z: number };
  private readonly maxLife = 2.8;
  private active = false;
  private age = 0;

  constructor(count: number, dot: Texture, origin: { x: number; y: number; z: number }) {
    this.count = count;
    this.origin = origin;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    const gold = new Color(0xffd27a);
    const hot = new Color(0xfff4d6);
    const amber = new Color(0xffb04a);
    const mixed = new Color();
    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;
      const a = hash01(i, 1) * Math.PI * 2;
      const radial = 3 + hash01(i, 2) * 17;
      const up = 14 + hash01(i, 3) * 30;
      this.velocities[i * 3] = Math.cos(a) * radial;
      this.velocities[i * 3 + 1] = up;
      this.velocities[i * 3 + 2] = Math.sin(a) * radial * 0.7 + 3;
      const t = hash01(i, 4);
      if (t < 0.45) mixed.copy(gold).lerp(hot, t / 0.45);
      else mixed.copy(gold).lerp(amber, (t - 0.45) / 0.55);
      colors[i * 3] = mixed.r;
      colors[i * 3 + 1] = mixed.g;
      colors[i * 3 + 2] = mixed.b;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    this.material = new PointsMaterial({
      size: 2.7,
      map: dot,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
      fog: false,
    });
    this.points = new Points(geometry, this.material);
    this.points.visible = false;
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
  }

  /** Whether the burst is currently animating. */
  get isActive(): boolean {
    return this.active;
  }

  /** Triggers the burst (restarts if already playing). */
  fire(): void {
    this.active = true;
    this.age = 0;
    this.points.visible = true;
    this.material.opacity = 1;
    const attr = this.points.geometry.getAttribute('position') as BufferAttribute;
    const array = attr.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      // Sparks leave from the eye surface with a little depth scatter.
      array[i * 3] = this.origin.x + (hash01(i, 5) - 0.5) * 10;
      array[i * 3 + 1] = this.origin.y + (hash01(i, 6) - 0.5) * 16;
      array[i * 3 + 2] = this.origin.z + hash01(i, 7) * 8;
    }
    attr.needsUpdate = true;
  }

  /** Advances the burst; call every frame (safe when inactive). */
  update(dt: number): void {
    if (!this.active) return;
    this.age += dt;
    const t = this.age / this.maxLife;
    if (t >= 1) {
      this.active = false;
      this.points.visible = false;
      return;
    }
    const attr = this.points.geometry.getAttribute('position') as BufferAttribute;
    const array = attr.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      array[i3] = array[i3]! + this.velocities[i3]! * dt;
      array[i3 + 1] = array[i3 + 1]! + this.velocities[i3 + 1]! * dt;
      array[i3 + 2] = array[i3 + 2]! + this.velocities[i3 + 2]! * dt;
      this.velocities[i3 + 1] = this.velocities[i3 + 1]! - 9 * dt; // gravity
      this.velocities[i3] = this.velocities[i3]! * (1 - 0.35 * dt);
      this.velocities[i3 + 2] = this.velocities[i3 + 2]! * (1 - 0.35 * dt);
    }
    attr.needsUpdate = true;
    this.material.opacity = Math.max(0, Math.pow(1 - t, 1.25));
  }
}
