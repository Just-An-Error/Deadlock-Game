/**
 * Soulspire 3D scene director — a 1950s occult art-deco city at night, with the
 * Patron's ziggurat tower and its colossal glowing amber eye at the center of
 * the composition. As climb progress rises the camera ascends along the tower
 * and tilts up into the eye while the sky warms from deep night to amber dawn.
 *
 * 100% procedural (seeded geometry + runtime canvas textures). No assets, no
 * external requests. Implements the `SceneDirector` contract from
 * `core/models/api.models.ts`.
 */
import {
  Color,
  FogExp2,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  WebGLRendererParameters,
  type BufferGeometry,
  type Texture,
} from 'three';
import type { SceneDirector } from '../core/models/api.models';
import { buildAtmosphere, type AtmosphereBuild } from './atmosphere';
import {
  createBeamTexture,
  createEyeTexture,
  createHaloTexture,
  createHazeTexture,
  createPoolTexture,
  createSigilRingTexture,
  createSoftDotTexture,
  createWindowAtlas,
} from './canvas-textures';
import {
  FOG_DAWN,
  FOG_NIGHT,
  HEMI_GROUND_DAWN,
  HEMI_GROUND_NIGHT,
  HEMI_SKY_DAWN,
  HEMI_SKY_NIGHT,
  SKY_FLASH,
  buildSky,
  type SkyBackdrop,
} from './sky';
import { buildCity, type CityBuild } from './skyline';
import { buildTower, TOWER, type TowerBuild } from './tower';
import {
  buildSoulMotes,
  buildStars,
  CelebrationBurst,
  updateSoulMotes,
  updateStars,
  type PointsLayer,
} from './particles';
import { clamp, dampFactor, lerp, smoothstep } from './rng';
import { isReducedMotionPreferred } from './motion-preference';

/** Re-exported for convenience; also importable from './motion-preference'. */
export { isReducedMotionPreferred };

/* ------------------------------------------------------------------ */
/* Composition constants                                               */
/* ------------------------------------------------------------------ */

/** Vertical field of view (degrees). */
const VFOV = 58;
const TAN_HALF_VFOV = Math.tan((VFOV * Math.PI) / 360);

/** Camera keyframes: start low in the avenue → summit close-up at the eye. */
const CAM_X0 = -16;
const CAM_Y0 = 18;
const CAM_Z0 = 256;
const CAM_X1 = -4;
const CAM_Y1 = 108;
const CAM_Z1 = 72;
const CAM_LOOK_Y1 = 135;
/** Horizon height at progress 0 (fraction of viewport height from the top). */
const HORIZON_FRACTION = 0.62;
/** Horizontal screen position of the tower axis (0.1 of full width right of center). */
const TOWER_SCREEN_SHIFT = 0.2;

/** Particle budgets (high quality; 'low' halves them via drawRange). */
const MOTE_COUNT = 260;
const STAR_COUNT = 420;
const BURST_COUNT = 220;

/**
 * Progress at which the choreography reaches its end state (full summit view
 * at the eye + full amber dawn). The climb ratio is divided by this value, so
 * shorter climbs still reach a dramatic frame near their summit.
 */
const PROGRESS_FULL = 0.6;

/** Fog density (exponential-squared). */
const FOG_DENSITY = 0.0013;

const EYE_HALO_COLOR = new Color(0xffb347);
const EYE_FLARE_COLOR = new Color(0xfff0c8);
const EYE_CORE_COLOR = new Color(0xfff0c4);
const EYE_LIGHT_COLOR = new Color(0xffbe5c);

interface Size {
  w: number;
  h: number;
}

/** Everything the scene needs, built once in mount(). */
interface SceneContext {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  resizeObserver: ResizeObserver | null;
  sky: SkyBackdrop;
  city: CityBuild;
  tower: TowerBuild;
  atmosphere: AtmosphereBuild;
  motes: PointsLayer;
  stars: PointsLayer;
  burst: CelebrationBurst;
  hemiLight: HemisphereLight;
  textures: Texture[];
  // Animated state.
  progress: number;
  targetProgress: number;
  flare: number;
  time: number;
  zoom: number;
  width: number;
  height: number;
  lastSkyKey: number;
  // Quality / draw counts.
  quality: 'low' | 'high';
  moteVisible: number;
  starVisible: number;
  burstVisible: number;
  // Loop control.
  lastFrameTime: number;
  rafId: number;
  running: boolean;
  reducedMotion: boolean;
  lastRenderSize: Size;
}

