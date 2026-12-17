# Security Policy

**Last updated: 2026-12**

## Supported versions

Soulspire is a small hobby project with a rolling deployment model. Only the **latest
deployed version** of the game (the current `main` branch as deployed to the live URL) is
supported with security fixes. Older deployments or archived builds receive no updates.

| Version / deployment        | Supported |
|-----------------------------|-----------|
| Current live site (main)    | ✅        |
| Anything older              | ❌        |

## How to report a vulnerability

**Please do not open a public GitHub issue for security problems.**

Email: **TODO-OWNER** — security contact email to be published here before going live
(e.g. `security@your-domain.example`).

Please include:

- A description of the issue and its impact.
- Steps to reproduce (URL, request/response, proof-of-concept).
- Any suggested fix (optional).

**Disclosure timeline:** we follow a **90-day coordinated disclosure policy**. We will
acknowledge reports as soon as possible, work on a fix, and publicly disclose the issue
no sooner than 90 days after the initial report (earlier if you agree, or if the issue is
already being actively exploited). Please give us a reasonable window before publishing.

## Scope

### In scope

- The web client (static Angular app served from the site's origin).
- The public API: `GET /api/daily`, `POST /api/guess`, `GET /api/daily/{date}/answers`,
  `POST /api/stats/complete`.

### Out of scope

- Valve's games, services and websites (report those to Valve's own security program).
- The hosting platform itself (Render, Netlify, Docker Hub, GitHub) — use their respective
  bug-bounty/reporting channels.
- Volumetric denial-of-service, or anything requiring physical access.

### What the attack surface looks like

Soulspire is deliberately tiny:

- **No accounts, no sessions, no user data.** There are no credentials to steal and no PII to
  leak. The main risks are therefore **API abuse**, not data breaches:
  - **Rate limiting is present** on the guess/stats endpoints (the client already handles
    `429` with a "slow down" message). Abuse of game endpoints (spamming guesses to skew
    aggregate rarity counters, or forging completion stats) is a known, accepted trade-off of
    the anonymous design — see `docs/api-contract.md`. Reports about *spoofable* aggregate
    stats are welcome but may be triaged as accepted-risk.
  - **`GET /api/daily/{date}/answers` is open by design** (a documented trade-off so players
    can review the full answer pool after playing).
- **Client storage** contains only the player's own game state (see `docs/PRIVACY.md`);
  there is nothing sensitive in `localStorage` to target beyond trolling the player.
- **Headers:** the site ships a strict Content-Security-Policy, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy` and (over TLS) HSTS — rationale in
  `docs/DEPLOY.md`, "CSP and header rationale".

## Hardening commitments

- Client build ships **zero third-party JavaScript**; dependencies exist at build time only.
- No secrets are ever embedded in the client; the API requires no auth keys.
- The SQLite file lives on a persistent disk mounted at `/app/data` (single-container deploys)
  and is not exposed via any HTTP route.
