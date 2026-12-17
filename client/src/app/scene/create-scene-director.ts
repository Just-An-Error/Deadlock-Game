/**
 * Soulspire 3D scene director — procedural souls-like mountain at night that
 * warms toward an amber dawn as the climb progresses. Pure three.js, no assets.
 *
 * Implements the `SceneDirector` contract from `core/models/api.models.ts`.
 */
import type { SceneDirector } from '../core/models/api.models';
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Texture,
  WebGLRenderer,
  WebGLRendererParameters,
} from 'three';
import { buildMountain, applyDawnToMountain, type MountainBuild } from './mountain';
import {
  buildSoulMotes,
  buildStars,
  CelebrationBurst,
  updateSoulMotes,
  updateStars,
  type PointsLayer,
} from './particles';
import { createHaloTexture, createSoftDotTexture } from './canvas-textures';
import { isReducedMotionPreferred } from './motion-preference';

/** Re-exported for convenience; also importable from './motion-preference'. */
export { isReducedMotionPreferred };

/** Smooth 0..1 easing. */
function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** Frame-rate independent lerp factor for `exp(-rate * dt)` smoothing. */
function dampFactor(dt: number, rate: number): number {
  return 1 - Math.exp(-rate * dt);
}

/** Night → dawn color stops for sky gradient, fog and lights. */
const SKY_NIGHT_HORIZON = new Color(0x10151d);
const SKY_NIGHT_ZENITH = new Color(0x05070b);
const SKY_DAWN_HORIZON = new Color(0xf2a54a);
const SKY_DAWN_ZENITH = new Color(0x1d2733);
const LIGHT_NIGHT_SKY = new Color(0x1b2735);
const LIGHT_DAWN_SKY = new Color(0xd98c3f);
const BEACON_GOLD = new Color(0xffd27a);

/** Everything the scene needs, built once in mount(). */
interface SceneContext {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  resizeObserver: ResizeObserver | null;
  mountain: MountainBuild;
  dome: Mesh;
  domeT: Float32Array;
  domeColors: BufferAttribute;
  domeGeometry: BufferGeometry;
  motes: { group: Group; layer: PointsLayer };
  stars: { points: Points; layer: PointsLayer };
  burst: CelebrationBurst;
  beaconMesh: Mesh;
  beaconLight: PointLight;
  halo: Sprite;
  hemiLight: HemisphereLight;
  textures: Texture[];
  // Animated state (current values, lerped toward targets each frame).
  progress: number;
  targetProgress: number;
  dawnTint: number;
  skyBlend: number;
  cameraY: number;
  cameraZ: number;
  cameraX: number;
  flare: number;
  time: number;
  // Loop control.
  lastFrameTime: number;
  rafId: number;
  running: boolean;
  quality: 'low' | 'high';
  reducedMotion: boolean;
  lastRenderSize: { w: number; h: number };
}

/** Parses a container or window size, guarding zero-size containers. */
function readSize(container: HTMLElement): { w: number; h: number } {
  const rect = container.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width || container.clientWidth || 1));
  const h = Math.max(1, Math.floor(rect.height || container.clientHeight || 1));
  return { w, h };
}

/** Builds the sky dome: BackSide sphere with a per-vertex vertical gradient. */
function buildSkyDome(scene: Scene): Pick<SceneContext, 'dome' | 'domeT' | 'domeColors' | 'domeGeometry'> {
  const geometry = new SphereGeometry(600, 32, 20);
  const position = geometry.getAttribute('position') as BufferAttribute;
  const count = position.count;
  const domeT = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const ny = position.getY(i) / 600; // -1..1
    // Focus the gradient near the horizon; keep the zenith deep.
    const t = smoothstep(Math.min(1, Math.max(0, (ny + 0.12) / 0.9)));
    domeT[i] = t;
    colors[i * 3] = SKY_NIGHT_HORIZON.r;
    colors[i * 3 + 1] = SKY_NIGHT_HORIZON.g;
    colors[i * 3 + 2] = SKY_NIGHT_HORIZON.b;
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const material = new MeshBasicMaterial({
    vertexColors: true,
    side: BackSide,
    fog: false,
    depthWrite: false,
  });
  const dome = new Mesh(geometry, material);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  scene.add(dome);
  return { dome, domeT, domeColors: geometry.getAttribute('color') as BufferAttribute, domeGeometry: geometry };
}