/** Parses a container size, guarding zero-size containers. */
function readSize(container: HTMLElement): Size {
  const rect = container.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width || container.clientWidth || 1));
  const h = Math.max(1, Math.floor(rect.height || container.clientHeight || 1));
  return { w, h };
}

/**
 * Zoom factor that keeps the whole tower inside the frame on narrow (portrait)
 * viewports. On landscape desktop widths it is 1.
 */
function zoomForAspect(aspect: number): number {
  return clamp(0.46 / aspect, 1, 1.45);
}

/**
 * Returns the look-at X so that the tower axis (x = 0, z = 0) projects to
 * `50% + 10%` of the viewport width for any aspect ratio.
 */
function computeLookX(camX: number, camZ: number, aspect: number): number {
  const tanHalfH = TAN_HALF_VFOV * aspect;
  const d = TOWER_SCREEN_SHIFT * tanHalfH;
  const t = -camX / camZ;
  return camX + camZ * ((t - d) / (1 + t * d));
}

/** Rebuilds renderer size / pixel ratio / projection after a resize or quality change. */
function refreshRendererSize(c: SceneContext): void {
  const { w, h } = readSize(c.container);
  c.width = w;
  c.height = h;
  c.lastRenderSize = { w, h };
  const dpr = Math.min(
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    c.quality === 'high' ? 2 : 1,
  );
  c.renderer.setPixelRatio(dpr);
  c.renderer.setSize(w, h, false);
  c.camera.aspect = w / h;
  c.zoom = zoomForAspect(c.camera.aspect);
  c.camera.updateProjectionMatrix();
}

/** Applies the quality profile (DPR clamp, particle counts, beam sweep is read in update). */
function applyQualityToContext(c: SceneContext, quality: 'low' | 'high'): void {
  c.quality = quality;
  c.moteVisible = quality === 'high' ? c.motes.count : Math.ceil(c.motes.count / 2);
  c.starVisible = quality === 'high' ? c.stars.count : Math.ceil(c.stars.count / 2);
  c.burstVisible = quality === 'high' ? c.burst.count : Math.ceil(c.burst.count / 2);
  c.motes.points.geometry.setDrawRange(0, c.moteVisible);
  c.stars.points.geometry.setDrawRange(0, c.starVisible);
  c.burst.points.geometry.setDrawRange(0, c.burstVisible);
  refreshRendererSize(c);
}

/**
 * Advances every animated value by `dt` seconds (dt = 0 → exact static state
 * for the current progress / flare; used by the reduced-motion path).
 */
