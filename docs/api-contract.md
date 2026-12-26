# Soulspire API contract v1 (binding for backend & frontend)

Base URL: dev `http://localhost:5000` (Kestrel default profile), client proxies `/api`.
All JSON. Dates are UTC `yyyy-MM-dd`.

## GET /api/daily?date={yyyy-MM-dd}  (date optional → today UTC)
```json
{
  "date": "2026-12-17",
  "dayNumber": 1,
  "summitMeters": 12000,
  "tiers": [
    { "tier": 1, "name": "Urchin", "meters": 100 },
    { "tier": 2, "name": "Sinner", "meters": 250 },
    { "tier": 3, "name": "Trooper", "meters": 500 },
    { "tier": 4, "name": "Guardian", "meters": 850 },
    { "tier": 5, "name": "Walker", "meters": 1300 },
    { "tier": 6, "name": "MidBoss", "meters": 2100 },
    { "tier": 7, "name": "Patron", "meters": 3000 }
  ],
  "questions": [
    { "index": 0, "prompt": "Name any Deadlock hero.", "promptIt": "Nomina un qualsiasi eroe di Deadlock.", "templateId": "hero-any", "answerCount": 38 }
  ]
}
```
`answerCount` is the pool size (safe to expose; never pool contents). Exactly 7 questions.

## POST /api/guess
Request:
```json
{ "date": "2026-12-17", "index": 0, "guess": "abrams" }
```
Response 200 (always 200 for validation outcomes; 400 only for malformed):
```json
{ "correct": true,  "entity": { "id": "hero-abrams", "name": "Abrams", "tier": 1 }, "meters": 100 }
{ "correct": false }
{ "correct": false, "suggestion": { "name": "Abrams" } }
```
- Matching: normalize (trim, lowercase, collapse whitespace, strip punctuation/diacritics,
  leading articles), exact/alias match → correct; else Levenshtein ≤ 1 (len ≤ 6) / ≤ 2 (len > 6)
  → `suggestion` (did-you-mean); else plain wrong.
- 429 when rate-limited (client shows "slow down").

## GET /api/daily/{date}/answers
Open by design (documented trade-off; real product would gate it).
```json
{ "date": "2026-12-17",
  "questions": [
    { "index": 0, "prompt": "...", "promptIt": "...",
      "answers": [ { "id": "hero-abrams", "name": "Abrams", "tier": 1, "meters": 100, "blurb": "...", "blurbIt": "..." } ] }
  ] }
```
Sorted by tier ascending, then name. The `tier` and `meters` here are the **effective daily
tiers** (one tier 7 / 3000 m and one tier 1 / 100 m per question, the rest spread across 2–6),
the same ones `/api/guess` scores with — not the raw dataset tier.

## POST /api/stats/complete  → 204 No Content
Anonymous aggregate only, no PII:
```json
{ "date": "2026-12-17", "altitude": 2650,
  "entries": [ { "index": 0, "entityId": "hero-abrams", "tier": 1 } ] }
```
Server appends into SQLite (`data/souls.db`, table `guess_counts(date, entity_id, count)`)
for future real-rarity scoring. No IP/body PII persisted; logging minimized.

## Errors
Problem+JSON-ish: `{ "error": "message" }` with proper status codes (404 unknown date with data,
400 malformed). CORS: allowlist from config (`AllowedOrigins`), credentials not used.

## Dataset schema (`server/Data/entity-data.json`) — owned by the data agent
```json
{
  "version": "2026.12.1",
  "entities": [
    {
      "id": "hero-abrams",
      "name": "Abrams",
      "category": "hero",
      "tags": ["tank", "melee", "cc"],
      "aliases": ["abrams"],
      "tier": 1,
      "blurb": "Frontline brawler who drags enemies in and shrugs off damage.",
      "blurbIt": "Brawler da frontline che trascina i nemici e ignora i danni."
    }
  ]
}
```
- `category` ∈ `hero | item | location | figure | creature | boss`
- `tags` ⊂ closed vocabulary in PROJECT.md (2–4 for heroes; items: one of weapon/armor/spirit + `active` if active)
- `tier` ∈ 1..7 (obscurity: 1 = everyone knows, 7 = Patron-level obscure)
- `aliases`: lowercase keys the matcher accepts (include common shorthand). `name` itself is always accepted.
- Distribution guidance per category: spread tiers; every template pool (see PROJECT.md) must
  contain ≥ 2 entities with tier ≥ 5. Heroes: ~30% tier 1–2, ~40% tier 3–4, ~30% tier 5–7.
- Coverage target: all playable heroes as of Dec 2026 (~38), ≥ 40 notable items,
  ≥ 8 locations, ≥ 8 lore figures, ≥ 6 creatures/bosses. Total ≥ 110 entities.
