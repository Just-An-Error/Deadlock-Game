# Soulspire — Redesign v2 (binding spec)

Feedback from the owner, and how we fix it.

## 1. Mechanic: a 30-second window, not one shot

Reference: Targon Climb / Krillion. **A question is a 30-second window, not a single attempt.**

- The 30 s countdown starts when the question appears and **never stops on a wrong guess**.
- The player may submit **unlimited guesses** inside the window.
- **Wrong guess** → input clears immediately, a short inline "not accepted" toast appears
  (~900 ms, non-blocking), a subtle shake, and the timer keeps running. **The question does
  NOT advance.** Time is the only cost.
- **Close typo** → "Did you mean X?" chip: clicking it fills the input and re-submits.
- **Correct guess** → the answer is **locked**: tier badge + meters appear, the input is
  disabled. The question still does **not auto-advance** before the timer ends; the player may
  press "Next" to continue early, otherwise it advances when the clock hits 0.
- **Timer reaches 0** → if nothing was locked, the question is recorded as 0 m (timeout) and
  advances automatically. If something was locked, it advances keeping the score.
- Progress dots: one per question — empty (unanswered), tier-colored (locked), dark red (miss).

State machine per question (ProgressService):
`'guessing' → ('locked' | 'expired')`; a guess never ends the question by itself.

Data changes: `QuestionResult` gains `guesses: string[]` (every attempt, in order) and
`locked: boolean`. Keep `meters`, `tier`, `entityId`, `entityName`, `correct`, `timedOut`.
Persist as before (consent-gated).

## 2. Art direction: Deadlock, not a generic mountain

Deadlock's visual identity (for inspiration only — **no Valve assets, no copied art**):
1950s **occult New York**: art-deco ziggurat skyscrapers, brass and dark stone, amber
street-light glow, teal occult energy, brick + soot, art-deco posters, a colossal **Patron**
figure/spire radiating gold. Moody, foggy, cinematic, high contrast, warm amber vs cold teal.

**The mountain is gone.** Replace it with an **occult art-deco city at night**, and the climb
becomes an ascent up the **Patron's ziggurat tower** in the middle of the skyline:

- 3D scene (`client/src/app/scene/**`): parallax skyline layers (near/mid/far), a central
  stepped ziggurat tower with lit windows, a colossal glowing amber **eye/portal** at its top
  (the Patron's light), teal energy conduits, fog, searchlight cones, drifting embers/motes,
  stars, and a sky that shifts from deep night to amber dawn as `setProgress` rises.
  Camera rises along the tower and tilts up toward the eye. `celebrate()` = the eye flares and
  gold sparks burst. Same `SceneDirector` contract. Must be **clearly visible** behind the UI.
- 2D UI: **art-deco frames** (double rules, stepped corners), engraved serif display type,
  gold-foil gradients, ornamental dividers, subtle grain + vignette, radial glows, and tier
  badges shaped like occult sigils. Panels are translucent so the city reads through them.
  Everything procedural (CSS/SVG/canvas). No external fonts, images or CDNs.

## 3. Layout consequences

- `#scene-host` stays fixed behind content; the shell must not paint an opaque background over
  it. Content columns sit on translucent panels with backdrop blur.
- Home = a "lobby poster": big engraved wordmark, the city behind it, a single dominant CTA.
- Play = a focused card floating over the city; the tower grows as altitude rises.
- Results = the summit view: the Patron's eye filling the top of the frame.

## Scope map (v2)
- `client/src/app/scene/**` → scene agent
- `client/src/app/core/services/progress.service.ts` + `client/src/app/features/play/**` → mechanics agent
- `client/src/app/core/theme/_tokens.scss`, `client/src/styles.scss`, `client/src/app/core/layout/**`,
  `client/src/app/features/{home,about,history,privacy,consent}/**`, `client/public/**` (original
  decorative SVGs only), `client/src/app/app.scss` → visual agent
- `app.ts` / `app.html` / `app.spec.ts` / `docs/**` / final integration → orchestrator

## Hard rules
- No Valve assets or text. All art original/procedural. Blurbs stay original.
- No external network requests from the client (no fonts, CDN, analytics).
- Accessibility kept: aria-live feedback, focus management, `prefers-reduced-motion`,
  contrast on text over the scene (scrim behind text).
- `cmd /c npm ...` / `cmd /c npx ...` on Windows. Do not run git.