/** Applies the current sky/fog/light blend to the dome, fog and hemisphere light. */
function applySky(ctx: SceneContext, horizon: Color, zenith: Color): void {
  const colors = ctx.domeColors.array as Float32Array;
  for (let i = 0; i < ctx.domeT.length; i++) {
    const t = ctx.domeT[i]!;
    colors[i * 3] = horizon.r + (zenith.r - horizon.r) * t;
    colors[i * 3 + 1] = horizon.g + (zenith.g - horizon.g) * t;
    colors[i * 3 + 2] = horizon.b + (zenith.b - horizon.b) * t;
  }
  ctx.domeColors.needsUpdate = true;
  (ctx.scene.fog as FogExp2).color.copy(horizon);
  ctx.hemiLight.color.lerpColors(LIGHT_NIGHT_SKY, LIGHT_DAWN_SKY, ctx.skyBlend);
}

/** Renders exactly one frame with the current state (reduced-motion path). */
function renderStaticFrame(ctx: SceneContext): void {
  applyProgressTargets(ctx);
  updateSceneState(ctx, 0);
  ctx.renderer.render(ctx.scene, ctx.camera);
}

/** Writes camera + effect targets derived from the current progress. */
function applyProgressTargets(ctx: SceneContext): void {
  const p = ctx.progress;
  ctx.skyBlend = smoothstep(p);
  ctx.dawnTint = smoothstep((p - 0.5) / 0.5);
  const ease = smoothstep(p);
  ctx.cameraX = ease * 6;
  ctx.cameraY = 24 + ease * 122;
  ctx.cameraZ = 130 - ease * 36;
}

/** Advances all animated state by dt seconds (dt=0 → exact target state). */
function updateSceneState(ctx: SceneContext, dt: number): void {
  const time = ctx.time + dt;
  ctx.time = time;
  const sway = ctx.reducedMotion ? 0 : 1;

  // Camera: eased drift toward the peak + subtle sway.
  const swayX = Math.sin(time * 0.4) * 1.2 * sway;
  const swayY = Math.sin(time * 0.53 + 1.7) * 0.8 * sway;
  ctx.camera.position.set(ctx.cameraX + swayX, ctx.cameraY + swayY, ctx.cameraZ);
  const lookY = 90 + ctx.skyBlend * 165;
  ctx.camera.lookAt(ctx.cameraX * 0.3, lookY, 0);

  // Beacon pulse + celebration flare.
  ctx.flare *= Math.exp(-dt * 2.4);
  const pulse = Math.sin(time * 2.2);
  ctx.beaconLight.intensity = 2.1 + pulse * 0.5 + ctx.flare * 7;
  const haloMaterial = ctx.halo.material as SpriteMaterial;
  const haloScale = 26 * (1 + pulse * 0.06) + ctx.flare * 34;
  ctx.halo.scale.setScalar(haloScale);
  haloMaterial.opacity = Math.min(1, 0.5 + ctx.flare * 0.5);

  // Mountain + sky toward dawn.
  applyDawnToMountain(ctx.mountain, ctx.dawnTint);
  const horizon = SKY_NIGHT_HORIZON.clone().lerp(SKY_DAWN_HORIZON, ctx.skyBlend);
  const zenith = SKY_NIGHT_ZENITH.clone().lerp(SKY_DAWN_ZENITH, ctx.skyBlend);
  applySky(ctx, horizon, zenith);

  // Stars fade out as the climb rises; twinkle only on 'high'.
  const starMat = ctx.stars.layer.points.material as PointsMaterial;
  starMat.opacity = Math.max(0.06, 0.9 * (1 - ctx.skyBlend * 1.05));
  if (ctx.quality === 'high') updateStars(ctx.stars.layer, time);

  // Soul motes drift; celebration sparks advance.
  updateSoulMotes(ctx.motes.layer, time, dt);
  ctx.burst.update(dt);
}

