# Privacy Policy

**Last updated: 2026-12**

Soulspire is a free, unofficial fan quiz game. This page describes exactly what it does and
does not do with your data. The short version: **Soulspire stores almost nothing, and nothing
that can identify you.**

## What we do NOT do

- **No accounts.** There is no sign-up, no login, no password.
- **No cookies.** The site sets no cookies of any kind.
- **No analytics.** No Google Analytics, no trackers, no telemetry, no ad networks.
- **No third-party network requests from the client.** The browser client loads everything from
  its own origin (no external fonts, CDNs, images or scripts). Its only network traffic is to
  the Soulspire game API itself (same origin, or the API origin configured at deploy time —
  see `connect-src` in [SECURITY.md](SECURITY.md)).
- **No IP addresses or personal data persisted.** The server never stores IPs or any
  personally identifiable information (PII).

## Data stored on your device (localStorage)

Soulspire keeps your game state in your own browser's `localStorage`. This data never leaves
your device except in aggregated, anonymous form (see "What the server stores"). The keys used:

| Key | Purpose | Example content |
|-----|---------|-----------------|
| `soulspire.consent.v1` | Records your answer to the storage-consent prompt, so we don't ask again. | `{ "accepted": true, "version": 1 }` |
| `soulspire.progress.v1` | Your current day's climb: accepted answers per question, meters climbed, tier reached. | `{ "date": "2026-12-17", "answers": [0, 3], "meters": 300 }` |
| `soulspire.history.v1` | Past completed days: per-day score, streak length, summit count. | `{ "days": { "2026-12-16": 1450 }, "streak": 3, "summitCount": 1 }` |
| `soulspire.lang.v1` | Your UI language preference (`en` or `it`). | `"it"` |

### How to clear this data

- **From the game:** open your browser devtools → Application/Storage → Local Storage →
  delete the four `soulspire.*` keys, then reload.
- **Nuke option:** clear site data for the site in your browser settings
  ("Clear browsing data → Cookies and other site data" scoped to the site), or browse in
  private/incognito mode so nothing persists in the first place.

Refusing the storage consent prompt (or clearing keys) does not break the game: you simply
start from zero each visit and your language resets to English.

## What the server stores

The API is anonymous by design:

- **Guess counts only.** When a day's answers are submitted, the server appends anonymous
  aggregate counters to a SQLite database (`data/souls.db`, table `guess_counts`):
  the **UTC date**, the **entity id** of accepted answers and a **counter**
  (`date, entity_id, count`). Example row: `2026-12-17, hero-abrams, 214`.
- These counters are used to compute real-world answer rarity for future scoring. They contain
  no identifiers and cannot be linked back to any individual player or visit.
- **No IPs persisted.** No request logs, sessions or fingerprints are written to the database.
- **Standard server/platform logs are minimized.** The application does not log request bodies
  or IPs; whatever ephemeral logging your hosting provider does by default (e.g. Render) is
  outside our control and governed by that provider.

## Legal basis (GDPR)

- **Storage access on your device (localStorage):** under GDPR/e-Privacy rules this is
  *storage or access on user terminals*. It happens **only after you consent** via the
  in-game consent banner (legal basis: **consent**, Art. 6(1)(a) GDPR — withdrawable any time
  by clearing the keys above or declining the prompt).
- **Aggregate guess counts:** processing of fully anonymous, non-identifying statistical data
  on the basis of **legitimate interest** (Art. 6(1)(f) GDPR) in operating and improving the
  game. As no individuals can be identified from this data, GDPR rights (access, erasure,
  portability) do not attach to the counters — and there is no per-user data to request.
- **Controller / contact:** the Soulspire project owner.
  **TODO-OWNER** — privacy/contact email to be published here before going live
  (e.g. `privacy@your-domain.example`).

## Changes

If the game ever starts collecting more than described here, this document will be updated
before that change ships, and the consent banner will be re-shown where required.
