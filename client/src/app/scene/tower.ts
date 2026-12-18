/**
 * The Patron's spire: a stepped art-deco ziggurat tower with fluted ribs,
 * brass cornices, teal energy conduits, lit windows, shoulder pylons and a
 * needle crown — dominated by a colossal glowing amber eye/portal near the
 * summit. All geometry is merged and seeded; no external assets.
 */
import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  type Texture,
} from 'three';
import type { WindowAtlas } from './canvas-textures';
import { MeshBuilder } from './mesh-builder';
import { mulberry32, type Rng } from './rng';

/** Albedo multiplier so night hemisphere light lands near the intended stone colors. */
const BOOST = 2.0;
/** Brass keeps its own (slightly stronger) multiplier so trims still glint at night. */
const BRASS_BOOST = 2.3;
const TAU = Math.PI * 2;

/** Key dimensions shared with the camera choreography (world units). */
export const TOWER = {
  eyeY: 146,
  eyeLensZ: 11.9,
  lensRadius: 12.5,
  spireTipY: 204,
} as const;

interface TierSpec {
  y0: number;
  y1: number;
  w: number;
  d: number;
  /** Rib count; 0 means "podium rule" (ribs flanking the grand doorway). */
  ribs: number;
}

const TIERS: readonly TierSpec[] = [
  { y0: 0, y1: 12, w: 62, d: 46, ribs: 0 },
  { y0: 12, y1: 46, w: 52, d: 38, ribs: 11 },
  { y0: 46, y1: 78, w: 43, d: 31, ribs: 9 },
  { y0: 78, y1: 106, w: 33, d: 25, ribs: 7 },
  { y0: 106, y1: 130, w: 23, d: 19, ribs: 5 },
  { y0: 130, y1: 148, w: 15, d: 14, ribs: 3 },
];

export interface TowerDeps {
  atlas: WindowAtlas;
  eyeTexture: Texture;
  sigilTexture: Texture;
  haloTexture: Texture;
}

export interface TowerBuild {
  group: Group;
  /** Holds lens, socket, frame, halo, sigil ring and core (pulses as one). */
  eyeGroup: Group;
  /** World-space center of the lens. */
  eyeCenter: { x: number; y: number; z: number };
  spireTipY: number;
  eyeLight: PointLight;
  lensMaterial: MeshBasicMaterial;
  halo: Sprite;
  haloMaterial: SpriteMaterial;
  ring: Sprite;
  ringMaterial: SpriteMaterial;
  core: Sprite;
  coreMaterial: SpriteMaterial;
  windowMaterial: MeshBasicMaterial;
  conduitMaterial: MeshBasicMaterial;
  brassMaterial: MeshLambertMaterial;
  stoneMaterial: MeshLambertMaterial;
  beaconMaterial: MeshBasicMaterial;
}

