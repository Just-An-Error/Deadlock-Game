/**
 * 1950s occult art-deco skyline: three parallax layers (far / mid / near) of
 * stepped ziggurat towers, spires and antenna masts, merged into a handful of
 * draw calls with seeded lit-window atlas quads and brass cornice highlights.
 * Every building is original and generated from a fixed seed.
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  type Texture,
} from 'three';
import type { WindowAtlas } from './canvas-textures';
import { MeshBuilder, type UvRect } from './mesh-builder';
import { mulberry32, randRange, type Rng } from './rng';

/** Albedo multiplier: night hemisphere light lands near the intended display color. */
const ALBEDO_BOOST = 2.7;

/** Converts an atlas tile index into its (inset) UV rectangle. */
export function tileUvRect(atlas: WindowAtlas, tile: number, inset = 0.02): UvRect {
  const col = ((tile % atlas.cols) + atlas.cols) % atlas.cols;
  const row = Math.floor(tile / atlas.cols);
  return {
    u0: (col + inset) / atlas.cols,
    u1: (col + 1 - inset) / atlas.cols,
    v0: 1 - (row + 1 - inset) / atlas.rows,
    v1: 1 - (row + inset) / atlas.rows,
  };
}

interface LayerPalette {
  /** Display-intent facade color at street level. */
  base: string;
  /** Color the facade fades toward at the top (sky-glow). */
  top: string;
  topMix: number;
  /** Albedo multiplier so night hemisphere light lands near `base`. */
  boost: number;
  left: number;
  right: number;
  windowColor: string;
  windowOpacity: number;
  brass: boolean;
  tileChoices: readonly number[];
}

const FAR_PALETTE: LayerPalette = {
  base: '#1b2430',
  top: '#3c597c',
  topMix: 0.56,
  boost: 2.35,
  left: 0.68,
  right: 0.84,
  windowColor: '#c8d2e2',
  windowOpacity: 0.8,
  brass: false,
  tileChoices: [0, 1, 2, 3, 4, 7, 8, 11, 14],
};

const MID_PALETTE: LayerPalette = {
  base: '#232a31',
  top: '#46596b',
  topMix: 0.42,
  boost: 2.3,
  left: 0.64,
  right: 0.8,
  windowColor: '#f6ead2',
  windowOpacity: 0.94,
  brass: true,
  tileChoices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 13, 14],
};

const NEAR_PALETTE: LayerPalette = {
  base: '#12161a',
  top: '#283342',
  topMix: 0.42,
  boost: 2.0,
  left: 0.58,
  right: 0.72,
  windowColor: '#ffffff',
  windowOpacity: 1,
  brass: true,
  tileChoices: [1, 3, 4, 5, 6, 9, 10, 12, 13],
};

interface BuildingSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  style: number;
  seed: number;
  spire?: boolean;
  windows?: boolean;
}

interface LayerBuilders {
  stone: MeshBuilder;
  windows: MeshBuilder;
  brass: MeshBuilder;
}

const _c1 = new Color();
const _c2 = new Color();
const _white = new Color(1, 1, 1);

