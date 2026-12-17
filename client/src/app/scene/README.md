# Soulspire 3D scene

Procedural three.js backdrop for the daily climb: a souls-like mountain at night
that warms toward an **amber dawn** as climb progress rises. 100% procedural —
geometry is generated from a seeded RNG and every texture is drawn on a canvas
at runtime. No copyrighted assets, no external downloads, no environment maps.

## Files

| File | Role |
|---|---|
| `create-scene-director.ts` | `createSceneDirector(): SceneDirector` (contract in `core/models/api.models.ts`), re-exports `isReducedMotionPreferred` |
| `motion-preference.ts` | `isReducedMotionPreferred()` — `prefers-reduced-motion` helper |
| `mountain.ts` | Stacked jagged ridge layers + peak spire (custom `BufferGeometry`), night→dawn stone tinting |
| `particles.ts` | Soul motes, star dome, `CelebrationBurst` (summit sparks) |
| `canvas-textures.ts` | Canvas-generated soft-dot / halo sprite textures |
| `terrain.ts` | Seeded RNG (mulberry32) + value noise for ridge profiles |

## Visual layers (back → front)

1. **Sky dome** — `BackSide` sphere, per-vertex vertical gradient; horizon/zenith
   colors lerp from deep night (`#10151d`/`#05070b`) to amber dawn (`#f2a54a`)
   with progress. Not fogged; rendered behind everything (`renderOrder = -1`).
2. **Stars** — `Points` dome (~520 dots, additive), opacity fades to ~0 as you
   climb; twinkle only on `high` quality.
3. **Mountain** — 4 stacked ridgeline shells (seeded jagged profiles, flat
   shading, progressively darker stone tones) + ground disc + peak spire.
   Stone colors lerp toward warm dawn tints in the upper half of the climb.
4. **Beacon ("Patron's light")** — emissive gold sphere at the summit, pulsing
   `PointLight`, additive halo sprite from a canvas radial-gradient texture.
5. **Soul motes** — ~300 additive `Points` with a soft-dot texture, teal→amber
   per-particle colors, drifting slowly upward with gentle sway and wrap-around.
6. **Celebration burst** — 160 golden sparks fired from the beacon on
   `celebrate()` (upward velocities, light gravity, ease-out fade) + a brief
   halo/light flare. Pure three.js; no postprocessing dependencies.

Camera: rises and pushes in toward the peak with progress, with a subtle sway.
All values are smoothly damped toward targets every frame (`exp(-rate·dt)`), so
`setProgress()` jumps never snap.

## Performance notes

- **DPR clamp**: `min(devicePixelRatio, 2)` on `high`, forced `1` on `low`.
- **`low` quality**: halves mote/star draw counts via `geometry.setDrawRange`
  (buffers are untouched — switching back is instant) and disables star twinkle.
- **Resize**: `ResizeObserver` on the container; render size only updates when
  the CSS size actually changes. `visibilitychange` pauses/resumes the RAF loop.
- **Reduced motion**: when `prefers-reduced-motion: reduce` is set, no RAF loop
  runs at all — `setProgress`/`celebrate`/`setQuality` render single static
  frames, and camera sway is zeroed.
- **Determinism**: same seeds → same mountain and particle fields every load;
  particle updates are dt-scaled (frame-rate independent).
- **Disposal**: `dispose()` stops the loop, removes all listeners, disposes
  every geometry/material/texture and the renderer, and removes the canvas.
  `mount()` is idempotent-safe (re-mounting disposes the previous scene first).

## Rendering notes / gotchas

- Materials that must ignore fog (sky dome, beacon, halo, particles) set
  `fog: false` **in their constructor** — changing it afterwards would trigger a
  shader recompile.
- Ridge geometry is non-indexed with `computeVertexNormals()` + `flatShading`
  for the low-poly look (per-face normals, no vertex-count overhead worry).
- Particle systems pre-allocate one `Float32Array` each and mutate in place;
  there is no per-frame allocation outside two `Color` lerps in the sky blend.