/** Builds the Patron's tower and its glowing eye. */
export function buildTower(deps: TowerDeps): TowerBuild {
  const stone = new MeshBuilder();
  const brass = new MeshBuilder();
  const windows = new MeshBuilder();
  const conduits = new MeshBuilder();
  const beacons = new MeshBuilder();

  const body = new Color(0x273344).multiplyScalar(BOOST);
  const bodyDark = new Color(0x1c2532).multiplyScalar(BOOST);
  const ribCol = new Color(0x3f5069).multiplyScalar(BOOST);
  const ribTop = new Color(0x5c7190).multiplyScalar(BOOST);
  const pierCol = new Color(0x303f55).multiplyScalar(BOOST);
  const capCol = new Color(0x37485f).multiplyScalar(BOOST);
  const topGlow = new Color(0x4d6180).multiplyScalar(BOOST);
  const coreGlow = new Color(0x647a9a).multiplyScalar(BOOST);
  const brassCol = new Color(0xb08545).multiplyScalar(BRASS_BOOST);
  const brassHi = new Color(0xe4bd74).multiplyScalar(BRASS_BOOST);
  const white = new Color(1, 1, 1);

  // Hex constructors convert from sRGB into the linear working space, so these
  // additive windows land on the same amber/teal hues as the city window atlas.
  const amber = new Color(0xf0a63f);
  const amberBright = new Color(0xffd27a);
  const amberDeep = new Color(0xe07a26);
  const teal = new Color(0x3fd0a4);
  const winRng: Rng = mulberry32(0x70ae12);

  // Full-tile UV rectangle of the atlas' beacon-glow tile.
  const atlas = deps.atlas;
  const beaconCol = atlas.beaconTile % atlas.cols;
  const beaconRow = Math.floor(atlas.beaconTile / atlas.cols);
  const beaconRect = {
    u0: beaconCol / atlas.cols,
    u1: (beaconCol + 1) / atlas.cols,
    v0: 1 - (beaconRow + 1) / atlas.rows,
    v1: 1 - beaconRow / atlas.rows,
  };

  /** Adds one additive lit window rectangle (vertex-colored). */
  const litWindow = (x0: number, y0: number, x1: number, y1: number, z: number, col: Color, b: number): void => {
    const c0 = col.clone().multiplyScalar(b * 0.86);
    const c1 = col.clone().multiplyScalar(b);
    windows.quadZ(x0, y0, x1, y1, z, c0, c1);
  };

  /* ---------------- Tiers: mass, piers, ribs, windows, trims ---------------- */
  for (let ti = 0; ti < TIERS.length; ti++) {
    const t = TIERS[ti]!;
    const isPodium = ti === 0;
    const isCrown = ti === TIERS.length - 1;
    const tierH = t.y1 - t.y0;

    // Main mass with a bottom→top cold-sky gradient.
    stone.box(0, t.y0, t.y1, 0, t.w, t.d, isPodium ? bodyDark : body, {
      bottom: 0.84,
      top: 1.05,
      topTint: isCrown ? capCol : topGlow,
      left: 0.72,
      right: 0.6,
      roof: 1.14,
    });

    // Corner piers (all but the podium, which gets a plinth instead).
    if (!isPodium) {
      for (const side of [-1, 1]) {
        const px = side * (t.w / 2 - 1.15);
        stone.box(px, t.y0 - 0.4, t.y1 + 2.0, t.d / 2 + 0.15, 2.5, 3.4, pierCol, {
          bottom: 0.82,
          top: 1.06,
          topTint: ribTop,
          left: 0.72,
          right: 0.72,
          roof: 1.05,
        });
        // Brass pier cap.
        brass.box(px, t.y1 + 2.0, t.y1 + 3.1, t.d / 2 + 0.15, 3.0, 3.8, brassCol, {
          bottom: 0.86,
          top: 1.08,
          topTint: brassHi,
          left: 0.8,
          right: 0.8,
          roof: 1.0,
        });
      }
    }

    // Fluting ribs across the front face.
    const ribSpan = t.w / 2 - 2.75;
    const ribXs: number[] = [];
    if (isPodium) {
      const n = 13;
      for (let i = 0; i < n; i++) {
        const x = -ribSpan + (2 * ribSpan * i) / (n - 1);
        if (Math.abs(x) > 7.8) ribXs.push(x);
      }
    } else {
      for (let i = 0; i < t.ribs; i++) {
        ribXs.push(t.ribs === 1 ? 0 : -ribSpan + (2 * ribSpan * i) / (t.ribs - 1));
      }
    }
    const ribTopY = isCrown ? t.y1 + 1.6 : t.y1 + 1.25;
    for (const x of ribXs) {
      stone.box(x, t.y0 + (isPodium ? 0.6 : 0.5), ribTopY, t.d / 2 + 0.58, 1.3, 1.75, ribCol, {
        bottom: 0.82,
        top: 1.14,
        topTint: ribTop,
        left: 0.74,
        right: 0.74,
        roof: 1.05,
      });
    }

    // Brass cornice wrapping the tier top.
    brass.box(0, t.y1 - 0.95, t.y1 + 0.7, 0, t.w + 2.4, t.d + 2.4, brassCol, {
      bottom: 0.84,
      top: 1.1,
      topTint: brassHi,
      left: 0.74,
      right: 0.74,
      roof: 1.0,
    });

    // Lit windows in the gaps between ribs.
    const rows = Math.max(1, Math.floor((tierH - 6.5) / 5.2));
    const stepY = 5.2;
    const winH = 2.95;
    const yStart = t.y0 + (tierH - ((rows - 1) * stepY + winH)) / 2;
    for (let j = 0; j < ribXs.length - 1; j++) {
      const xa = ribXs[j]!;
      const xb = ribXs[j + 1]!;
      const spacing = xb - xa;
      if (spacing > 6.5) continue; // doorway gap on the podium
      const xc = (xa + xb) / 2;
      const ww = Math.min(2.1, (spacing - 1.3) * 0.48);
      for (let r = 0; r < rows; r++) {
        const roll = winRng();
        if (roll < 0.18) continue; // unlit window
        const col = roll > 0.9 ? teal : winRng() < 0.3 ? amberBright : amber;
        const b = 0.62 + winRng() * 0.28;
        const wy = yStart + r * stepY;
        litWindow(xc - ww / 2, wy, xc + ww / 2, wy + winH, t.d / 2 + 0.14, col, b);
      }
    }

    // Horizontal energy conduit band just under the cornice.
    const condY = t.y1 - 2.05;
    const condSpan = t.w / 2 - 0.55;
    conduits.quadZ(-condSpan, condY, condSpan, condY + 0.44, t.d / 2 + 1.6, white, white);
    // Vertical conduits on both outer front corners.
    const vx = t.w / 2 - 0.5;
    for (const side of [-1, 1]) {
      const x0 = side * vx - 0.25;
      conduits.quadZ(x0, t.y0 + 0.4, x0 + 0.5, t.y1 + 1.5, t.d / 2 + 1.72, white, white);
    }
  }

  /* ---------------- Podium: plinth, grand portal doorway, stairs ------------ */
  stone.box(0, 0, 3.2, 0.4, 68, 52, bodyDark, {
    bottom: 0.8,
    top: 1.04,
    topTint: pierCol,
    left: 0.72,
    right: 0.6,
    roof: 1.1,
  });
  stone.box(0, 0, 1.6, 25.6, 21, 3.4, capCol, { bottom: 0.86, top: 1.04, topTint: topGlow, left: 0.75, right: 0.75, roof: 1.1 });
  stone.box(0, 0, 0.95, 28.2, 27, 3.2, bodyDark, { bottom: 0.86, top: 1.04, topTint: topGlow, left: 0.75, right: 0.75, roof: 1.1 });

  // Glowing doorway (warm amber portal — deep amber so it never blows out).
  litWindow(-4.6, 1.7, 4.6, 10.4, 23.25, amber, 0.52);
  litWindow(-2.8, 1.7, 2.8, 9.4, 23.3, amberDeep, 0.42);
  // Brass door frame with stepped deco shoulders.
  for (const side of [-1, 1]) {
    brass.box(side * 5.35, 0.7, 11.2, 23.45, 1.35, 1.0, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.82, right: 0.82 });
    brass.box(side * 6.7, 8.7, 11.1, 23.35, 1.45, 0.85, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.82, right: 0.82 });
    brass.box(side * 8.0, 6.7, 10.1, 23.25, 1.25, 0.75, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.82, right: 0.82 });
  }
  brass.box(0, 10.55, 11.9, 23.45, 12.2, 1.15, brassCol, { bottom: 0.86, top: 1.1, topTint: brassHi, left: 0.82, right: 0.82 });

  /* ---------------- Shoulder pylons flanking the eye ------------------------ */
  for (const side of [-1, 1]) {
    const px = side * 18.8;
    stone.box(px, 92, 139, -1.0, 5.2, 6.6, pierCol, { bottom: 0.84, top: 1.04, topTint: ribTop, left: 0.74, right: 0.7, roof: 1.08 });
    stone.box(px, 139, 150, -1.0, 3.8, 5.2, capCol, { bottom: 0.86, top: 1.06, topTint: coreGlow, left: 0.74, right: 0.7, roof: 1.08 });
    stone.box(px, 150, 158, -1.0, 1.5, 1.5, ribCol, { bottom: 0.84, top: 1.08, topTint: ribTop, left: 0.74, right: 0.7 });
    stone.box(px, 158, 165, -1.0, 0.75, 0.75, ribCol, { bottom: 0.84, top: 1.1, topTint: ribTop, left: 0.74, right: 0.7 });
    // Brass collars.
    brass.box(px, 137.6, 139.6, -1.0, 6.2, 7.6, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.8, right: 0.8 });
    brass.box(px, 148.6, 150.1, -1.0, 4.6, 6.0, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.8, right: 0.8 });
    // Fluting on each pylon front.
    for (const rx of [-1.3, 0, 1.3]) {
      stone.box(px + rx, 96, 137.2, 2.55, 0.8, 1.1, ribCol, { bottom: 0.82, top: 1.1, topTint: ribTop, left: 0.74, right: 0.74 });
    }
    // Teal conduit running up the pylon front.
    conduits.quadZ(px - 0.22, 94, px + 0.22, 138.6, 3.25, white, white);
    // Beacon on the pylon tip.
    beacons.quadZ(px - 3.6, 161.6, px + 3.6, 168.8, 0.2, white, white, beaconRect);
  }

  /* ---------------- Crown spire rising behind the eye ----------------------- */
  stone.box(0, 148, 168, 0, 4.8, 4.2, body, { bottom: 0.84, top: 1.04, topTint: topGlow, left: 0.72, right: 0.72 });
  stone.box(0, 168, 180, 0, 3.3, 3.0, body, { bottom: 0.84, top: 1.05, topTint: topGlow, left: 0.72, right: 0.72 });
  stone.box(0, 180, 190, 0, 2.1, 2.0, body, { bottom: 0.84, top: 1.06, topTint: capCol, left: 0.72, right: 0.72 });
  stone.box(0, 190, 200.5, 0, 1.05, 1.05, ribCol, { bottom: 0.84, top: 1.1, topTint: ribTop, left: 0.74, right: 0.74 });
  // Fluting on the lower spire block.
  for (const rx of [-1.5, 0, 1.5]) {
    stone.box(rx, 149.5, 167.4, 2.3, 0.65, 0.9, ribCol, { bottom: 0.82, top: 1.12, topTint: ribTop, left: 0.74, right: 0.74 });
  }
  brass.box(0, 166.2, 168.3, 0, 6.4, 5.7, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.8, right: 0.8 });
  brass.box(0, 178.3, 180.2, 0, 4.5, 4.1, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.8, right: 0.8 });
  brass.box(0, 188.3, 190.2, 0, 3.0, 2.8, brassCol, { bottom: 0.86, top: 1.08, topTint: brassHi, left: 0.8, right: 0.8 });
  brass.box(0, 200.2, 203.6, 0, 2.0, 2.0, brassCol, { bottom: 0.9, top: 1.12, topTint: brassHi, left: 0.82, right: 0.82 });
  // Spire tip beacon.
  const tipSize = 9;
  beacons.quadZ(-tipSize / 2, TOWER.spireTipY - tipSize / 2, tipSize / 2, TOWER.spireTipY + tipSize / 2, 0.6, white, white, beaconRect);

  /* ---------------- Build merged tower meshes ------------------------------- */
  const group = new Group();
  const stoneMaterial = new MeshLambertMaterial({ vertexColors: true });
  group.add(new Mesh(stone.build(), stoneMaterial));

  const brassMaterial = new MeshLambertMaterial({
    vertexColors: true,
    emissive: new Color(0x3a2810),
    emissiveIntensity: 1,
  });
  group.add(new Mesh(brass.build(), brassMaterial));

  const windowMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const windowMesh = new Mesh(windows.build(), windowMaterial);
  windowMesh.renderOrder = 3;
  group.add(windowMesh);

  const conduitMaterial = new MeshBasicMaterial({
    color: new Color(0x3fd0a4),
    transparent: true,
    opacity: 0.82,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const conduitMesh = new Mesh(conduits.build(), conduitMaterial);
  conduitMesh.renderOrder = 4;
  group.add(conduitMesh);

  const beaconMaterial = new MeshBasicMaterial({
    map: deps.atlas.texture,
    color: new Color(0xffdca6),
    transparent: true,
    depthWrite: false,
    alphaTest: 0.02,
    fog: false,
  });
  const beaconMesh = new Mesh(beacons.build(), beaconMaterial);
  beaconMesh.renderOrder = 4;
  group.add(beaconMesh);

  /* ---------------- The Patron's eye assembly (local coords, y=0 at center) - */
  const eyeGroup = new Group();
  eyeGroup.position.set(0, TOWER.eyeY, 0);
  group.add(eyeGroup);

  // Dark socket medallion behind the lens so the eye never reads see-through.
  const socket = new Mesh(
    new CircleGeometry(13.6, 48),
    new MeshBasicMaterial({ color: 0x0c0806, fog: false }),
  );
  socket.position.set(0, 0, 10.7);
  eyeGroup.add(socket);

  // Lens: glowing amber eye texture.
  const lensMaterial = new MeshBasicMaterial({ map: deps.eyeTexture, fog: false });
  const lens = new Mesh(new CircleGeometry(TOWER.lensRadius, 64), lensMaterial);
  lens.position.set(0, 0, TOWER.eyeLensZ);
  lens.renderOrder = 2;
  eyeGroup.add(lens);

  // Brass frame: torus ring + deco sunburst rays (merged mesh).
  const frame = new MeshBuilder();
  frame.addGeometry(
    new TorusGeometry(15.6, 1.4, 10, 64),
    new Matrix4().makeTranslation(0, 0, 11.5),
    brassHi,
  );
  const rayCount = 16;
  const rayCol = new Color(0xecc983).multiplyScalar(BRASS_BOOST);
  const rayColIn = new Color(0xc89a50).multiplyScalar(BRASS_BOOST);
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * TAU + TAU / (rayCount * 2);
    const long = i % 2 === 0;
    const r0 = 16.4;
    const r1 = long ? 26.2 : 21.4;
    const w0 = long ? 1.3 : 1.0;
    const w1 = 0.16;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const px = -dy;
    const py = dx;
    const z = 11.05;
    frame.quad(
      [dx * r0 - px * w0, dy * r0 - py * w0, z],
      [dx * r0 + px * w0, dy * r0 + py * w0, z],
      [dx * r1 + px * w1, dy * r1 + py * w1, z],
      [dx * r1 - px * w1, dy * r1 - py * w1, z],
      [0, 0, 1],
      rayColIn,
      rayColIn,
      rayCol,
      rayCol,
    );
  }
  // Small brass studs between rays for deco detail.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = 15.4;
    frame.addGeometry(
      new TorusGeometry(0.95, 0.42, 6, 14),
      new Matrix4().makeTranslation(Math.cos(a) * r, Math.sin(a) * r, 11.7),
      brassHi,
    );
  }
  const frameMesh = new Mesh(frame.build(), brassMaterial);
  frameMesh.renderOrder = 1;
  eyeGroup.add(frameMesh);

  // Additive halo behind the lens (cut cleanly by the lens' depth edge).
  const haloMaterial = new SpriteMaterial({
    map: deps.haloTexture,
    color: new Color(0xffb347),
    transparent: true,
    opacity: 0.62,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const halo = new Sprite(haloMaterial);
  halo.position.set(0, 0, 11.25);
  halo.scale.setScalar(74);
  halo.renderOrder = 5;
  eyeGroup.add(halo);

  // Rotating sigil ring around the eye.
  const ringMaterial = new SpriteMaterial({
    map: deps.sigilTexture,
    color: new Color(0xffcf7a),
    transparent: true,
    opacity: 0.62,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const ring = new Sprite(ringMaterial);
  ring.position.set(0, 0, 12.7);
  ring.scale.setScalar(62);
  ring.renderOrder = 6;
  eyeGroup.add(ring);

  // Hot core bloom in front of the lens.
  const coreMaterial = new SpriteMaterial({
    map: deps.haloTexture,
    color: new Color(0xfff0c4),
    transparent: true,
    opacity: 0.5,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const core = new Sprite(coreMaterial);
  core.position.set(0, 0, 12.9);
  core.scale.setScalar(17);
  core.renderOrder = 7;
  eyeGroup.add(core);

  // Strong gold point light spilling from the eye onto the tower and city.
  // Sits just in front of the brass frame so the tiers below catch a warm wash.
  const eyeLight = new PointLight(0xffbe5c, 600, 560, 1.35);
  eyeLight.position.set(0, TOWER.eyeY + 2, 25);
  group.add(eyeLight);

  return {
    group,
    eyeGroup,
    eyeCenter: { x: 0, y: TOWER.eyeY, z: TOWER.eyeLensZ },
    spireTipY: TOWER.spireTipY,
    eyeLight,
    lensMaterial,
    halo,
    haloMaterial,
    ring,
    ringMaterial,
    core,
    coreMaterial,
    windowMaterial,
    conduitMaterial,
    brassMaterial,
    stoneMaterial,
    beaconMaterial,
  };
}