/** Paints one building (stepped tiers, windows, brass trims, spires) into the builders. */
function emitBuilding(
  builders: LayerBuilders,
  spec: BuildingSpec,
  pal: LayerPalette,
  tileRects: readonly UvRect[],
  beaconRect: UvRect,
): void {
  const { stone, windows, brass } = builders;
  const rand = mulberry32(spec.seed);
  const base = new Color(pal.base).multiplyScalar(pal.boost);
  const glow = new Color(pal.top).multiplyScalar(pal.boost);
  const topCol = base.clone().lerp(glow, pal.topMix);
  // Antique brass: muted, never brighter than a dim glint at night.
  const brassCol = new Color(0x9a743c).multiplyScalar(2.05);
  const brassTop = new Color(0xc49a52).multiplyScalar(2.05);
  const z = spec.z;

  const pickUv = (): UvRect => {
    const idx = Math.floor(rand() * pal.tileChoices.length) % pal.tileChoices.length;
    return tileRects[pal.tileChoices[idx]!]!;
  };

  const tier = (
    cx: number,
    y0: number,
    y1: number,
    w: number,
    d: number,
    withWindows: boolean,
    withBrass: boolean,
    shade = 1,
  ): void => {
    _c1.copy(base).multiplyScalar(0.86 * shade);
    _c2.copy(topCol).multiplyScalar(shade);
    stone.box(cx, y0, y1, z, w, d, _c1, {
      bottom: 1,
      top: 1,
      topTint: _c2,
      left: pal.left,
      right: pal.right,
      roof: 1.1,
    });
    const ty = y1 - y0;
    if (withWindows && ty > 6 && w > 7) {
      const margin = Math.min(ty * 0.08, 3.5);
      const ww = w * 0.88;
      windows.quadZ(cx - ww / 2, y0 + margin, cx + ww / 2, y1 - margin, z + d / 2 + 0.09, _white, _white, pickUv());
    }
    if (withBrass && pal.brass) {
      brass.box(cx, y1 - 0.85, y1 + 0.45, z, w + 1.2, d + 1.2, brassCol, {
        bottom: 0.86,
        top: 1.06,
        topTint: brassTop,
        left: 0.76,
        right: 0.9,
        roof: 1.0,
      });
    }
  };

  const beacon = (cx: number, cy: number, cz: number, size: number): void => {
    windows.quadZ(cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2, cz, _white, _white, beaconRect);
  };

  /** Tapered art-deco needle / mast. */
  const needle = (cx: number, y0: number, y1: number, w: number, d: number, capBeacon: boolean): void => {
    const steps = 3;
    const bh = (y1 - y0) / steps;
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      const scale = 1 - f * 0.62;
      _c1.copy(base).multiplyScalar(0.84);
      _c2.copy(topCol);
      stone.box(cx, y0 + bh * i, y0 + bh * (i + 1), z, w * scale, d * scale, _c1, {
        bottom: 1,
        top: 1,
        topTint: _c2,
        left: pal.left,
        right: pal.right,
        roof: 1.05,
      });
    }
    if (capBeacon) beacon(cx, y1 + 0.6, z + d * 0.5 + 0.3, Math.max(3.2, w * 1.9));
  };

  // Low plinth grounds every tower.
  _c1.copy(base).multiplyScalar(0.72);
  _c2.copy(topCol).multiplyScalar(0.9);
  stone.box(spec.x, 0, Math.max(3, spec.h * 0.05), z, spec.w * 1.05, spec.d * 1.04, _c1, {
    bottom: 1,
    top: 1,
    topTint: _c2,
    left: pal.left,
    right: pal.right,
    roof: 1.05,
  });

  const style = ((spec.style % 4) + 4) % 4;
  if (style === 0) {
    // Ziggurat: three stepped setbacks + optional spire.
    const h1 = spec.h * 0.56;
    const h2 = spec.h * 0.78;
    const h3 = spec.h * 0.92;
    tier(spec.x, 0, h1, spec.w, spec.d, true, true);
    tier(spec.x, h1, h2, spec.w * 0.78, spec.d * 0.86, true, false);
    tier(spec.x, h2, h3, spec.w * 0.54, spec.d * 0.68, true, false);
    tier(spec.x, h3, spec.h, spec.w * 0.32, spec.d * 0.5, false, false);
    if (spec.spire) needle(spec.x, spec.h, spec.h * 1.15, spec.w * 0.13, spec.w * 0.13, true);
    else beacon(spec.x, spec.h + 2.4, z + spec.d * 0.22, Math.max(3.2, spec.w * 0.17));
  } else if (style === 1) {
    // Shouldered block with twin roof pinnacles and a central spire.
    const h1 = spec.h * 0.6;
    const h2 = spec.h * 0.82;
    tier(spec.x, 0, h1, spec.w, spec.d, true, true);
    tier(spec.x, h1, h2, spec.w * 0.6, spec.d * 0.8, true, false);
    for (const side of [-1, 1]) {
      const px = spec.x + side * spec.w * 0.37;
      const ph = spec.h * (0.7 + rand() * 0.07);
      const pw = spec.w * 0.17;
      const pd = spec.d * 0.5;
      _c1.copy(base).multiplyScalar(0.84);
      _c2.copy(topCol).multiplyScalar(0.96);
      stone.box(px, h1 * 0.88, ph, z, pw, pd, _c1, {
        bottom: 1,
        top: 1,
        topTint: _c2,
        left: pal.left,
        right: pal.right,
      });
      stone.box(px, ph, ph + spec.h * 0.07, z, pw * 0.5, pd * 0.6, _c1, {
        bottom: 1,
        top: 1,
        topTint: _c2,
        left: pal.left,
        right: pal.right,
      });
      beacon(px, ph + spec.h * 0.07 + 1.4, z + 0.3, 2.9);
    }
    needle(spec.x, h2, spec.h, spec.w * 0.11, spec.w * 0.11, true);
  } else if (style === 2) {
    // Slab with stepped crown and antenna mast.
    const h1 = spec.h * 0.68;
    const h2 = spec.h * 0.84;
    const h3 = spec.h * 0.93;
    tier(spec.x, 0, h1, spec.w, spec.d, true, true);
    tier(spec.x, h1, h2, spec.w * 0.64, spec.d * 0.82, true, false);
    tier(spec.x, h2, h3, spec.w * 0.36, spec.d * 0.6, false, false);
    _c1.copy(base).multiplyScalar(0.8);
    _c2.copy(topCol);
    stone.box(spec.x, h3, spec.h, z, Math.max(1.3, spec.w * 0.07), Math.max(1.3, spec.w * 0.07), _c1, {
      bottom: 1,
      top: 1,
      topTint: _c2,
      left: pal.left,
      right: pal.right,
    });
    beacon(spec.x, spec.h + 1.3, z + 0.3, Math.max(3.4, spec.w * 0.2));
  } else {
    // Pinnacle tower: three setbacks, a needle crown and a beacon.
    const h1 = spec.h * 0.58;
    const h2 = spec.h * 0.8;
    const h3 = spec.h * 0.92;
    const h4 = spec.h * 0.975;
    tier(spec.x, 0, h1, spec.w * 0.94, spec.d * 0.94, true, true);
    tier(spec.x, h1, h2, spec.w * 0.64, spec.d * 0.78, true, false);
    tier(spec.x, h2, h3, spec.w * 0.42, spec.d * 0.62, true, false);
    tier(spec.x, h3, h4, spec.w * 0.24, spec.d * 0.46, false, false);
    needle(spec.x, h4, spec.h + (spec.spire ? spec.h * 0.1 : 0), spec.w * 0.1, spec.w * 0.1, true);
  }
}