function updateSceneState(c: SceneContext, dt: number): void {
  const p = clamp(c.progress, 0, 1);
  // Front-loaded C1 ease mapped onto [0, PROGRESS_FULL]: the full summit view
  // and amber dawn are reached around 60% of the climb, so the daily summit
  // (≈33% of max altitude) lands near two-thirds of the way to the eye.
  const q = clamp(p / PROGRESS_FULL, 0, 1);
  const ease = smoothstep(1 - Math.pow(1 - q, 1.35));

  /* ---------------- Camera choreography ---------------- */
  const baseCamX = lerp(CAM_X0, CAM_X1, ease);
  const baseCamY = lerp(CAM_Y0, CAM_Y1, ease);
  const baseCamZ = lerp(CAM_Z0, CAM_Z1, ease) * c.zoom;
  // Pitch at p=0 so the horizon sits at HORIZON_FRACTION of the viewport height.
  const lookY0 = CAM_Y0 + CAM_Z0 * c.zoom * (2 * HORIZON_FRACTION - 1) * TAN_HALF_VFOV;
  const lookY = lerp(lookY0, CAM_LOOK_Y1, ease);

  const t = c.time;
  const sway = c.reducedMotion ? 0 : 1;
  const swayX = Math.sin(t * 0.23) * 2.0 * sway;
  const swayY = Math.sin(t * 0.31 + 1.3) * 1.3 * sway;
  const swayZ = Math.sin(t * 0.13 + 0.4) * 1.8 * sway;
  const camX = baseCamX + swayX;
  const camZ = baseCamZ + swayZ;
  c.camera.position.set(camX, baseCamY + swayY, camZ);
  const lookX =
    computeLookX(camX, baseCamZ, c.camera.aspect) +
    (Math.sin(t * 0.17 + 0.6) * 0.9 + swayX * 0.25) * sway;
  c.camera.lookAt(lookX, lookY + swayY * 0.3, 0);

  /* ---------------- Flare decay + sky / fog / light blend ---------------- */
  c.flare *= Math.exp(-dt * 2.1);
  if (c.flare < 0.001) c.flare = 0;
  const flash = Math.min(1, c.flare);
  const dawn = ease;

  const skyKey = Math.round(dawn * 600) * 1000 + Math.round(flash * 250);
  if (skyKey !== c.lastSkyKey) {
    c.lastSkyKey = skyKey;
    c.sky.setColors(dawn, flash * 0.85);
    c.sky.setGlow(dawn, flash);
  }

  const fog = c.scene.fog as FogExp2;
  fog.color.copy(FOG_NIGHT).lerp(FOG_DAWN, dawn).lerp(SKY_FLASH, flash * 0.16);
  c.hemiLight.color.copy(HEMI_SKY_NIGHT).lerp(HEMI_SKY_DAWN, dawn).lerp(SKY_FLASH, flash * 0.14);
  c.hemiLight.groundColor.copy(HEMI_GROUND_NIGHT).lerp(HEMI_GROUND_DAWN, dawn);
  c.hemiLight.intensity = 3.0 + 0.28 * dawn + 0.4 * flash;

  /* ---------------- Atmosphere: haze + searchlights ---------------- */
  c.atmosphere.update(t, !c.reducedMotion && c.quality === 'high', dawn, flash);

  /* ---------------- Patron's eye: pulse + celebration flare ---------------- */
  const pulse = Math.sin(t * 1.7);
  const pulse2 = Math.sin(t * 3.4 + 0.8);
  const eye = c.tower;

  eye.eyeGroup.scale.setScalar(1 + pulse * 0.022 + flash * 0.06);
  eye.halo.scale.setScalar(80 * (1 + pulse * 0.03 + flash * 0.62));
  eye.haloMaterial.opacity = clamp(0.6 + pulse * 0.05 + flash * 0.34, 0, 1);
  eye.haloMaterial.color.copy(EYE_HALO_COLOR).lerp(EYE_FLARE_COLOR, flash);

  eye.ring.scale.setScalar(64 * (1 + pulse * 0.012 + flash * 0.16));
  eye.ringMaterial.opacity = clamp(0.58 + pulse * 0.06 + flash * 0.32, 0, 1);
  eye.ringMaterial.rotation += dt * 0.055;

  eye.core.scale.setScalar(18 * (1 + pulse * 0.08 + flash * 2.4));
  eye.coreMaterial.opacity = clamp(0.42 + pulse * 0.06 + flash * 0.5, 0, 1);
  eye.coreMaterial.color.copy(EYE_CORE_COLOR).lerp(SKY_FLASH, flash);

  const lensBoost = 1 + flash * 1.0;
  eye.lensMaterial.color.setRGB(lensBoost, 1 + flash * 0.78, 1 + flash * 0.4);

  eye.eyeLight.intensity = (600 + pulse * 70 + pulse2 * 20) * (1 + flash * 1.9);
  eye.eyeLight.color.copy(EYE_LIGHT_COLOR).lerp(SKY_FLASH, flash * 0.6);

  eye.windowMaterial.opacity = 0.92 + pulse2 * 0.05;
  eye.conduitMaterial.opacity = clamp(0.68 + 0.2 * Math.sin(t * 2.1) + flash * 0.25, 0, 1);

  /* ---------------- Stars, embers, celebration burst ---------------- */
  c.stars.material.opacity = Math.max(0.04, 0.95 * (1 - dawn * 1.05) + flash * 0.3);
  if (c.quality === 'high') updateStars(c.stars, t);
  else c.stars.material.size = 2.1;

  if (dt > 0) updateSoulMotes(c.motes, t, dt, c.moteVisible);
  c.burst.update(dt);
}

/** Renders exactly one static frame with the current state (reduced motion). */
function renderStaticFrame(c: SceneContext): void {
  updateSceneState(c, 0);
  c.renderer.render(c.scene, c.camera);
}

/** Stops the RAF loop for a specific context (used by dispose). */
function stopLoopState(c: SceneContext): void {
  c.running = false;
  if (c.rafId !== 0) {
    cancelAnimationFrame(c.rafId);
    c.rafId = 0;
  }
}

/**
 * Creates the Soulspire scene director. See `SceneDirector` in
 * `core/models/api.models.ts` for the contract.
 */
