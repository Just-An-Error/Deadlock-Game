# SOULSPIRE — Project Contract (single source of truth)

A daily quiz "climb" game themed on Valve's **Deadlock**, in the spirit of rarity-based
daily games (Targon Climb): the *rarer* your accepted answer, the *higher* you climb.
7 questions per day, same for everyone, 30 seconds each, free-text answers.

**Status line for all pages:** "Unofficial fan project. Not affiliated with or endorsed by Valve.
Deadlock is a trademark of Valve Corporation. No Valve assets are used."

## Language policy ("misto")
- UI strings: **English**.
- Dataset blurbs: English + Italian (`blurb`, `blurbIt`).
- README/docs: English.

## Tiers & altitude (FIXED — do not change without updating all consumers)

| Tier | Name      | Meters |
|------|-----------|--------|
| 1    | Urchin    | 100    |
| 2    | Sinner    | 200    |
| 3    | Trooper   | 350    |
| 4    | Guardian  | 500    |
| 5    | Walker    | 700    |
| 6    | MidBoss   | 900    |
| 7    | Patron    | 1200   |

- **Summit = 2800 m.** Max possible = 8400 m (7 × 1200).
- Tiers are baked into the dataset (obscurity), same for everyone all day.
- Streak = consecutive UTC days with a completed climb (any score). Also track `summitCount`.

## Daily puzzle generation (server, deterministic)
- Seed = SHA-256 of `"{date}|Soulspire"`, UTC date `yyyy-MM-dd`.
- Pick **7 distinct question templates** (seeded), each template filters the dataset
  into an answer pool; pool must have ≥ 10 entities and ≥ 2 entities of tier ≥ 5,
  else the template is skipped for that day.
- Never expose pool contents in `/api/daily`.

## Question templates (vocabulary-bound)
Templates are selected from this fixed list (id, promptEn, filter):

1. `hero-any` — "Name any Deadlock hero." — category=hero
2. `hero-gun` — "Name a Deadlock hero who fights mainly with a gun." — category=hero, tag=gun
3. `hero-melee` — "Name a Deadlock hero who fights mainly in melee." — category=hero, tag=melee
4. `hero-mobile` — "Name a Deadlock hero known for mobility." — category=hero, tag=mobile
5. `hero-tank` — "Name a Deadlock hero built to soak damage." — category=hero, tag=tank
6. `hero-support` — "Name a Deadlock hero who supports the team." — category=hero, tag=support
7. `hero-cc` — "Name a Deadlock hero known for crowd control." — category=hero, tag=cc
8. `item-any` — "Name any Deadlock item." — category=item
9. `item-weapon` — "Name a Deadlock weapon item." — category=item, tag=weapon
10. `item-armor` — "Name a Deadlock vitality/armor item." — category=item, tag=armor
11. `item-spirit` — "Name a Deadlock spirit item." — category=item, tag=spirit
12. `location` — "Name a place on the Deadlock map or in its world." — category=location
13. `figure` — "Name a figure from Deadlock lore." — category=figure
14. `creature` — "Name a neutral creature or boss in Deadlock." — category=creature OR boss

Each template has an `promptIt` Italian translation (server returns both).

## Tag vocabulary (closed list — dataset must only use these)
`gun, melee, mobile, tank, support, cc, weapon, armor, spirit, active, boss, occult, goo, flight, heal, summon, invisible, newyork, lore`

## Scope map (who owns what — DO NOT cross these boundaries)
- `server/` — backend agent. `server/Data/entity-data.json` — data agent ONLY.
- `server.Tests/` — backend agent.
- `client/src/app/core/**`, `client/src/app/features/**` (except `features/consent/`), `client/src/app/app.routes.ts`, `client/src/app/app.config.ts`, `client/src/app/app.component.*`, `client/src/environments/**`, `client/proxy.conf.json`, `client/package.json` scripts — frontend agent.
- `client/src/app/scene/**` — 3D agent ONLY.
- `client/index.html`, `client/public/**`, `.github/**`, `Dockerfile`, `render.yaml`, `client/netlify.toml`, `client/_headers`, `docs/{DEPLOY,PRIVACY,DISCLAIMER,SECURITY}.md` — compliance/deploy agent ONLY.
- Final integration (scene slot, consent banner mount, README polish, commits) — orchestrator only.

## Hard rules for every agent
1. **No copyrighted material**: no Valve art, no copied text, no game rips. All visuals are
   original/procedural. Blurbs are short original sentences (≤ 20 words).
2. Do not run `git` commands. The orchestrator commits.
3. Windows quirk: `npm`/`npx` are blocked by PowerShell execution policy — always run
   `cmd /c npm ...` / `cmd /c npx ...`. `dotnet` works directly.
4. Node v24, Angular v22 (scaffolded), .NET 10.
5. Keep scope tight. No extra features. Verify your build/tests before reporting done.