/* ------------------------------------------------------------------ */
/* Deterministic city layout                                           */
/* ------------------------------------------------------------------ */

function overlapsAny(x: number, w: number, placed: readonly BuildingSpec[], factor = 0.62): boolean {
  for (const b of placed) {
    if (Math.abs(x - b.x) < (w + b.w) * 0.5 * factor) return true;
  }
  return false;
}

function scatterBand(
  rand: Rng,
  opts: {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    wMin: number;
    wMax: number;
    gapMin: number;
    gapMax: number;
    hMin: number;
    hMax: number;
    placed: BuildingSpec[];
    /** Optional height cap based on the building's x. */
    limit?: (x: number) => number;
    /** Optional rejection rule. */
    allow?: (x: number, z: number, w: number) => boolean;
  },
): BuildingSpec[] {
  const out: BuildingSpec[] = [];
  let x = opts.xMin + rand() * 10;
  while (x < opts.xMax) {
    const w = randRange(rand, opts.wMin, opts.wMax);
    const d = w * randRange(rand, 0.82, 1.14);
    const z = randRange(rand, opts.zMin, opts.zMax);
    const ok = !overlapsAny(x, w, opts.placed) && !overlapsAny(x, w, out, 0.7) && (opts.allow ? opts.allow(x, z, w) : true);
    if (ok) {
      let h = randRange(rand, opts.hMin, opts.hMax);
      if (rand() < 0.18) h += randRange(rand, 8, 20);
      if (opts.limit) h = Math.min(h, opts.limit(x));
      out.push({
        x,
        z,
        w,
        d,
        h,
        style: Math.floor(rand() * 4),
        seed: Math.floor(rand() * 0x7fffffff) + 1,
        spire: rand() < 0.22,
      });
    }
    x += w * 0.5 + randRange(rand, opts.gapMin, opts.gapMax) + (ok ? w * 0.5 : 0);
  }
  return out;
}

