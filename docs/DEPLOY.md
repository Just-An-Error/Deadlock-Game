# Deployment Guide

Two supported ways to run Soulspire in production:

- **Option A — Docker single container.** The Angular client is built and served by the .NET
  API itself from `wwwroot` (same origin, simplest ops).
- **Option B — Split hosting.** Static client on **Netlify** (config included), API on
  **Render** (config included). Requires setting the API URL in the client environment and
  rebuilding.

---

## Option A — Docker single container

The `Dockerfile` at the repo root is multi-stage:

1. `node:22-alpine` — `npm ci` in `client/` and `ng build --configuration production`
   (output: `client/dist/soulspire/browser`).
2. .NET 10 SDK image — `dotnet publish` the server project.
3. `aspnet:10.0` runtime — published server + client dist copied into `./wwwroot`.

### Steps

```bash
# 1. Build the image from the repo root
docker build -t soulspire .

# 2. Run it. SQLite lives in /app/data — mount a volume there.
docker run --rm -p 8080:8080 \
  -e ASPNETCORE_URLS=http://+:8080 \
  -v soulspire-data:/app/data \
  soulspire
```

Notes:

- **`ASPNETCORE_URLS`** is set inside the Dockerfile to `http://+:8080` and the image declares
  `EXPOSE 8080`; pass the env var explicitly (as above) if you override ports or want to be
  explicit on any runtime.
- Behind a TLS-terminating reverse proxy, forward the `X-Forwarded-Proto` header so HSTS and
  `https` links behave (the aspnet runtime image already ships ForwardedHeaders middleware
  plumbing; configure it if you terminate TLS elsewhere).
- **AllowedOrigins** is not needed for same-origin usage (the client calls `/api` on its own
  origin), but set it if you keep the API reachable from other origins you control:

```bash
docker run --rm -p 8080:8080 \
  -e AllowedOrigins__0=https://your-other-site.example \
  -v soulspire-data:/app/data \
  soulspire
```

### Disk for SQLite

The server writes its database to `data/souls.db` **relative to the app working directory**,
i.e. `/app/data/souls.db` in the container. Container filesystems are ephemeral: **mount a
volume (or a host bind mount) at `/app/data`** or your aggregate guess counts reset on every
redeploy:

```bash
# bind-mount variant
docker run --rm -p 8080:8080 -v /srv/soulspire/data:/app/data soulspire
```

### Deploying the container

Any host that runs Docker works (a VPS with Compose/systemd, Fly.io, Railway, etc.).
On **Render** you can use Option B's `render.yaml` *or* a Docker web service pointed at the
repo root — see the `render.yaml` section below (it does both: the `docker` runtime builds
this same Dockerfile and mounts the disk).

---

## Option B — Split hosting (Netlify static client + Render API)

### B1. Set the production API URL, then rebuild

The client reads its API base from
`client/src/environments/environment.production.ts`:

```ts
export const environment = {
  production: true,
  apiBaseUrl: '', // ← set this to your API origin, e.g. 'https://soulspire-api.onrender.com'
  ...
};
```

1. Deploy the API first (B2) so you know its final URL.
2. Edit `apiBaseUrl` in `client/src/environments/environment.production.ts` to the API origin
   (e.g. `'https://soulspire-api.onrender.com'`, **no trailing slash**). For a same-origin
   deploy (Option A) leave it `''`.
3. Rebuild the client (`npm run build -- --configuration production` in `client/`).
   Netlify does this for you on every deploy — the `apiBaseUrl` must be committed **before**
   the Netlify build runs.

> This file is owned by the frontend agent's scope; coordinate the edit with the orchestrator.

### B2. API on Render (render.yaml)

A ready-made `render.yaml` lives at the repo root:

- Web service built from the repo-root **Dockerfile** (runtime `docker`), plan `free`,
  region `eu`.
- Persistent **disk mounted at `/app/data`** for SQLite.
- Health check path `GET /api/daily`.
- `AllowedOrigins` env var is declared — set it to your Netlify site URL
  (e.g. `https://soulspire.netlify.app`) so CORS allows the static client. Find the key in
  the Render dashboard after the first deploy, or add it to the blueprint.

Deploy: push this repo to GitHub → Render dashboard → **New → Blueprint** → select the repo.
Render reads `render.yaml` and creates the service. The free plan's disk mounts and
health checks apply per Render's current blueprint rules; verify the created service in the
dashboard.

> **Free-plan caveat:** Render free instances sleep after inactivity; the first request after
> a sleep can take ~30 s. The health check path helps keep wake-ups predictable. A paid plan
> removes this.

