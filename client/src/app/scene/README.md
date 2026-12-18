# Soulspire 3D scene

> **Status: not mounted.** The app shell no longer mounts this scene (`app.html` has no
> `#scene-host`). The current homepage uses two original SVG image assets
> (`client/public/assets/city-night.svg`, `skyscraper.svg`) and the play page a faint CSS
> background. The code below is kept for possible later use.

Procedural three.js backdrop for the daily climb: a 1950s occult art-deco city at night,
with the Patron's ziggurat tower and its colossal glowing amber eye at the centre of the
composition. As climb progress rises the camera ascends along the tower while the sky
warms from deep night toward an **amber dawn**. 100% procedural - geometry is generated
from a seeded RNG and every texture is drawn on a canvas at runtime. No copyrighted
assets, no external downloads, no environment maps.

## Files

| File | Role |
|---|---|
| `create-scene-director.ts` | `createSceneDirector(): SceneDirector` (contract in `core/models/api.models.ts`), re-exports `isReducedMotionPreferred` |
| `motion-preference.ts` | `isReducedMotionPreferred()` - `prefers-reduced-motion` helper |
| `rng.ts` | Seeded RNG (mulberry32) + math helpers |
| `mesh-builder.ts` | `MeshBuilder`: merges many art-deco boxes/windows/trims into a few `BufferGeometry` draw calls with baked vertex colours |
| `sky.ts` | `BackSide` sky dome with a per-vertex night → dawn gradient plus dawn-glow sprites |
| `skyline.ts` | Three parallax layers (far / mid / near) of stepped towers, spires and antenna masts with seeded lit windows and brass cornice highlights |
| `tower.ts` | The Patron's spire: stepped ziggurat tower, fluted ribs, brass cornices, teal conduits, shoulder pylons, needle crown and the amber eye |
| `atmosphere.ts` | Ground-haze bands near the horizon and slowly sweeping additive searchlight cones |
| `particles.ts` | High star field, drifting ember / soul motes and the `CelebrationBurst` summit sparks |
| `canvas-textures.ts` | Canvas-generated textures: window atlas, eye, sigil ring, halo, soft dot, beam, haze, light pools |

## Visual layers (back → front)

1. **Sky dome** - `BackSide` sphere, per-vertex vertical gradient; horizon/zenith
   colors lerp from deep night to amber dawn with progress. Not fogged; rendered
   behind everything.
2. **Stars** - `Points` dome (additive), fading as you climb; twinkle only on `high` quality.
3. **City skyline** - far / mid / near art-deco building layers merged into a handful of
   draw calls, with atlas-mapped lit windows and brass trims.
4. **Patron's tower** - central ziggurat spire with the glowing amber eye, teal energy
   conduits and a needle crown.
5. **Atmosphere** - horizon haze bands and sweeping searchlight cones.
6. **Soul motes** - additive `Points` with a soft-dot texture, teal → amber per-particle
   colors, drifting slowly upward with gentle sway and wrap-around.
7. **Celebration burst** - golden sparks fired from the tower on `celebrate()` plus a brief
   halo/light flare. Pure three.js; no postprocessing dependencies.

Camera: rises and tilts toward the eye with progress, with a subtle sway. All values are
smoothly damped toward targets every frame (`exp(-rate·dt)`), so `setProgress()` jumps
never snap.

## Performance notes

- **DPR clamp**: `min(devicePixelRatio, 2)` on `high`, forced `1` on `low`.
- **`low` quality**: halves particle draw counts via `geometry.setDrawRange`
  (buffers are untouched - switching back is instant) and disables star twinkle.
- **Resize**: `ResizeObserver` on the container; render size only updates when
  the CSS size actually changes. `visibilitychange` pauses/resumes the RAF loop.
- **Reduced motion**: when `prefers-reduced-motion: reduce` is set, no RAF loop
  runs at all - `setProgress`/`celebrate`/`setQuality` render single static
  frames, and camera sway is zeroed.
- **Determinism**: same seeds → same city and particle fields every load;
  particle updates are dt-scaled (frame-rate independent).
- **Disposal**: `dispose()` stops the loop, removes all listeners, disposes
  every geometry/material/texture and the renderer, and removes the canvas.
  `mount()` is idempotent-safe (re-mounting disposes the previous scene first).

## Rendering notes / gotchas

- Materials that must ignore fog (sky dome, eye, halo, particles) set
  `fog: false` **in their constructor** - changing it afterwards would trigger a
  shader recompile.
- Merged city/tower geometry carries baked vertex colours so one material paints a
  whole layer; windows and trims use the shared atlas + pooled textures.
- Particle systems pre-allocate one `Float32Array` each and mutate in place;
  there is no per-frame allocation outside the sky colour lerps.
- The scene is only ever loaded when `createSceneDirector()` is imported; with the
  scene unmounted the three.js bundle is not referenced by the home or play pages.