/** Far layer: cold desaturated blue-grey silhouettes with skyscraper peaks. */
function layoutFar(): BuildingSpec[] {
  const heroes: BuildingSpec[] = [
    { x: -300, z: -140, w: 24, d: 24, h: 118, style: 2, seed: 1101 },
    { x: -236, z: -126, w: 24, d: 22, h: 136, style: 1, seed: 1102, spire: true },
    { x: -172, z: -142, w: 26, d: 24, h: 154, style: 3, seed: 1103, spire: true },
    { x: -118, z: -120, w: 22, d: 20, h: 126, style: 0, seed: 1104 },
    { x: -64, z: -136, w: 20, d: 20, h: 108, style: 2, seed: 1105 },
    { x: 60, z: -128, w: 22, d: 20, h: 116, style: 2, seed: 1106 },
    { x: 114, z: -144, w: 24, d: 22, h: 134, style: 0, seed: 1107, spire: true },
    { x: 168, z: -124, w: 26, d: 24, h: 148, style: 3, seed: 1108, spire: true },
    { x: 226, z: -140, w: 22, d: 22, h: 124, style: 1, seed: 1109 },
    { x: 286, z: -126, w: 24, d: 22, h: 128, style: 0, seed: 1110 },
  ];
  const rand = mulberry32(0xfa4c17);
  const filler = scatterBand(rand, {
    xMin: -360,
    xMax: 330,
    zMin: -162,
    zMax: -104,
    wMin: 14,
    wMax: 28,
    gapMin: -1,
    gapMax: 7,
    hMin: 48,
    hMax: 92,
    placed: heroes,
    limit: (x) => (Math.abs(x + 6) < 46 ? 82 : 140),
  });
  return [...heroes, ...filler];
}

/** Mid layer: warmer dark stone with denser, brighter windows. */
function layoutMid(): BuildingSpec[] {
  const heroes: BuildingSpec[] = [
    { x: -262, z: -58, w: 24, d: 22, h: 108, style: 1, seed: 2101 },
    { x: -200, z: -70, w: 26, d: 24, h: 124, style: 3, seed: 2102, spire: true },
    { x: -146, z: -52, w: 24, d: 22, h: 108, style: 0, seed: 2103 },
    { x: -96, z: -66, w: 22, d: 20, h: 94, style: 2, seed: 2104 },
    { x: -56, z: -48, w: 20, d: 18, h: 86, style: 1, seed: 2105 },
    { x: 50, z: -60, w: 20, d: 18, h: 90, style: 2, seed: 2106 },
    { x: 94, z: -44, w: 24, d: 22, h: 106, style: 0, seed: 2107 },
    { x: 146, z: -68, w: 24, d: 22, h: 118, style: 3, seed: 2108, spire: true },
    { x: 202, z: -50, w: 24, d: 22, h: 104, style: 2, seed: 2109 },
    { x: 256, z: -64, w: 22, d: 20, h: 112, style: 1, seed: 2110 },
  ];
  const rand = mulberry32(0x31d0c7);
  const filler = scatterBand(rand, {
    xMin: -300,
    xMax: 290,
    zMin: -82,
    zMax: -36,
    wMin: 16,
    wMax: 29,
    gapMin: -1,
    gapMax: 8,
    hMin: 46,
    hMax: 86,
    placed: heroes,
    limit: (x) => (Math.abs(x + 4) < 42 ? 76 : 116),
  });
  return [...heroes, ...filler];
}

