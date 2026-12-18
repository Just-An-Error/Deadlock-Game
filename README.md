# Soulspire 🏔️

**A daily quiz where the *rarest* answer climbs highest.** An unofficial fan-game inspired by Valve's *Deadlock* — built with **Angular 22** on the front, **.NET 10 minimal API** on the back.

> Unofficial fan project. Not affiliated with or endorsed by Valve. Deadlock is a trademark of Valve Corporation. No Valve assets are used — every visual is original artwork, inline SVG and CSS, with system fonts and zero external requests.

![status](https://img.shields.io/badge/status-in%20development-orange) ![ci](https://img.shields.io/badge/CI-GitHub_Actions-blue) ![license](https://img.shields.io/badge/license-MIT-green)

## The game

Every day (UTC) everyone gets the **same 7 questions**. Each one is a **30-second window**: type any answer that fits, as many times as you like. Wrong guesses cost nothing but time — the field clears and the clock keeps running. Lock a correct answer and it scores; when the clock hits zero the question closes, with or without an answer.

| Tier | Urchin | Sinner | Trooper | Guardian | Walker | MidBoss | Patron |
|---|---|---|---|---|---|---|---|
| Meters | 100 | 200 | 350 | 500 | 700 | 900 | 1200 |

- **Summit = 2800 m** — max possible 8400 m.
- **Balanced per question** — every question's pool has exactly one jackpot answer (tier 7, 1200 m) and exactly one safe answer (tier 1, 100 m); the rest are spread across the middle tiers. The dataset tier only sets the obscurity order, and the single jackpot rotates day by day.
- **You watch yourself climb** — the play page shows an Art Deco skyscraper with a climber marker on a vertical rail; each locked answer lifts the marker, lights the floors below it and tweens the altitude counter.
- Typos get a "did you mean…" suggestion (Levenshtein fuzzy matching, server-side).
- Streaks, history, and a Wordle-style shareable result (mountain emojis included).
- Bilingual UI (EN/IT), toggle in the header.

## Why this project is interesting (the interview pitch)

1. **Anti-cheat by design** — answers are never sent to the client before you lock in. Validation lives in the API; you can't "peek" via DevTools.
2. **Deterministic daily content** — the daily puzzle is generated from a seed derived from the UTC date (`SHA-256 → PRNG`). Same day = same questions, forever, no storage needed.
3. **Original art direction** — a dark supernatural 1930s–1950s New York Art Deco world: a colossal ziggurat skyscraper with a watchful eye rises over an atmospheric night skyline, built as two original hand-generated SVG assets (`client/public/assets/city-night.svg` and `skyscraper.svg`, reproducible via `node tools/generate-hero-art.mjs`). Interface surfaces, icons and ornaments are CSS/inline SVG; fonts are system-only and nothing is fetched from third parties. A fuller Three.js city scene remains in `client/src/app/scene/` but is not mounted in the current shell.
4. **Privacy-first** — no accounts, no cookies, no analytics, zero third-party requests. localStorage behind an explicit consent banner; the server stores only anonymous aggregate counters.
5. **Engineering hygiene** — xUnit tests for the matcher/generator, rate limiting, CSP and security headers, CI, Docker deploy.

## Architecture

```
client/                       Angular 22 (standalone, signals, SCSS)
  src/app/core/               services: api, storage (consent-gated), progress, history, i18n
  src/app/features/           pages: home, climb (quiz), history, about, privacy, consent
  src/app/scene/              optional Three.js city scene (kept, currently not mounted)
server/                       .NET 10 minimal API
  DailyPuzzleGenerator        seeded, deterministic daily question selection
  FuzzyMatcher                normalization + alias map + Levenshtein suggestions
  /api/daily                  today's 7 questions (no answers exposed)
  /api/guess                  validate + score + did-you-mean
  /api/daily/{date}/answers   full answer review (open by design, documented)
  /api/stats/complete         anonymous aggregate → SQLite (future real-rarity scoring)
server.Tests/                 xUnit: generator determinism, matcher, API integration
docs/                         privacy, disclaimer, security, deploy guides
```

## Run it locally

Prereqs: Node 22+, .NET 10 SDK.

```bash
# terminal 1 — API on :5000
dotnet run --project server

# terminal 2 — client on :4200 (proxies /api → :5000)
cd client
npm install
npm start
```

Open http://localhost:4200.

Run tests:

```bash
dotnet test                      # backend
cd client && npm test            # frontend (Vitest, jsdom)
```

## Deploy

Two supported paths (full guide in `docs/DEPLOY.md`):

- **Single container** — multi-stage `Dockerfile` builds the Angular app into the API's `wwwroot`; one service, SQLite on a mounted disk.
- **Split hosting** — static client on Netlify (`netlify.toml`, security headers via `_headers`), API on Render (`render.yaml`, free plan, EU region).

## Roadmap

- [ ] Real rarity from aggregated anonymous guesses (the SQLite counters are already collected)
- [ ] Avalanche mode (name as many answers as you can against the clock)
- [ ] Summit Showdown (race a friend on the same questions)

## Legal

See `docs/DISCLAIMER.md` (fan-project status), `docs/PRIVACY.md` (data handling), `docs/SECURITY.md` (responsible disclosure). MIT licensed — see `LICENSE`.
