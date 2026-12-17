/**
 * Particle layers for the Soulspire scene: ambient soul motes, background
 * stars, and the summit celebration burst. Pure three.js Points systems.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Points,
  PointsMaterial,
  Texture,
} from 'three';
import { mulberry32 } from './terrain';

/** Parameters describing a built Points layer (what 'low' quality may shrink). */
export interface PointsLayer {
  points: Points;
  baseSize: number;
  count: number;
}

/** Builds the soul-mote layer: ~count soft dots drifting slowly upward. */
export function buildSoulMotes(
  count: number,
  dot: Texture,
  rand: () => number = mulberry32(0x5eed01),
): { group: Group; layer: PointsLayer } {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const teal = new Color(0x3fd0a4);
  const amber = new Color(0xffd27a);
  const mixed = new Color();
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 14 + rand() * 62;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = rand() * 240 - 30;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    mixed.lerpColors(teal, amber, rand());
    colors[i * 3] = mixed.r;
    colors[i * 3 + 1] = mixed.g;
    colors[i * 3 + 2] = mixed.b;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const material = new PointsMaterial({
    size: 1.7,
    map: dot,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexColors: true,
    sizeAttenuation: true,
  });
  const points = new Points(geometry, material);
  const layer: PointsLayer = { points, baseSize: 1.7, count };
  return { group: new Group().add(points), layer };
}

/** Advances the mote drift: slow rise, gentle sway, wrap-around vertically. */
export function updateSoulMotes(layer: PointsLayer, time: number, dt: number): void {
  const attr = layer.points.geometry.getAttribute('position') as BufferAttribute;
  const array = attr.array as Float32Array;
  for (let i = 0; i < attr.count; i++) {
    const i3 = i * 3;
    const speed = 1.4 + (i % 7) * 0.16;
    let y = array[i3 + 1] + speed * dt;
    if (y > 250) y = -30;
    array[i3 + 1] = y;
    array[i3] += Math.sin(time * 0.35 + i * 0.37) * 0.5 * dt;
    array[i3 + 2] += Math.cos(time * 0.29 + i * 0.53) * 0.5 * dt;
  }
  attr.needsUpdate = true;
}

/** Builds the star layer: high, wide dome of faint dots. */
export function buildStars(
  count: number,
  dot: Texture,
  rand: () => number = mulberry32(0x57a2c0de),
): { points: Points; layer: PointsLayer } {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const y = 0.12 + rand() * 0.85; // upper dome fraction
    const rFlat = Math.sqrt(Math.max(0, 1 - y * y));
    const dist = 420;
    positions[i * 3] = Math.cos(theta) * rFlat * dist;
    positions[i * 3 + 1] = y * dist;
    positions[i * 3 + 2] = Math.sin(theta) * rFlat * dist;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  const material = new PointsMaterial({
    color: 0xcfd8e6,
    size: 2.2,
    map: dot,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: AdditiveBlending,
    sizeAttenuation: false,
    fog: false,
  });
  const points = new Points(geometry, material);
  const layer: PointsLayer = { points, baseSize: 2.2, count };
  return { points, layer };
}

/** Star twinkle — subtle size pulsing; skipped entirely in 'low' quality. */
export function updateStars(layer: PointsLayer, time: number): void {
  const material = layer.points.material as PointsMaterial;
  material.size = layer.baseSize * (0.82 + 0.18 * Math.sin(time * 1.7));
}

/** Golden celebration burst: sparks fly up/out from the beacon, then fade. */
export class CelebrationBurst {
  readonly points: Points;
  private readonly velocities: Float32Array;
  private readonly apex: { x: number; y: number; z: number };
  private readonly maxLife = 2.2;
  private readonly count: number;
  private active = false;
  private age = 0;

  constructor(count: number, dot: Texture, apex: { x: number; y: number; z: number }) {
    this.apex = apex;
    this.count = count;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    const gold = new Color(0xffd27a);
    const hot = new Color(0xfff3d0);
    const mixed = new Color();
    for (let i = 0; i < count; i++) {
      positions[i * 3] = apex.x;
      positions[i * 3 + 1] = apex.y;
      positions[i * 3 + 2] = apex.z;
      const theta = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 14;
      this.velocities[i * 3] = Math.cos(theta) * speed * 0.4;
      this.velocities[i * 3 + 1] = 9 + Math.random() * 15;
      this.velocities[i * 3 + 2] = Math.sin(theta) * speed * 0.4;
      mixed.lerpColors(gold, hot, Math.random());
      colors[i * 3] = mixed.r;
      colors[i * 3 + 1] = mixed.g;
      colors[i * 3 + 2] = mixed.b;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    const material = new PointsMaterial({
      size: 2.6,
      map: dot,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
      fog: false,
    });
    this.points = new Points(geometry, material);
    this.points.visible = false;
    this.points.frustumCulled = false;
  }

  /** Triggers the burst (restarts if already playing). */
  fire(): void {
    this.active = true;
    this.age = 0;
    this.points.visible = true;
    const attr = this.points.geometry.getAttribute('position') as BufferAttribute;
    const array = attr.array as Float32Array;
    // Respawn all sparks at the beacon apex (the Points object sits at origin).
    for (let i = 0; i < this.count; i++) {
      array[i * 3] = this.apex.x;
      array[i * 3 + 1] = this.apex.y;
      array[i * 3 + 2] = this.apex.z;
    }
    attr.needsUpdate = true;
  }

  /** Advances the burst; call every frame while active. */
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
      array[i3] += this.velocities[i3] * dt;
      array[i3 + 1] += this.velocities[i3 + 1] * dt;
      array[i3 + 2] += this.velocities[i3 + 2] * dt;
      this.velocities[i3 + 1] -= 3.5 * dt; // gravity
      this.velocities[i3] *= 0.995;
      this.velocities[i3 + 2] *= 0.995;
    }
    attr.needsUpdate = true;
    const material = this.points.material as PointsMaterial;
    material.opacity = 1 - t * t; // ease-out fade
  }
}