/** Near layer: almost-black hero towers framing the central avenue. */
function layoutNear(): BuildingSpec[] {
  const heroes: BuildingSpec[] = [
    // Left flank (kept clear of the camera corridor x ∈ [-20, 2], z ∈ [60, 260]).
    { x: -48, z: 10, w: 18, d: 16, h: 74, style: 0, seed: 3101 },
    { x: -62, z: 44, w: 20, d: 18, h: 92, style: 1, seed: 3102, spire: true },
    { x: -94, z: 24, w: 22, d: 20, h: 68, style: 0, seed: 3103 },
    { x: -120, z: 68, w: 24, d: 22, h: 112, style: 3, seed: 3104, spire: true },
    { x: -150, z: 34, w: 22, d: 20, h: 84, style: 2, seed: 3105 },
    { x: -182, z: 74, w: 24, d: 22, h: 100, style: 0, seed: 3106 },
    { x: -76, z: 96, w: 18, d: 16, h: 60, style: 2, seed: 3107 },
    { x: -124, z: 122, w: 20, d: 18, h: 56, style: 1, seed: 3108 },
    { x: -68, z: 152, w: 18, d: 16, h: 32, style: 0, seed: 3109 },
    { x: -100, z: 170, w: 18, d: 16, h: 26, style: 2, seed: 3110 },
    // Right flank.
    { x: 48, z: 12, w: 16, d: 14, h: 62, style: 0, seed: 3201 },
    { x: 60, z: 58, w: 18, d: 16, h: 56, style: 2, seed: 3202 },
    { x: 86, z: 28, w: 22, d: 20, h: 78, style: 1, seed: 3203, spire: true },
    { x: 120, z: 74, w: 24, d: 22, h: 104, style: 3, seed: 3204, spire: true },
    { x: 154, z: 36, w: 24, d: 22, h: 88, style: 0, seed: 3205 },
    { x: 186, z: 80, w: 24, d: 22, h: 96, style: 2, seed: 3206 },
    { x: 44, z: 112, w: 16, d: 14, h: 42, style: 2, seed: 3207 },
    { x: 138, z: 132, w: 20, d: 18, h: 60, style: 1, seed: 3208 },
    { x: 76, z: 154, w: 18, d: 16, h: 32, style: 0, seed: 3209 },
    { x: 108, z: 172, w: 18, d: 16, h: 26, style: 2, seed: 3210 },
  ];
  const placed = [...heroes];
  const rand = mulberry32(0x9ea4c1);
  const filler = scatterBand(rand, {
    xMin: -250,
    xMax: 240,
    zMin: -14,
    zMax: 98,
    wMin: 14,
    wMax: 22,
    gapMin: -1,
    gapMax: 10,
    hMin: 34,
    hMax: 72,
    placed,
    limit: (x) => (Math.abs(x) < 80 ? 64 : 80),
    allow: (x, z, w) => {
      const inner = Math.abs(x) - w / 2;
      // Keep the tower precinct and the camera corridor open.
      if (z < 8) return inner >= 46;
      return inner >= 38;
    },
  });
  return [...placed, ...filler];
}

/** Builds one merged layer (stone + windows + optional brass) as a Group. */
function buildLayer(
  specs: readonly BuildingSpec[],
  pal: LayerPalette,
  atlas: WindowAtlas,
  tileRects: readonly UvRect[],
  beaconRect: UvRect,
): Group {
  const builders: LayerBuilders = {
    stone: new MeshBuilder(),
    windows: new MeshBuilder(),
    brass: new MeshBuilder(),
  };
  for (const spec of specs) emitBuilding(builders, spec, pal, tileRects, beaconRect);

  const group = new Group();
  const stoneMat = new MeshLambertMaterial({ vertexColors: true });
  const stoneMesh = new Mesh(builders.stone.build(), stoneMat);
  group.add(stoneMesh);

  const windowMat = new MeshBasicMaterial({
    map: atlas.texture,
    color: new Color(pal.windowColor),
    transparent: true,
    opacity: pal.windowOpacity,
    depthWrite: false,
    alphaTest: 0.02,
  });
  const windowMesh = new Mesh(builders.windows.build(), windowMat);
  windowMesh.renderOrder = 2;
  group.add(windowMesh);

  if (pal.brass && builders.brass.vertexCount > 0) {
    const brassMat = new MeshLambertMaterial({
      vertexColors: true,
      emissive: new Color(0x1f1408),
      emissiveIntensity: 1,
    });
    group.add(new Mesh(builders.brass.build(), brassMat));
  }
  return group;
}

