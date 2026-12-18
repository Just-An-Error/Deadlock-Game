/**
 * Night → amber-dawn sky backdrop: a large BackSide sphere with a per-vertex
 * three-stop gradient (horizon / mid / zenith) plus additive dawn-glow sprites
 * that rise behind the skyline as climb progress approaches the summit.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  Color,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
} from 'three';
import { clamp, smoothstep } from './rng';

/** Sky gradient stops: [horizon, mid, zenith]. */
export const SKY_NIGHT: readonly Color[] = [new Color(0x16212c), new Color(0x0b1118), new Color(0x05070b)];
/** Amber dawn: horizon glow → amber → deeper copper zenith. */
export const SKY_DAWN: readonly Color[] = [new Color(0xffd27a), new Color(0xf2a54a), new Color(0xcf7a3c)];
/** Color the sky flashes toward during `celebrate()`. */
export const SKY_FLASH = new Color(0xfff3d6);

/** Fog colors matching the horizon. */
export const FOG_NIGHT = new Color(0x14202b);
export const FOG_DAWN = new Color(0xf0a552);

/** Hemisphere-light tints for night and dawn. */
export const HEMI_SKY_NIGHT = new Color(0xbdd0ea);
export const HEMI_GROUND_NIGHT = new Color(0x3c3a3c);
export const HEMI_SKY_DAWN = new Color(0xffd6a2);
export const HEMI_GROUND_DAWN = new Color(0x80502b);

export interface SkyBackdrop {
  mesh: Mesh;
  /** Writes the blended gradient for `dawn` (0..1) and `flash` (0..1). */
  setColors(dawn: number, flash: number): void;
  /** Dawn glow sprites behind the far skyline. */
  glow: Sprite;
  glowMaterial: SpriteMaterial;
  glowCore: Sprite;
  glowCoreMaterial: SpriteMaterial;
  setGlow(dawn: number, flash: number): void;
  dispose(): void;
}

const RADIUS = 900;

/** Builds the sky dome + dawn glow sprites. */
export function buildSky(haloTexture: Texture): SkyBackdrop {
  const geometry = new SphereGeometry(RADIUS, 44, 26);
  const position = geometry.getAttribute('position') as BufferAttribute;
  const count = position.count;
  const domeT = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // w = 0 at the horizon, ~1 at 60°+ elevation.
    const ny = position.getY(i) / RADIUS;
    domeT[i] = clamp(ny / 0.95, 0, 1);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const material = new MeshBasicMaterial({
    vertexColors: true,
    side: BackSide,
    fog: false,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  const glowMaterial = new SpriteMaterial({
    map: haloTexture,
    color: new Color(0xffc46b),
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const glow = new Sprite(glowMaterial);
  glow.position.set(-64, 58, -430);
  glow.scale.set(600, 460, 1);
  glow.renderOrder = -6;

  const glowCoreMaterial = new SpriteMaterial({
    map: haloTexture,
    color: new Color(0xfff0c8),
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const glowCore = new Sprite(glowCoreMaterial);
  glowCore.position.set(-64, 34, -428);
  glowCore.scale.set(260, 170, 1);
  glowCore.renderOrder = -6;

  const cH = new Color();
  const cM = new Color();
  const cZ = new Color();

  const setColors = (dawn: number, flash: number): void => {
    const d = clamp(dawn, 0, 1);
    const f = clamp(flash, 0, 1);
    cH.copy(SKY_NIGHT[0]!).lerp(SKY_DAWN[0]!, d).lerp(SKY_FLASH, f * 0.5);
    cM.copy(SKY_NIGHT[1]!).lerp(SKY_DAWN[1]!, d).lerp(SKY_FLASH, f * 0.4);
    cZ.copy(SKY_NIGHT[2]!).lerp(SKY_DAWN[2]!, d).lerp(SKY_FLASH, f * 0.3);
    const arr = colors;
    for (let i = 0; i < count; i++) {
      const w = domeT[i]!;
      let r: number;
      let g: number;
      let b: number;
      if (w < 0.3) {
        const s = smoothstep(w / 0.3);
        r = cH.r + (cM.r - cH.r) * s;
        g = cH.g + (cM.g - cH.g) * s;
        b = cH.b + (cM.b - cH.b) * s;
      } else {
        const s = smoothstep((w - 0.3) / 0.55);
        r = cM.r + (cZ.r - cM.r) * s;
        g = cM.g + (cZ.g - cM.g) * s;
        b = cM.b + (cZ.b - cM.b) * s;
      }
      arr[i * 3] = r;
      arr[i * 3 + 1] = g;
      arr[i * 3 + 2] = b;
    }
    (geometry.getAttribute('color') as BufferAttribute).needsUpdate = true;
  };

  const setGlow = (dawn: number, flash: number): void => {
    const d = clamp(dawn, 0, 1);
    glowMaterial.opacity = clamp(d * 0.72 + flash * 0.2, 0, 1);
    glowCoreMaterial.opacity = clamp(d * 0.85 + flash * 0.35, 0, 1);
    glow.visible = glowMaterial.opacity > 0.01;
    glowCore.visible = glowCoreMaterial.opacity > 0.01;
  };

  const dispose = (): void => {
    geometry.dispose();
    material.dispose();
    glowMaterial.dispose();
    glowCoreMaterial.dispose();
  };

  return { mesh, setColors, glow, glowMaterial, glowCore, glowCoreMaterial, setGlow, dispose };
}