### B3. Client on Netlify

`client/netlify.toml` is included (committed at `client/`, not the repo root):

```toml
[build]
  command = "npm run build -- --configuration production"
  publish = "dist/soulspire/browser"
```

- In Netlify: **New site → Import from Git** → set **Base directory** to `client/`
  (Netlify then picks up `client/netlify.toml` and runs `npm ci` automatically).
- The config already contains the SPA redirect (`/* → /index.html 200`), so deep links and
  refreshes work.
- **`/api/*` is NOT proxied.** Netlify redirects/proxies cannot point at an arbitrary origin
  without a paid feature or a serverless shim; the client therefore calls the API origin
  directly via `apiBaseUrl` (set in B1). The `netlify.toml` contains a commented placeholder
  explaining where a `/api/*` proxy would go if you ever self-host the API on the same
  Netlify site.
- `client/_headers` ships the security headers (CSP etc.). Netlify only applies `_headers`
  when the file sits **in the publish directory** (`dist/soulspire/browser`), and Angular does
  not copy it there by default. Two working options (**TODO-OWNER**: pick one):
  1. Add `_headers` (and `netlify.toml`-independent assets) to the `assets` array in
     `client/angular.json` so the build copies it into the publish output, **or**
  2. Mirror the header rules into `netlify.toml` as `[[headers]]` blocks (note: a `netlify.toml`
     `[[headers]]` section **overrides** the `_headers` file, so use one mechanism, not both).
  Do not skip this step: without it the site ships without CSP/HSTS.

---

## CSP and header rationale

`client/_headers` (and any equivalent config) sends these on **all paths**:

| Header | Value | Why |
|--------|-------|-----|
| `Content-Security-Policy` | `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https:; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` | `default-src 'self'` + explicit `script-src 'self'` blocks any injected/third-party script (XSS containment — the app ships no inline or third-party scripts). Angular needs `'unsafe-inline'` for `style-src` because it injects component styles at runtime. `img-src data:` covers procedural/canvas-generated images. `connect-src 'self' https:` allows the API call on the same origin *or* the split-host API origin over TLS, while still blocking non-HTTP schemes. `frame-ancestors 'none'` forbids clickjacking framing; `base-uri`/`form-action` are locked to `'self'`. No `object-src` restriction is omitted — it falls back to `default-src 'self'`. |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME-sniffing of user-controlled content. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Leaks only the origin, never full URLs with paths/query. |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | The game needs none of these; explicitly opt out. |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Only meaningful once served over TLS (Netlify/Render do this automatically). Browsers ignore it over plain HTTP, so it is safe to always send. |

CSP deliberately has **no `'unsafe-eval'`, no `'unsafe-inline'` for scripts, no external
hosts**: the client makes zero third-party requests, so the policy costs nothing functionally.

---

## Going-live checklist

Before announcing the game, the project owner (**TODO-OWNER** = you) must:

- [ ] **Set real contact emails** — search the repo for `TODO-OWNER`; placeholders exist in
      `docs/DISCLAIMER.md`, `docs/PRIVACY.md` and `docs/SECURITY.md`.
- [ ] **Verify the disclaimer** is rendered/linked from the client footer/status line
      ("Unofficial fan project. Not affiliated with or endorsed by Valve...").
- [ ] **Set the production API base** in
      `client/src/environments/environment.production.ts` (split-host only) and rebuild.
- [ ] **Set `AllowedOrigins`** (split-host only) to the client origin on the API service.
- [ ] **Test 429 behavior:** hammer `POST /api/guess` faster than the rate limit (e.g. a
      browser devtools loop or `curl` loop) and confirm the API returns `429` and the client
      shows the "slow down" state instead of breaking.
- [ ] **SQLite persistence:** redeploy the container/service and confirm
      `/api/daily/<yesterday>/answers` and aggregate counts survive (i.e. the volume is
      actually mounted at `/app/data`).
- [ ] **Health check:** `GET /api/daily` returns 200 on the deployed API.
- [ ] **Lighthouse pass:** run Chrome Lighthouse on the live URL — target green for
      Performance / Accessibility / Best Practices / SEO. Zero third-party requests makes this
      achievable.
- [ ] **Security headers:** verify with `curl -I https://<site>/` or securityheaders.com —
      CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS all present (on Netlify,
      confirm the `_headers` file actually reached the publish output — see Option B3).
- [ ] **robots.txt** reachable at `<site>/robots.txt`, `favicon.ico` loads (no 404s in the
      console).
- [ ] **Consent banner** appears on first visit; declining it leaves the game playable.