export interface CityBuild {
  group: Group;
  farCount: number;
  midCount: number;
  nearCount: number;
}

/**
 * Builds the entire city: three skyline layers, the street plane, the warm
 * light pool under the Patron's tower and the wet-avenue reflection streak.
 */
export function buildCity(atlas: WindowAtlas, poolTexture: Texture): CityBuild {
  const group = new Group();
  const tileRects: UvRect[] = [];
  for (let i = 0; i < atlas.patternTiles; i++) tileRects.push(tileUvRect(atlas, i));
  const beaconRect = tileUvRect(atlas, atlas.beaconTile, 0.0);

  const farSpecs = layoutFar();
  const midSpecs = layoutMid();
  const nearSpecs = layoutNear();

  group.add(buildLayer(farSpecs, FAR_PALETTE, atlas, tileRects, beaconRect));
  group.add(buildLayer(midSpecs, MID_PALETTE, atlas, tileRects, beaconRect));
  group.add(buildLayer(nearSpecs, NEAR_PALETTE, atlas, tileRects, beaconRect));

  // Street plane (Lambert so dawn light warms it).
  const groundGeo = new PlaneGeometry(2800, 1800);
  const groundMat = new MeshLambertMaterial({
    color: new Color(0x0c1219).multiplyScalar(ALBEDO_BOOST * 0.92),
  });
  const ground = new Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.03, 40);
  group.add(ground);

  // Warm pool of light spilling from the tower base onto the plaza.
  const poolGeo = new PlaneGeometry(240, 150);
  const poolMat = new MeshBasicMaterial({
    map: poolTexture,
    color: new Color(0xffb347),
    transparent: true,
    opacity: 0.68,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: DoubleSide,
  });
  const pool = new Mesh(poolGeo, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.06, 38);
  pool.renderOrder = 1;
  group.add(pool);

  // Wet-avenue reflections: amber (from the tower and doorways) and a couple
  // of teal accents, all merged into a single additive draw call. Each strip is
  // a flat quad textured with the radial pool gradient so it feathers softly.
  const refl = new MeshBuilder();
  const fullUv: UvRect = { u0: 0, v0: 0, u1: 1, v1: 1 };
  const amberRefl = new Color(0xffa63f);
  const goldRefl = new Color(0xffc46b);
  const tealRefl = new Color(0x3fd0a4);
  const strip = (x: number, z: number, w: number, len: number, col: Color, bright: number): void => {
    const c = col.clone().multiplyScalar(bright);
    const y = 0.08;
    refl.quad(
      [x - w / 2, y, z - len / 2],
      [x + w / 2, y, z - len / 2],
      [x + w / 2, y, z + len / 2],
      [x - w / 2, y, z + len / 2],
      [0, 1, 0],
      c,
      c,
      c,
      c,
      fullUv,
    );
  };
  // Main avenue reflection leading from the plaza toward the viewer.
  strip(-2, 136, 44, 250, amberRefl, 0.36);
  // Hot core of the doorway reflection.
  strip(-2, 104, 14, 190, goldRefl, 0.5);
  // Teal conduit reflections flanking the avenue.
  strip(-38, 122, 16, 160, tealRefl, 0.22);
  strip(34, 132, 15, 150, tealRefl, 0.18);
  // Side-street amber glints between the near and mid blocks.
  strip(-74, 108, 22, 130, amberRefl, 0.17);
  strip(70, 128, 24, 150, amberRefl, 0.19);
  strip(-10, 214, 52, 90, amberRefl, 0.2);
  strip(54, 206, 30, 80, goldRefl, 0.14);
  const reflMat = new MeshBasicMaterial({
    map: poolTexture,
    transparent: true,
    opacity: 0.9,
    vertexColors: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: DoubleSide,
  });
  const reflMesh = new Mesh(refl.build(), reflMat);
  reflMesh.renderOrder = 1;
  group.add(reflMesh);

  return {
    group,
    farCount: farSpecs.length,
    midCount: midSpecs.length,
    nearCount: nearSpecs.length,
  };
}