export function createSceneDirector(): SceneDirector {
  let ctx: SceneContext | null = null;
  let visibilityHandler: (() => void) | null = null;
  let dprHandler: (() => void) | null = null;
  let qualityPref: 'low' | 'high' = 'high';
  let pendingProgress = 0;

  const tick = (): void => {
    if (!ctx || !ctx.running) return;
    ctx.rafId = requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - ctx.lastFrameTime) / 1000));
    ctx.lastFrameTime = now;

    // Smoothly chase the target progress (frame-rate independent).
    const k = dampFactor(dt, 3.2);
    ctx.progress += (ctx.targetProgress - ctx.progress) * k;
    if (Math.abs(ctx.targetProgress - ctx.progress) < 0.0004) ctx.progress = ctx.targetProgress;
    ctx.time += dt;

    updateSceneState(ctx, dt);
    ctx.renderer.render(ctx.scene, ctx.camera);
  };

  const startLoop = (): void => {
    if (!ctx || ctx.running || ctx.reducedMotion) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    ctx.running = true;
    ctx.lastFrameTime = performance.now();
    ctx.rafId = requestAnimationFrame(tick);
  };

  const stopLoop = (): void => {
    if (!ctx) return;
    stopLoopState(ctx);
  };

  const applyQuality = (quality: 'low' | 'high'): void => {
    qualityPref = quality;
    const c = ctx;
    if (!c) return;
    applyQualityToContext(c, quality);
    if (c.reducedMotion) renderStaticFrame(c);
  };

  const director: SceneDirector = {
    mount(container: HTMLElement): void {
      // Idempotent-safe: tear down any previous mount first.
      if (ctx) director.dispose();

      const { w, h } = readSize(container);
      const params: WebGLRendererParameters = {
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      };
      const renderer = new WebGLRenderer(params);
      renderer.setClearColor(0x05070b, 1);
      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      container.appendChild(canvas);

      const scene = new Scene();
      scene.fog = new FogExp2(FOG_NIGHT.getHex(), FOG_DENSITY);

      const aspect = w / h;
      const zoom = zoomForAspect(aspect);
      const camera = new PerspectiveCamera(VFOV, aspect, 0.5, 2800);
      camera.position.set(CAM_X0, CAM_Y0, CAM_Z0 * zoom);

      /* ---------------- Procedural textures ---------------- */
      const atlas = createWindowAtlas();
      const eyeTexture = createEyeTexture(512);
      const sigilTexture = createSigilRingTexture(512);
      const haloTexture = createHaloTexture(256);
      const dotTexture = createSoftDotTexture(64);
      const beamTexture = createBeamTexture(128, 256);
      const hazeTexture = createHazeTexture(256, 128);
      const poolTexture = createPoolTexture(256);
      const textures: Texture[] = [
        atlas.texture,
        eyeTexture,
        sigilTexture,
        haloTexture,
        dotTexture,
        beamTexture,
        hazeTexture,
        poolTexture,
      ];

      /* ---------------- World ---------------- */
      const sky = buildSky(haloTexture);
      scene.add(sky.mesh, sky.glow, sky.glowCore);

      const city = buildCity(atlas, poolTexture);
      scene.add(city.group);

      const tower = buildTower({ atlas, eyeTexture, sigilTexture, haloTexture });
      scene.add(tower.group);

      const atmosphere = buildAtmosphere(hazeTexture, beamTexture);
      scene.add(atmosphere.group);

      const hemiLight = new HemisphereLight(HEMI_SKY_NIGHT.getHex(), HEMI_GROUND_NIGHT.getHex(), 3.0);
      scene.add(hemiLight);

      const motes = buildSoulMotes(MOTE_COUNT, dotTexture);
      motes.points.geometry.setDrawRange(0, MOTE_COUNT);
      scene.add(motes.points);

      const stars = buildStars(STAR_COUNT, dotTexture);
      stars.points.geometry.setDrawRange(0, STAR_COUNT);
      scene.add(stars.points);

      const burst = new CelebrationBurst(BURST_COUNT, dotTexture, {
        x: tower.eyeCenter.x,
        y: tower.eyeCenter.y + 2,
        z: tower.eyeCenter.z + 9,
      });
      scene.add(burst.points);

      ctx = {
        renderer,
        scene,
        camera,
        canvas,
        container,
        resizeObserver: null,
        sky,
        city,
        tower,
        atmosphere,
        motes,
        stars,
        burst,
        hemiLight,
        textures,
        progress: pendingProgress,
        targetProgress: pendingProgress,
        flare: 0,
        time: 0,
        zoom,
        width: w,
        height: h,
        lastSkyKey: -1,
        quality: 'high',
        moteVisible: MOTE_COUNT,
        starVisible: STAR_COUNT,
        burstVisible: BURST_COUNT,
        lastFrameTime: performance.now(),
        rafId: 0,
        running: false,
        reducedMotion: isReducedMotionPreferred(),
        lastRenderSize: { w, h },
      };
      const active = ctx;

      /* ---------------- Listeners ---------------- */
      if (typeof ResizeObserver !== 'undefined') {
        active.resizeObserver = new ResizeObserver(() => {
          if (!ctx) return;
          const size = readSize(ctx.container);
          if (size.w === ctx.lastRenderSize.w && size.h === ctx.lastRenderSize.h) return;
          refreshRendererSize(ctx);
          if (ctx.reducedMotion) renderStaticFrame(ctx);
        });
        active.resizeObserver.observe(container);
      }
      visibilityHandler = () => {
        if (!ctx || ctx.reducedMotion) return;
        if (document.visibilityState === 'hidden') stopLoop();
        else startLoop();
      };
      document.addEventListener('visibilitychange', visibilityHandler);
      dprHandler = () => {
        // Window moved across monitors or resized: re-read DPR + size.
        if (!ctx) return;
        refreshRendererSize(ctx);
        if (ctx.reducedMotion) renderStaticFrame(ctx);
      };
      window.addEventListener('resize', dprHandler);

      // TEMP-DEBUG: exposed for visual verification in the browser.
      (window as unknown as Record<string, unknown>)['__scene'] = director;
      {
        const dbg = new URLSearchParams(location.search);
        if (dbg.get('bare') === '1') {
          document
            .querySelectorAll('app-header, main, app-footer, app-consent-banner, .skip-link')
            .forEach((e) => ((e as HTMLElement).style.display = 'none'));
        }
        if (dbg.has('p')) {
          const v = clamp(parseFloat(dbg.get('p') || '0') || 0, 0, 1);
          pendingProgress = v;
          active.progress = v;
          active.targetProgress = v;
        }
        if (dbg.get('q')) qualityPref = dbg.get('q') === 'low' ? 'low' : 'high';
        if (dbg.get('celebrate') === '1') {
          active.flare = clamp(parseFloat(dbg.get('f') || '0.9') || 0, 0, 1);
          active.burst.fire();
          active.burst.update(parseFloat(dbg.get('s') || '0.3') || 0);
        }
      }
      applyQualityToContext(active, qualityPref);
      if (active.reducedMotion) {
        renderStaticFrame(active);
      } else {
        updateSceneState(active, 0);
        active.renderer.render(active.scene, active.camera);
        startLoop();
      }
    },

    setProgress(ratio: number): void {
      const clamped = clamp(ratio, 0, 1);
      pendingProgress = clamped;
      const c = ctx;
      if (!c) return;
      c.targetProgress = clamped;
      if (c.reducedMotion) {
        c.progress = clamped;
        renderStaticFrame(c);
      }
      // Animated path: the loop chases targetProgress smoothly.
    },

    celebrate(): void {
      const c = ctx;
      if (!c) return;
      c.flare = 1;
      c.burst.fire();
      if (c.reducedMotion) {
        // Single suggestive frame: sparks just leaving the eye, bright flare.
        c.burst.update(0.35);
        c.flare = 0.85;
        renderStaticFrame(c);
      }
    },

    setQuality(q: 'low' | 'high'): void {
      applyQuality(q);
    },

    dispose(): void {
      const c = ctx;
      ctx = null;
      if (!c) return;
      stopLoopState(c);
      if (c.resizeObserver) {
        c.resizeObserver.disconnect();
        c.resizeObserver = null;
      }
      if (visibilityHandler) {
        document.removeEventListener('visibilitychange', visibilityHandler);
        visibilityHandler = null;
      }
      if (dprHandler) {
        window.removeEventListener('resize', dprHandler);
        dprHandler = null;
      }
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<{ dispose: () => void; map?: Texture | null }>();
      c.scene.traverse((object) => {
        if ('geometry' in object) {
          const g = (object as unknown as { geometry?: BufferGeometry }).geometry;
          if (g) geometries.add(g);
        }
        const material = (object as unknown as { material?: unknown }).material;
        if (Array.isArray(material)) {
          for (const m of material) materials.add(m as { dispose: () => void; map?: Texture | null });
        } else if (material) {
          materials.add(material as { dispose: () => void; map?: Texture | null });
        }
      });
      c.sky.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const tex of c.textures) tex.dispose();
      c.textures.length = 0;
      c.renderer.dispose();
      c.canvas.remove();
    },
  };

  return director;
}

/** Re-exported for README/tests: the spire tip height in world units. */
export const SPIRE_TIP_Y = TOWER.spireTipY;