/**
 * Creates the Soulspire scene director. See `SceneDirector` in
 * `core/models/api.models.ts` for the contract.
 */
export function createSceneDirector(): SceneDirector {
  let ctx: SceneContext | null = null;
  let visibilityHandler: (() => void) | null = null;
  let dprHandler: (() => void) | null = null;

  const tick = (): void => {
    if (!ctx || !ctx.running) return;
    ctx.rafId = requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - ctx.lastFrameTime) / 1000));
    ctx.lastFrameTime = now;

    // Smoothly chase the target progress (frame-rate independent).
    const k = dampFactor(dt, 3.5);
    ctx.progress += (ctx.targetProgress - ctx.progress) * k;
    if (Math.abs(ctx.targetProgress - ctx.progress) < 0.0005) ctx.progress = ctx.targetProgress;
    applyProgressTargets(ctx);
    updateSceneState(ctx, dt);
    ctx.renderer.render(ctx.scene, ctx.camera);
  };

  const startLoop = (): void => {
    if (!ctx || ctx.running || ctx.reducedMotion) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    ctx.running = true;
    ctx.rafId = requestAnimationFrame(tick);
  };

  const stopLoop = (): void => {
    if (!ctx) return;
    ctx.running = false;
    if (ctx.rafId !== 0) {
      cancelAnimationFrame(ctx.rafId);
      ctx.rafId = 0;
    }
  };

  const resize = (): void => {
    if (!ctx) return;
    const { w, h } = readSize(ctx.container);
    const size = { w, h };
    if (size.w === ctx.lastRenderSize.w && size.h === ctx.lastRenderSize.h) return;
    ctx.lastRenderSize = size;
    ctx.renderer.setSize(w, h, false);
    ctx.camera.aspect = w / h;
    ctx.camera.updateProjectionMatrix();
  };

  const applyQuality = (quality: 'low' | 'high'): void => {
    if (!ctx) return;
    ctx.quality = quality;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, quality === 'high' ? 2 : 1);
    ctx.renderer.setPixelRatio(dpr);
    const moteCount = quality === 'high' ? ctx.motes.layer.count : Math.ceil(ctx.motes.layer.count / 2);
    ctx.motes.layer.points.geometry.setDrawRange(0, moteCount);
    const starCount = quality === 'high' ? ctx.stars.layer.count : Math.ceil(ctx.stars.layer.count / 2);
    ctx.stars.layer.points.geometry.setDrawRange(0, starCount);
    ctx.burst.points.geometry.setDrawRange(0, quality === 'high' ? Infinity : 60);
    // setPixelRatio needs an explicit setSize to rebuild the drawing buffer.
    const { w, h } = readSize(ctx.container);
    ctx.lastRenderSize = { w, h };
    ctx.renderer.setSize(w, h, false);
    ctx.camera.aspect = w / h;
    ctx.camera.updateProjectionMatrix();
    if (ctx.reducedMotion) renderStaticFrame(ctx);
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      container.appendChild(canvas);

      const scene = new Scene();
      scene.fog = new FogExp2(0x10151d, 0.0021);

      const camera = new PerspectiveCamera(55, w / h, 0.5, 1500);

      const mountain = buildMountain(64);
      scene.add(mountain.group);

      const sky = buildSkyDome(scene);

      // Beacon: glowing gold core + additive halo sprite + pulsing light.
      const beaconGeo = new SphereGeometry(2.2, 20, 14);
      const beaconMat = new MeshBasicMaterial({ color: BEACON_GOLD, fog: false });
      const beaconMesh = new Mesh(beaconGeo, beaconMat);
      const beaconY = mountain.beaconY + 3;
      beaconMesh.position.set(0, beaconY, 0);
      scene.add(beaconMesh);

      const haloTexture = createHaloTexture();
      const haloMaterial = new SpriteMaterial({
        map: haloTexture,
        color: 0xffd27a,
        transparent: true,
        opacity: 0.5,
        blending: AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const halo = new Sprite(haloMaterial);
      halo.position.set(0, beaconY, 0);
      halo.scale.setScalar(26);
      scene.add(halo);

      const beaconLight = new PointLight(0xffd27a, 2.1, 320, 1.4);
      beaconLight.position.set(0, beaconY + 1, 0);
      scene.add(beaconLight);

      const hemiLight = new HemisphereLight(0x1b2735, 0x0a0c0f, 0.85);
      scene.add(hemiLight);

      // Particle layers (high-quality counts; 'low' trims via drawRange).
      const dotTexture = createSoftDotTexture();
      const motes = buildSoulMotes(300, dotTexture);
      scene.add(motes.group);
      const stars = buildStars(520, dotTexture);
      scene.add(stars.points);

      const burst = new CelebrationBurst(160, dotTexture, { x: 0, y: beaconY, z: 0 });
      scene.add(burst.points);

      ctx = {
        renderer,
        scene,
        camera,
        canvas,
        container,
        resizeObserver: null,
        mountain,
        dome: sky.dome,
        domeT: sky.domeT,
        domeColors: sky.domeColors,
        domeGeometry: sky.domeGeometry,
        motes,
        stars,
        burst,
        beaconMesh,
        beaconLight,
        halo,
        hemiLight,
        textures: [haloTexture, dotTexture],
        progress: 0,
        targetProgress: 0,
        dawnTint: 0,
        skyBlend: 0,
        cameraX: 0,
        cameraY: 24,
        cameraZ: 130,
        flare: 0,
        time: 0,
        lastFrameTime: performance.now(),
        rafId: 0,
        running: false,
        quality: 'high',
        reducedMotion: isReducedMotionPreferred(),
        lastRenderSize: { w, h },
      };

      // Listeners.
      if (typeof ResizeObserver !== 'undefined') {
        ctx.resizeObserver = new ResizeObserver(() => resize());
        ctx.resizeObserver.observe(container);
      }
      visibilityHandler = () => {
        if (!ctx || ctx.reducedMotion) return;
        if (document.visibilityState === 'hidden') stopLoop();
        else startLoop();
      };
      document.addEventListener('visibilitychange', visibilityHandler);
      dprHandler = () => applyQuality(ctx ? ctx.quality : 'high');
      window.addEventListener('resize', dprHandler);

      applyQuality('high');
      renderStaticFrame(ctx);
      startLoop();
    },

    setProgress(ratio: number): void {
      if (!ctx) return;
      const clamped = Math.min(1, Math.max(0, ratio));
      ctx.targetProgress = clamped;
      if (ctx.reducedMotion) {
        ctx.progress = clamped;
        renderStaticFrame(ctx);
      }
      // Animated path: the loop chases targetProgress smoothly.
    },

    celebrate(): void {
      if (!ctx) return;
      ctx.flare = 1;
      ctx.burst.fire();
      if (ctx.reducedMotion) {
        // Single suggestive frame: sparks just leaving the apex.
        ctx.burst.update(0.35);
        ctx.flare = 0.85;
        updateSceneState(ctx, 0);
        ctx.renderer.render(ctx.scene, ctx.camera);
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
      c.scene.traverse((object) => {
        if (object instanceof Mesh || object instanceof Points || object instanceof Sprite) {
          const geometry = (object as unknown as { geometry?: BufferGeometry }).geometry;
          geometry?.dispose();
          const material = (object as unknown as { material?: unknown }).material;
          if (Array.isArray(material)) material.forEach((m) => disposeMaterial(m));
          else if (material) disposeMaterial(material);
        }
      });
      for (const tex of c.textures) tex.dispose();
      c.textures.length = 0;
      c.renderer.dispose();
      c.canvas.remove();
    },
  };

/** Stops the RAF loop for a specific context (used by dispose). */
function stopLoopState(c: SceneContext): void {
  c.running = false;
  if (c.rafId !== 0) {
    cancelAnimationFrame(c.rafId);
    c.rafId = 0;
  }
}

/** Disposes a material and any texture maps it references. */
function disposeMaterial(material: unknown): void {
  const m = material as { dispose?: () => void; map?: Texture | null };
  m.map?.dispose();
  m.dispose?.();
}

  return director;
}
