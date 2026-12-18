/**
 * Procedural canvas-generated textures for the Soulspire occult art-deco city.
 * No external assets, no image decoding — every texture is painted at runtime
 * on a 2D canvas with a seeded RNG, so the scene is 100% original.
 */
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
} from 'three';
import { mulberry32, type Rng } from './rng';

const TAU = Math.PI * 2;

/** Creates a 2D drawing context when a DOM canvas is available (null under SSR). */
function createCanvas2D(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return ctx ? { canvas, ctx } : null;
}

/** Fallback 1x1 texture (used only if canvas is unavailable, e.g. SSR). */
function fallbackTexture(): Texture {
  const tex = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** Assigns common sampler settings to a canvas texture. */
function configure(tex: CanvasTexture, clamp = true): CanvasTexture {
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  if (clamp) {
    tex.wrapS = ClampToEdgeWrapping;
    tex.wrapT = ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial glow sprite (halo behind the Patron's eye, celebration flare). */
export function createHaloTexture(size = 256): Texture {
  const made = createCanvas2D(size, size);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.62)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.24)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configure(new CanvasTexture(canvas));
}

/** Soft round dot with a bright core (motes, stars, celebration sparks). */
export function createSoftDotTexture(size = 64): Texture {
  const made = createCanvas2D(size, size);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.25)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configure(new CanvasTexture(canvas));
}

/* ------------------------------------------------------------------ */
/* Lit-window atlas                                                    */
/* ------------------------------------------------------------------ */

/** Result of `createWindowAtlas`: a 4x4 grid of facade window patterns. */
export interface WindowAtlas {
  texture: Texture;
  cols: number;
  rows: number;
  /** Tile indices 0..cols*rows-1 (the last tile is the beacon glow). */
  patternTiles: number;
  beaconTile: number;
}

type WindowStyle = 'rect' | 'arch' | 'strip' | 'pair';

interface WindowPattern {
  cols: number;
  rows: number;
  wFrac: number;
  hFrac: number;
  style: WindowStyle;
  lit: number;
  teal: number;
}

const WINDOW_PATTERNS: readonly WindowPattern[] = [
  { cols: 4, rows: 6, wFrac: 0.36, hFrac: 0.46, style: 'pair', lit: 0.66, teal: 0.05 },
  { cols: 5, rows: 4, wFrac: 0.3, hFrac: 0.62, style: 'strip', lit: 0.6, teal: 0.08 },
  { cols: 5, rows: 7, wFrac: 0.42, hFrac: 0.42, style: 'rect', lit: 0.6, teal: 0.06 },
  { cols: 6, rows: 3, wFrac: 0.34, hFrac: 0.72, style: 'strip', lit: 0.62, teal: 0.1 },
  { cols: 3, rows: 6, wFrac: 0.62, hFrac: 0.44, style: 'rect', lit: 0.68, teal: 0.04 },
  { cols: 4, rows: 5, wFrac: 0.42, hFrac: 0.5, style: 'arch', lit: 0.62, teal: 0.09 },
  { cols: 3, rows: 4, wFrac: 0.6, hFrac: 0.56, style: 'pair', lit: 0.64, teal: 0.1 },
  { cols: 6, rows: 6, wFrac: 0.3, hFrac: 0.5, style: 'rect', lit: 0.52, teal: 0.07 },
  { cols: 4, rows: 7, wFrac: 0.28, hFrac: 0.58, style: 'strip', lit: 0.64, teal: 0.06 },
  { cols: 5, rows: 5, wFrac: 0.38, hFrac: 0.5, style: 'arch', lit: 0.58, teal: 0.08 },
  { cols: 3, rows: 5, wFrac: 0.68, hFrac: 0.42, style: 'rect', lit: 0.72, teal: 0.05 },
  { cols: 4, rows: 8, wFrac: 0.38, hFrac: 0.4, style: 'pair', lit: 0.62, teal: 0.07 },
  { cols: 5, rows: 3, wFrac: 0.32, hFrac: 0.78, style: 'strip', lit: 0.6, teal: 0.12 },
  { cols: 4, rows: 4, wFrac: 0.5, hFrac: 0.5, style: 'arch', lit: 0.66, teal: 0.08 },
  { cols: 6, rows: 5, wFrac: 0.36, hFrac: 0.5, style: 'rect', lit: 0.58, teal: 0.06 },
];

/** Paints one window shape (rounded rect, arched top, etc.) into the cell. */
function paintWindow(
  ctx: CanvasRenderingContext2D,
  style: WindowStyle,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.beginPath();
  if (style === 'arch') {
    const r = w / 2;
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.arc(x + r, y + r, r, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  } else if (style === 'strip') {
    ctx.rect(x, y, w, h);
  } else {
    const r = Math.min(w, h) * 0.18;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

const AMBER = { r: 240, g: 166, b: 63 };
const AMBER_BRIGHT = { r: 255, g: 211, b: 122 };
const TEAL = { r: 63, g: 208, b: 164 };

function paintPatternTile(
  ctx: CanvasRenderingContext2D,
  pattern: WindowPattern,
  cellX: number,
  cellY: number,
  size: number,
  rand: Rng,
): void {
  const inset = 20;
  const left = cellX + inset;
  const top = cellY + inset;
  const inner = size - inset * 2;
  const cw = inner / pattern.cols;
  const ch = inner / pattern.rows;
  for (let r = 0; r < pattern.rows; r++) {
    for (let c = 0; c < pattern.cols; c++) {
      const cx = left + (c + 0.5) * cw;
      const cy = top + (r + 0.5) * ch;
      const lit = rand() < pattern.lit;
      const isTeal = lit && rand() < pattern.teal;
      const brightness = 0.72 + rand() * 0.28;
      const bright = rand() < 0.16;
      const palette = isTeal ? TEAL : bright ? AMBER_BRIGHT : AMBER;

      ctx.save();
      if (!lit) {
        // Unlit glass: faint cold reflection so facades keep a subtle grid.
        ctx.fillStyle = 'rgba(110,140,175,0.11)';
        const uw = cw * pattern.wFrac;
        const uh = ch * pattern.hFrac;
        if (pattern.style === 'pair') {
          ctx.fillRect(cx - uw * 0.5, cy - uh * 0.5, uw * 0.42, uh);
          ctx.fillRect(cx + uw * 0.08, cy - uh * 0.5, uw * 0.42, uh);
        } else {
          paintWindow(ctx, pattern.style, cx - uw / 2, cy - uh / 2, uw, uh);
          ctx.fill();
        }
        ctx.restore();
        continue;
      }

      const rgb = `${palette.r},${palette.g},${palette.b}`;
      // Soft halo around the lit window.
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(cw, ch) * 0.8);
      halo.addColorStop(0, `rgba(${rgb},${0.36 * brightness})`);
      halo.addColorStop(0.55, `rgba(${rgb},${0.12 * brightness})`);
      halo.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(cx - cw, cy - ch, cw * 2, ch * 2);

      const drawOne = (wx: number, ww: number): void => {
        const wh = ch * pattern.hFrac;
        const wy = cy - wh / 2;
        ctx.shadowColor = `rgba(${rgb},0.9)`;
        ctx.shadowBlur = 9;
        ctx.fillStyle = `rgba(${rgb},${brightness})`;
        paintWindow(ctx, pattern.style, wx, wy, ww, wh);
        ctx.fill();
        ctx.shadowBlur = 0;
        // Brighter core, slightly lighter at the top like a lit interior.
        const grad = ctx.createLinearGradient(0, wy, 0, wy + wh);
        grad.addColorStop(0, `rgba(255,244,214,${0.45 * brightness})`);
        grad.addColorStop(0.45, `rgba(${rgb},0)`);
        grad.addColorStop(1, `rgba(${isTeal ? '10,40,36' : '60,26,6'},${0.35 * brightness})`);
        ctx.fillStyle = grad;
        paintWindow(ctx, pattern.style, wx, wy, ww, wh);
        ctx.fill();
      };

      if (pattern.style === 'pair') {
        const uw = cw * pattern.wFrac;
        drawOne(cx - uw * 0.5, uw * 0.42);
        drawOne(cx + uw * 0.08, uw * 0.42);
      } else {
        drawOne(cx - (cw * pattern.wFrac) / 2, cw * pattern.wFrac);
      }
      ctx.restore();
    }
  }
}

/**
 * Builds the lit-window atlas: 4x4 tiles of art-deco window patterns (amber
 * with a few teal ones, transparent background) plus one soft beacon-glow tile
 * for antenna tips. Deterministic for a given seed.
 */
export function createWindowAtlas(seed = 0x51a7e1): WindowAtlas {
  const cols = 4;
  const rows = 4;
  const size = 1024;
  const cell = size / cols;
  const made = createCanvas2D(size, size);
  if (!made) {
    return { texture: fallbackTexture(), cols, rows, patternTiles: 15, beaconTile: 15 };
  }
  const { canvas, ctx } = made;
  const rand = mulberry32(seed);
  for (let i = 0; i < WINDOW_PATTERNS.length; i++) {
    const tx = i % cols;
    const ty = Math.floor(i / cols);
    paintPatternTile(ctx, WINDOW_PATTERNS[i]!, tx * cell, ty * cell, cell, rand);
  }
  // Beacon tile (index 15): warm glow dot for spires and antenna masts.
  const bx = 3 * cell + cell / 2;
  const by = 3 * cell + cell / 2;
  const beacon = ctx.createRadialGradient(bx, by, 0, bx, by, cell * 0.46);
  beacon.addColorStop(0, 'rgba(255,248,224,1)');
  beacon.addColorStop(0.16, 'rgba(255,214,130,0.95)');
  beacon.addColorStop(0.4, 'rgba(240,166,63,0.5)');
  beacon.addColorStop(0.75, 'rgba(240,140,50,0.12)');
  beacon.addColorStop(1, 'rgba(240,140,50,0)');
  ctx.fillStyle = beacon;
  ctx.fillRect(3 * cell, 3 * cell, cell, cell);
  return {
    texture: configure(new CanvasTexture(canvas)),
    cols,
    rows,
    patternTiles: WINDOW_PATTERNS.length,
    beaconTile: WINDOW_PATTERNS.length,
  };
}

/* ------------------------------------------------------------------ */
/* Patron's eye lens + sigil ring                                      */
/* ------------------------------------------------------------------ */

/**
 * The Patron's eye: a colossal glowing amber lens (512px). Painted as a deco
 * sunburst disc with a luminous almond eye, radiating iris and vertical slit
 * pupil — half portal, half gaze.
 */
export function createEyeTexture(size = 512): Texture {
  const made = createCanvas2D(size, size);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const s = size / 512;
  ctx.scale(s, s);
  const cx = 256;
  const cy = 256;

  // 1. Amber portal disc base.
  const base = ctx.createRadialGradient(cx, cy, 8, cx, cy, 256);
  base.addColorStop(0.0, '#fff4d2');
  base.addColorStop(0.26, '#ffd27a');
  base.addColorStop(0.5, '#f0a63f');
  base.addColorStop(0.72, '#c96a1e');
  base.addColorStop(0.9, '#7c3610');
  base.addColorStop(1.0, '#3f1a07');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(cx, cy, 256, 0, TAU);
  ctx.fill();

  // 2. Deco sunburst rays + concentric rings behind the eye.
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const major = i % 4 === 0;
    ctx.strokeStyle = major ? 'rgba(72,32,10,0.55)' : 'rgba(255,232,168,0.3)';
    ctx.lineWidth = major ? 6 : 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 170, Math.sin(a) * 170);
    ctx.lineTo(Math.cos(a) * (major ? 250 : 226), Math.sin(a) * (major ? 250 : 226));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(74,34,10,0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 168, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,238,190,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 159, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // 3. Almond eye (luminous sclera).
  const almond = (): void => {
    ctx.beginPath();
    ctx.moveTo(40, cy);
    ctx.bezierCurveTo(118, 84, 394, 84, 472, cy);
    ctx.bezierCurveTo(394, 428, 118, 428, 40, cy);
    ctx.closePath();
  };
  const sclera = ctx.createRadialGradient(cx, cy, 20, cx, cy, 250);
  sclera.addColorStop(0.0, '#fffdf4');
  sclera.addColorStop(0.45, '#ffeab4');
  sclera.addColorStop(0.8, '#ffc65c');
  sclera.addColorStop(1.0, '#ec8f2c');
  almond();
  ctx.fillStyle = sclera;
  ctx.fill();
  // Lid shadow + dark art-deco outline.
  ctx.save();
  almond();
  ctx.clip();
  const lidTop = ctx.createLinearGradient(0, 120, 0, 220);
  lidTop.addColorStop(0, 'rgba(110,52,16,0.5)');
  lidTop.addColorStop(1, 'rgba(110,52,16,0)');
  ctx.fillStyle = lidTop;
  ctx.fillRect(0, 110, 512, 120);
  const lidBottom = ctx.createLinearGradient(0, 340, 0, 400);
  lidBottom.addColorStop(0, 'rgba(110,52,16,0)');
  lidBottom.addColorStop(1, 'rgba(110,52,16,0.38)');
  ctx.fillStyle = lidBottom;
  ctx.fillRect(0, 340, 512, 70);
  ctx.restore();
  almond();
  ctx.strokeStyle = '#351706';
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 4. Iris: concentric rings, radial striations, glowing rim.
  ctx.save();
  ctx.translate(cx, cy);
  const iris = ctx.createRadialGradient(0, 0, 6, 0, 0, 106);
  iris.addColorStop(0.0, '#fffbea');
  iris.addColorStop(0.3, '#ffe08f');
  iris.addColorStop(0.62, '#f5a63f');
  iris.addColorStop(0.86, '#cf6f20');
  iris.addColorStop(1.0, '#8c3f12');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(0, 0, 106, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,196,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + 0.04;
    const inner = 50 + (i % 3) * 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * 100, Math.sin(a) * 100);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(74,32,9,0.42)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + 0.12;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 64, Math.sin(a) * 64);
    ctx.lineTo(Math.cos(a) * 98, Math.sin(a) * 98);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3d1c08';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, 106, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,236,180,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 98, 0, TAU);
  ctx.stroke();

  // 5. Vertical slit pupil with a molten inner core.
  ctx.fillStyle = '#170b04';
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 78, 0, 0, TAU);
  ctx.fill();
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  core.addColorStop(0, 'rgba(255,224,146,0.95)');
  core.addColorStop(0.55, 'rgba(240,160,60,0.5)');
  core.addColorStop(1, 'rgba(240,160,60,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 40, 0, 0, TAU);
  ctx.fill();
  // Thin gold rim around the pupil.
  ctx.strokeStyle = 'rgba(255,226,150,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 78, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // 6. Catchlight + edge vignette + hot rim.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(222, 214, 15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(284, 300, 7, 0, TAU);
  ctx.fill();
  const rim = ctx.createRadialGradient(cx, cy, 150, cx, cy, 256);
  rim.addColorStop(0, 'rgba(30,12,4,0)');
  rim.addColorStop(0.72, 'rgba(30,12,4,0.18)');
  rim.addColorStop(0.94, 'rgba(26,10,3,0.42)');
  rim.addColorStop(1, 'rgba(60,26,8,0.1)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(cx, cy, 256, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,222,150,0.6)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 247, 0, TAU);
  ctx.stroke();

  return configure(new CanvasTexture(canvas));
}

/**
 * Rotating occult sigil ring drawn around the eye: concentric rings, 48 deco
 * ticks, compass pips and radial dashes. White-on-transparent (tinted additive).
 */
export function createSigilRingTexture(size = 512): Texture {
  const made = createCanvas2D(size, size);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const s = size / 512;
  ctx.scale(s, s);
  ctx.translate(256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.lineCap = 'butt';

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 248, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 238, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, 228, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.arc(0, 0, 176, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 166, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 48 ticks, every 4th longer, every 12th with a diamond pip.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const major = i % 4 === 0;
    const r0 = 184;
    const r1 = major ? 218 : 202;
    ctx.lineWidth = major ? 4.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r = 226;
    ctx.save();
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Four cardinal arrowheads pointing outward.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(252, 0);
    ctx.lineTo(232, -11);
    ctx.lineTo(232, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  return configure(new CanvasTexture(canvas));
}

/* ------------------------------------------------------------------ */
/* Atmosphere helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Searchlight beam texture: a narrow, bright apex at the bottom of the image
 * (uv.y = 0, where the beam plane meets the rooftop lamp) that widens and fades
 * toward the far end (uv.y = 1). Every row is painted with a horizontal
 * gradient so the cone's edges feather to fully transparent — crossed with a
 * second plane it reads as a soft volumetric shaft.
 */
export function createBeamTexture(width = 128, height = 256): Texture {
  const made = createCanvas2D(width, height);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const cx = width / 2;
  for (let y = 0; y < height; y++) {
    const t = 1 - y / (height - 1); // 0 at the apex row (bottom), 1 at the far end
    const halfW = (0.04 + 0.46 * Math.pow(t, 0.85)) * width;
    const vertical = Math.pow(1 - t, 1.3) * (0.6 + 0.4 * Math.exp(-t * 16));
    const grad = ctx.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
    grad.addColorStop(0.0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.24, `rgba(255,255,255,${(0.3 * vertical).toFixed(4)})`);
    grad.addColorStop(0.5, `rgba(255,255,255,${(0.92 * vertical).toFixed(4)})`);
    grad.addColorStop(0.76, `rgba(255,255,255,${(0.3 * vertical).toFixed(4)})`);
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - halfW - 1, y, halfW * 2 + 2, 1);
  }
  // Soft bloom at the source lamp (apex at the bottom of the canvas).
  const lampY = height - 3;
  const lamp = ctx.createRadialGradient(cx, lampY, 0, cx, lampY, width * 0.16);
  lamp.addColorStop(0, 'rgba(255,255,255,0.95)');
  lamp.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  lamp.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, height - width * 0.34, width, width * 0.34);
  return configure(new CanvasTexture(canvas));
}

/**
 * Ground-haze band: soft horizontal mist, strongest near the bottom and
 * feathered at the left/right ends so the plane never shows a hard edge.
 */
export function createHazeTexture(width = 256, height = 128): Texture {
  const made = createCanvas2D(width, height);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const vert = ctx.createLinearGradient(0, 0, 0, height);
  vert.addColorStop(0.0, 'rgba(255,255,255,0)');
  vert.addColorStop(0.3, 'rgba(255,255,255,0.2)');
  vert.addColorStop(0.62, 'rgba(255,255,255,0.6)');
  vert.addColorStop(0.86, 'rgba(255,255,255,0.9)');
  vert.addColorStop(1.0, 'rgba(255,255,255,0.5)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, width, height);
  // Feather horizontally.
  ctx.globalCompositeOperation = 'destination-in';
  const horiz = ctx.createLinearGradient(0, 0, width, 0);
  horiz.addColorStop(0.0, 'rgba(255,255,255,0)');
  horiz.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  horiz.addColorStop(0.5, 'rgba(255,255,255,1)');
  horiz.addColorStop(0.78, 'rgba(255,255,255,0.85)');
  horiz.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
  return configure(new CanvasTexture(canvas));
}

/** Radial glow used for the tower base pool and wet-avenue reflection. */
export function createPoolTexture(size = 256): Texture {
  const made = createCanvas2D(size, size);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.42)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configure(new CanvasTexture(canvas));
}
