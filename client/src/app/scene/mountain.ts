/**
 * Procedural low-poly mountain for the Soulspire scene.
 * Custom BufferGeometry ridge layers (seeded, deterministic) — no external assets.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import { makeRidgeNoise, mulberry32 } from './terrain';

/** Stone tones: night color → warm dawn tint, per ridge layer (low → high). */
const LAYER_TONES: Array<{ night: number; dawn: number }> = [
  { night: 0x2a323d, dawn: 0x6b5a44 },
  { night: 0x232a34, dawn: 0x5c4c3a },
  { night: 0x1d232c, dawn: 0x4e4034 },
  { night: 0x181d25, dawn: 0x42362c },
  { night: 0x14181f, dawn: 0x3a3028 }, // peak spire
];

interface RidgeSpec {
  yBottom: number;
  yTop: number;
  rBottom: number;
  rTop: number;
  segments: number;
  seed: number;
  /** Radius noise amplitude (fraction of radius) for the jagged silhouette. */
  jag: number;
  /** Extra jag applied to the top ring (crater-edge look). */
  topJag: number;
}

/**
 * Builds one jagged ridgeline shell as non-indexed triangles (flat-shaded look
 * via per-face normals). Vertical skirt from yBottom → yTop plus a top cap fan.
 */
function buildRidgeGeometry(spec: RidgeSpec): BufferGeometry {
  const noise = makeRidgeNoise(spec.seed);
  const rand = mulberry32(spec.seed ^ 0x51ed270b);
  const segs = spec.segments;

  // Per-angle radius multiplier — jagged silhouette, wraps around the ring.
  const mult: number[] = [];
  for (let j = 0; j < segs; j++) {
    const n = noise(j * 0.55) * 0.65 + noise(j * 1.93 + 7.3) * 0.35;
    mult.push(1 + (n - 0.5) * 2 * spec.jag);
  }
  // Per-angle top-ring extra jag + slight cap dome lift.
  const topMult: number[] = [];
  for (let j = 0; j < segs; j++) {
    const n = noise(j * 1.1 + 31.7);
    topMult.push(1 + (n - 0.5) * 2 * spec.topJag);
  }

  const radiusAt = (ring: 'bottom' | 'top', j: number): number => {
    const base = ring === 'bottom' ? spec.rBottom : spec.rTop;
    const m = ring === 'bottom' ? mult[j % segs] : mult[j % segs] * topMult[j % segs];
    return Math.max(0.5, base * m);
  };
  const px = (r: number, angle: number): number => Math.cos(angle) * r;
  const pz = (r: number, angle: number): number => Math.sin(angle) * r;

  // Non-indexed: 2 triangles per angular segment on the skirt + segs cap fan triangles.
  const positions = new Float32Array((segs * 2 + segs) * 3 * 3);
  let o = 0;
  const push = (x: number, y: number, z: number): void => {
    positions[o++] = x;
    positions[o++] = y;
    positions[o++] = z;
  };

  for (let j = 0; j < segs; j++) {
    const a0 = (j / segs) * Math.PI * 2;
    const a1 = ((j + 1) / segs) * Math.PI * 2;
    const rb0 = radiusAt('bottom', j);
    const rb1 = radiusAt('bottom', j + 1);
    const rt0 = radiusAt('top', j);
    const rt1 = radiusAt('top', j + 1);

    const b0x = px(rb0, a0); const b0z = pz(rb0, a0);
    const b1x = px(rb1, a1); const b1z = pz(rb1, a1);
    const t0x = px(rt0, a0); const t0z = pz(rt0, a0);
    const t1x = px(rt1, a1); const t1z = pz(rt1, a1);

    // Skirt quad → two outward-facing triangles (CCW seen from outside).
    push(b0x, spec.yBottom, b0z); push(t1x, spec.yTop, t1z); push(b1x, spec.yBottom, b1z);
    push(b0x, spec.yBottom, b0z); push(t0x, spec.yTop, t0z); push(t1x, spec.yTop, t1z);

    // Top cap fan (normal +y): (center, ring[j+1], ring[j]).
    const cy = spec.yTop + Math.max(0.4, spec.rTop * 0.06);
    push(0, cy, 0); push(t1x, spec.yTop, t1z); push(t0x, spec.yTop, t0z);
  }
  // Tiny random vertical jitter on every vertex for a chiseled, less-regular look.
  const jitter = mulberry32(spec.seed ^ 0x2545f491);
  for (let i = 1; i < positions.length; i += 3) {
    positions[i] += (jitter() - 0.5) * (spec.yTop - spec.yBottom) * 0.02;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Built mountain: group + stone materials (for dawn tinting) + beacon anchor height. */
export interface MountainBuild {
  group: Group;
  stoneMaterials: MeshStandardMaterial[];
  /** Y of the beacon anchor (top of the peak spire). */
  beaconY: number;
}

/** Builds the whole mountain: ground disc, 4 ridge layers, peak spire. */
export function buildMountain(segments = 64): MountainBuild {
  const group = new Group();
  const stoneMaterials: MeshStandardMaterial[] = [];

  const layers: Array<Omit<RidgeSpec, 'segments' | 'seed'> & { seed: number }> = [
    { yBottom: -32, yTop: 44, rBottom: 98, rTop: 74, jag: 0.22, topJag: 0.1, seed: 101 },
    { yBottom: 30, yTop: 98, rBottom: 76, rTop: 55, jag: 0.26, topJag: 0.12, seed: 202 },
    { yBottom: 86, yTop: 152, rBottom: 57, rTop: 38, jag: 0.3, topJag: 0.14, seed: 303 },
    { yBottom: 140, yTop: 206, rBottom: 40, rTop: 20, jag: 0.34, topJag: 0.12, seed: 404 },
    { yBottom: 194, yTop: 264, rBottom: 25, rTop: 3, jag: 0.4, topJag: 0.08, seed: 505 },
  ];

  layers.forEach((layer, i) => {
    const spec: RidgeSpec = { ...layer, segments };
    const geometry = buildRidgeGeometry(spec);
    const tone = LAYER_TONES[Math.min(i, LAYER_TONES.length - 1)]!;
    const material = new MeshStandardMaterial({
      color: tone.night,
      roughness: 0.96,
      metalness: 0.04,
      flatShading: true,
    });
    material.userData['nightColor'] = new Color(tone.night);
    material.userData['dawnColor'] = new Color(tone.dawn);
    stoneMaterials.push(material);
    group.add(new Mesh(geometry, material));
  });

  // Ground disc to ground the silhouette (fog swallows its rim).
  const groundGeo = new CircleGeometry(300, 40);
  const groundMat = new MeshStandardMaterial({ color: 0x0b0e12, roughness: 1 });
  groundMat.userData['nightColor'] = new Color(0x0b0e12);
  groundMat.userData['dawnColor'] = new Color(0x241a12);
  stoneMaterials.push(groundMat);
  const ground = new Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -32;
  group.add(ground);

  return { group, stoneMaterials, beaconY: 271 };
}

/** Lerps every stone material between its night and dawn tone (0..1). */
export function applyDawnToMountain(build: MountainBuild, dawnFactor: number): void {
  for (const material of build.stoneMaterials) {
    const night = material.userData['nightColor'] as Color | undefined;
    const dawn = material.userData['dawnColor'] as Color | undefined;
    if (night && dawn) material.color.lerpColors(night, dawn, dawnFactor);
  }
}
