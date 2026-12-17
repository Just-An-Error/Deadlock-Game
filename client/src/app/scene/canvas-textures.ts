/**
 * Procedural canvas-generated textures for the Soulspire scene.
 * No external assets — everything is drawn at runtime on a 2D canvas.
 */
import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
} from 'three';

/** Creates a 2D drawing context when a DOM canvas is available (null under SSR). */
function createCanvas2D(
  size: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  return ctx ? { canvas, ctx } : null;
}

/** Fallback 1x1 white texture (used only if canvas is unavailable, e.g. SSR). */
function fallbackTexture(): Texture {
  const tex = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** Assigns common sampler settings to a canvas texture. */
function configure(tex: CanvasTexture): CanvasTexture {
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial glow sprite (used for the beacon halo and celebration flare).
 * Falls off smoothly to fully transparent at the edges.
 */
export function createHaloTexture(size = 256): Texture {
  const made = createCanvas2D(size);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configure(new CanvasTexture(canvas));
}

/**
 * Soft round dot with a brighter core (soul motes, stars, celebration sparks).
 */
export function createSoftDotTexture(size = 64): Texture {
  const made = createCanvas2D(size);
  if (!made) return fallbackTexture();
  const { canvas, ctx } = made;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configure(new CanvasTexture(canvas));
}
