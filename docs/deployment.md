---
title: "Deployment"
description: "Cloudflare Pages, Workers, the Render worker, and environment variables"
order: 6
---

# Deployment

## Overview

| Layer | Platform | How it deploys |
|-------|----------|----------------|
| `apps/web/` | Cloudflare Pages | Push to `master` → GitHub integration auto-builds |
| `apps/api/` | Cloudflare Workers | Push to `master` → GitHub integration auto-builds |
| `data-engine/` | Render | Web Service running the worker loop (`python -m src.server`) |
| DB migrations | Neon | Manual: `pnpm --filter @f1/api db:generate` + `pnpm --filter @f1/api db:migrate` from the repo root |

**Never run `wrangler deploy` or `pnpm --filter @f1/api run deploy` from the CLI.** Push to GitHub and let Cloudflare pick it up automatically.

---

## Environment Variables

### API: Cloudflare Workers Dashboard

| Variable | How to set | Notes |
|----------|-----------|-------|
| `DATABASE_URL` | Workers → Settings → Variables and Secrets → **Secret** | Neon connection string |
| `ENVIRONMENT` | `[vars]` in `apps/api/wrangler.toml` | `production`; `.dev.vars` overrides it locally |
| `SNAPSHOT_VERSION` | `[vars]` in `apps/api/wrangler.toml` | Bump after a manual Neon write; part of every cache key |
| `R2_PUBLIC_URL` | `[vars]` in `apps/api/wrangler.toml` | Public base for circuit images, e.g. `https://f1.bucket.gorkemkaryol.dev` |
| `SNAPSHOTS` | `[[r2_buckets]]` binding in `apps/api/wrangler.toml` | Private snapshot bucket |
| `NEON_FETCH_ENDPOINT` | `.dev.vars` / `.env.test` only | Local Neon HTTP proxy; never set in production |

`keep_vars = true` is set in `apps/api/wrangler.toml` so deploys never erase dashboard-set variables.

Set `DATABASE_URL` as a **Secret** (not plaintext) so it's encrypted at rest. The first production
request logs one structured `config` error listing any of the required values above that are missing;
it does not fail the request, so a partially configured deploy still serves what it can.

### Frontend: `apps/web/wrangler.toml` (not the Pages dashboard)

| Variable | How to set | Notes |
|----------|-----------|-------|
| `PUBLIC_API_URL` | `[vars]` in `apps/web/wrangler.toml` | The API's custom domain |
| `PUBLIC_OG_IMAGE_URL` | `[vars]` in `apps/web/wrangler.toml` | Public URL of the share-image bucket; unset = default image (see Share images) |

**This is set in the committed `wrangler.toml`, not the Cloudflare Pages dashboard.** A Pages
project's `wrangler.toml` `[vars]` block overrides whatever is set in Settings → Environment
Variables: setting `PUBLIC_API_URL` in the dashboard has no effect while this file also sets it.
(This is the opposite of `apps/api`, where secrets *are* dashboard-only: see below.)

It must match the custom domain in `apps/api/wrangler.toml`'s `routes`. The API's `workers.dev` address
is turned off (`workers_dev = false`), so there is no second URL to fall back to. Changing the domain in
`apps/api/wrangler.toml` does **not** update this value automatically; it's a separate file that silently
goes stale if you forget it (this happened for real with an earlier Worker rename, which left the old URL
here for months before anyone noticed the API calls were failing).

Pages configs don't support `keep_vars` (and don't need it for *secrets*: Pages deployments never
erase dashboard-set secrets), so `apps/web/wrangler.toml` omits it. `PUBLIC_API_URL` isn't a
secret, so it lives directly in this file instead of the dashboard either way.

### Data Engine: Render Dashboard

| Variable | How to set |
|----------|-----------|
| `DATABASE_URL` | Render → Service → Environment → Environment Variables |
| `DASHBOARD_PASSWORD` | Render → Service → Environment → Environment Variables |
| `DASHBOARD_USER` | Render → Service → Environment → Environment Variables (optional, defaults to `admin`) |
| `ALERT_WEBHOOK_URL` | Render → Service → Environment → Environment Variables (optional) |
| `R2_ENDPOINT_URL` | Render → Environment (optional): `https://<account_id>.r2.cloudflarestorage.com` |
| `R2_ACCESS_KEY_ID` | Render → Environment (optional): R2 token with *Workers R2 Storage → Edit* |
| `R2_SECRET_ACCESS_KEY` | Render → Environment (optional) |
| `R2_BUCKET` | Render → Environment (optional): the public bucket behind `R2_PUBLIC_URL` |

`DASHBOARD_PASSWORD` gates the live activity dashboard behind a login form at `/login` that sets a signed session cookie (7-day expiry, keyed on `DASHBOARD_PASSWORD`: rotating the password signs everyone out). Without it set, the dashboard returns 503 for everyone. `/healthz` is public and returns 503 once the last successful worker cycle is more than 8 hours old; the `HEAD` liveness endpoint used by UptimeRobot stays open regardless.

`ALERT_WEBHOOK_URL` (optional) receives one JSON message per failing job/race per hour; it accepts the
`content` field Discord uses and the `text` field Slack uses. A webhook outage is swallowed so it can
never fail the job itself.

The four `R2_*` variables enable `mirror_headshots`: after each race it copies the season's driver
photos into `R2_BUCKET` as `drivers/<driverId>/64.webp` and `160.webp` (immutable, one year) and sets
`drivers.headshot_key`; the API turns that key into URLs with `R2_PUBLIC_URL`, so pages stop hotlinking
formula1.com. Without the four values the job logs a skip and leaves the source URLs in place. The
bucket is the same public one that serves circuit images.

---

## CORS

The API allows requests only from `https://f1.gorkemkaryol.dev` in production. `http://localhost:4321` and `http://localhost:8787` are allowed only when `ENVIRONMENT` is explicitly `development` or `test`; `wrangler.toml` sets `production` for the deployed Worker, and `.dev.vars` overrides it to `development` for local `wrangler dev`. A preview or missing value is treated as deployed, not local.

Configured in `apps/api/src/main.ts`. Only `GET` and `OPTIONS` methods are allowed.

---

## Security

### Response headers

- **Site** (`apps/web/src/lib/securityHeaders.ts`, applied in `src/middleware.ts` to every SSR response,
  edge-cache hits and redirects included): HSTS, `nosniff`, `X-Frame-Options: DENY`, COOP/CORP
  `same-origin`, `Referrer-Policy`, `Permissions-Policy`, and an enforced `Content-Security-Policy` (script, style, font, image, connect,
  framing, `base-uri`, `object-src`, `form-action`). It ran report-only for a week first; the only violation
  was Astro's ClientRouter inserting an empty `data:` module script on client-side navigation, so
  `script-src` allows `data:`. A new third-party origin (fonts, analytics, an API host) must be added to
  `securityHeaders.ts` or the browser blocks it. Prerendered `/docs` pages and static assets are served by
  Pages directly, so the same policy is mirrored in `apps/web/public/_headers`; a unit test keeps the two
  copies in step.
- **API** (`apps/api/src/main.ts`): `X-Request-Id`, `nosniff`, `Referrer-Policy`, HSTS and
  `X-Robots-Tag: noindex` on every response, including errors and cache hits.
- **CSP image/media sources** are host-specific: headshots and circuit photos from
  `*.formula1.com` / the circuit bucket, team radio from `*.formula1.com`. A new image or audio
  host must be added to both `securityHeaders.ts` and `public/_headers`.

### Supply chain

- Dependency updates are manual by project choice: Dependabot is intentionally disabled, including
  security-update PRs. CodeQL and the audit steps still report known issues.
- CodeQL runs on PRs, master and weekly for JavaScript/TypeScript and Python.
- CI pins Actions to commit SHAs and every workflow defaults to `contents: read`; CodeQL alone gets
  `security-events: write`.
- `pnpm audit` and `pip-audit` report in CI but are non-blocking for now; the current transitive
  advisories are listed in the job output and should be driven down before the checks are made blocking.

### Cache keys

Neither cache keys on the raw URL, so padding a URL with extra params can't multiply Neon wakes or renders:
- **API:** each handler declares the query params it reads (`query: [...]` on the `common/route.ts`
  factories, `readsQuery([...], handler)` on hand-written ones). `edgeCache()` keys on those alone, in a fixed
  order (`common/query-params.ts`). Ids with leading zeros are rejected with 400.
- **Site:** a URL carrying a param no page reads (`PAGE_QUERY_PARAMS` in `apps/web/src/lib/pageQuery.ts`)
  is redirected (301) to the same URL without it, and the page cache keys on the params in a fixed order.

### Snapshot store (R2)

Behind the edge cache, `snapshotStore()` keeps one global copy of every public answer in the private R2
bucket `f1-api-snapshots` (binding `SNAPSHOTS` in `apps/api/wrangler.toml`), so Neon is read once per URL
per write window instead of once per data centre (ADR 0013). One-time setup, in R2 → `f1-api-snapshots`:
- **Public access:** leave it off (no `r2.dev` URL, no custom domain). Only the Worker reads it.
- **Settings → Object lifecycle rules → Add rule:** apply to the whole bucket, delete objects 90 days after
  upload. This removes old versions and re-reads every completed answer once a quarter.

**After a backfill, a manual job run or a manual F1DB import against Neon,** or a change to a response's
shape, bump `SNAPSHOT_VERSION` in `apps/api/wrangler.toml` (`2` → `3`, ...) and let the change deploy. It is part
of every edge-cache and R2 key, so the new deploy starts both caches empty. Scheduled writes (the worker's
race weekends, the Wednesday F1DB import) need nothing: copies only hold until the next of those windows opens.
Immediately after a version bump or purge, run `cd data-engine && CACHE_PURGE_TOKEN=... python scripts/warm_api_cache.py`
(or dispatch `warm-api-cache.yml`) so every sitemap-derived URL is re-cached in one burst instead of waking Neon
piecemeal for days; the run pauses between requests to stay under the zone's 100 requests/10 s rate limit, and
the token makes its requests bypass fresh edge copies so R2 is actually refilled. For a manual same-version
purge, purge the Cloudflare zone edge cache between `POST /api/cache/purge` and the warm-up when
`CF_API_TOKEN`/`CF_ZONE_ID` are available, matching `f1db-import.yml`; the token bypass still refills R2 without it.

R2 bills past its free allowance (1M writes, 10M reads, 10 GB a month) instead of refusing, so check
R2 → Overview after the first weeks. Answers from the store carry `x-snapshot: hit`.

### Database backups

`neon-backup.yml` runs every Monday at 04:00 UTC (or by hand) and writes a compressed custom-format
`pg_dump` to `f1-api-snapshots/backups/neon/`. It needs the existing `DATABASE_URL`,
`CLOUDFLARE_API_TOKEN` (R2 edit) and `CLOUDFLARE_ACCOUNT_ID` secrets; without them it skips cleanly.
The bucket's 90-day lifecycle rule keeps roughly the last twelve weekly dumps. The dump is verified
with `pg_restore --list` before upload and never touches Neon's write path.

Restore into a **scratch** database, never production:

```bash
pg_restore --clean --if-exists --no-owner --no-acl -d "$SCRATCH_DATABASE_URL" backup.dump
```

Run the API integration suite or a read-only sanity query against the restore before considering it valid.

### API reads from the site

Every `fetch` from the site's Pages Functions to `f1-api.gorkemkaryol.dev` is a billed Worker request (Workers
Free: 100k a day, shared by every Worker and Pages Function on the account), even when the API answers from
its edge cache. So `apps/web/src/lib/apiCache.ts` keeps each API answer in the site's own edge cache as long
as a page is kept (`apps/web/src/lib/pageHold.ts`: 30 min inside a write window, else until the next window or
00:00 UTC; inside a window the API's shorter max-age wins). The write rides `ctx.waitUntil`, so a slow Cache
API never delays the response. A Service Binding
would skip the hop entirely, but Cloudflare's docs don't say whether binding calls count toward the Free
daily limit, or whether the API's Cache API still works when it's reached through one.

### Dev-only routes

`GET /api/quality` and `GET /api/health/db` return 404 when `ENVIRONMENT = "production"`: both read Neon
uncached on every hit. `/api/health` (no DB) stays public for uptime checks.

### Pages kept at the edge

Workers Free stops a request at 10 ms of CPU, and a page rendered from scratch takes 15–100 ms, so pages only
stay under it when they come from the edge cache (`apps/web/src/lib/pageCache.ts`, 2–9 ms). A page is kept 30
minutes inside a write window, otherwise until the next window opens or 00:00 UTC, whichever is first (pages
read today's date). The key is the URL plus the build id, never a cookie: the collapsed sidebar is applied in
the browser by a head script in `BaseLayout.astro`. Unknown ids answer 404 and are kept too; a render that saw
an API outage answers 503 (or shows its fallback) and is never kept. To show a manual Neon write before the hold
ends, bump `SNAPSHOT_VERSION` on the API and redeploy the site.

### Warmup after a deploy

Every deploy changes the build id in the page-cache key (`BUILD_ID`), so a release starts with an
empty page cache and the first visitor pays a 15–100 ms render. `cache-warmup.yml` runs on every push
to master (and by hand: `gh workflow run cache-warmup`):

- it polls `/` until `<meta name="build">` matches the pushed commit (up to 10 minutes), so it never
  warms the previous build; a build that never appears is a warning, not a failed workflow;
- it then GETs the eight busiest pages plus **one** race page taken from the dashboard's first race
  link — no id enumeration, no API calls of its own, no writes;
- every request is a plain GET, so re-running it is harmless.

**Expected `cf-cache-status`:** pages are served by the Pages Worker from its own Cache API
(`apps/web/src/lib/pageCache.ts`), not the zone's HTML cache, so `DYNAMIC` on a page is normal and
does not mean the page is uncached — a warmed page answers in a few ms. Hashed `/_astro/*` assets are
ordinary static files and show `HIT` from the second request on:

```bash
curl -sI https://f1.gorkemkaryol.dev/_astro/<file>.js | grep -i cf-cache-status
```

**Tiered Cache (optional):** if the zone offers Caching → Tiered Cache, enabling it is free and
trims upper-tier requests for those static assets. It does not change the Worker's page or API cache
(the responses are `DYNAMIC` to the zone), so it will not make a warmup shorter.

Only `/docs/*` and `/offline` are served without a Worker render: the pages are prerendered at build and
listed in `_routes.json`'s `exclude`; the manifest, service worker and icons are static public files too.
Everything else is server-rendered and then held by the page cache, warmed after a deploy by
`cache-warmup.yml`. Data pages stay dynamic on purpose: their `?tab=` variants cannot
be served by a static asset, and their content changes on race weekends.

### PWA and offline

`public/sw.js` is registered only in production, versioned with the build (`/sw.js?v=<BUILD_ID>`): a
deploy installs a new worker and deletes the previous cache. It caches the prerendered `/offline` page at
install, serves navigations network-first with the last cached copy as fallback, and caches `_astro`
assets; `/api/` answers are never cached. A visited `/races/:id` also updates the `/__last-race` cache
entry that the offline page links to. The manifest and icons are in `public/`.

### Crawlers (Cloudflare WAF, one-time)

The API's `robots.txt` disallows everything and the site's lists what it allows, but Meta's `meta-webindexer`
ignores both: on 2026-11-17 it made ~11k site requests in a day, each a billed, uncached render. The zone's
custom rule "F1: block crawlers that ignore robots.txt" (Security → WAF → Custom rules, action **Block**) stops
them before any Worker runs:

```
(http.host in {"f1.gorkemkaryol.dev" "f1-api.gorkemkaryol.dev"} and (http.user_agent contains "meta-webindexer"
  or http.user_agent contains "meta-externalagent" or http.user_agent contains "DotBot" or … or ip.src eq 213.209.159.133))
or (http.host eq "f1-api.gorkemkaryol.dev" and cf.client.bot)
```

The `…` stands for the other SEO/AI crawlers in the live rule (Ahrefs, Semrush, MJ12, Petal, Bytespider, GPTBot,
ClaudeBot, CCBot, Amazonbot, Perplexity, DataForSeo, BLEX). Search engines and link-preview bots
(`facebookexternalhit`, Slack, Discord…) still reach the site; nothing legitimate is a bot on the API. The Free
plan allows five custom rules and the zone uses all but one, so extend this rule rather than adding another.

### Rate limiting (Cloudflare dashboard, one-time)

Cloudflare's Free plan includes one rate-limiting rule. It's what stops a single client from walking through
cache misses (`/api/races/1`, `/api/races/2`, ...), which canonical keys can't. Set it up under the
`gorkemkaryol.dev` zone → Security → WAF → Rate limiting rules:

| Field | Value |
|---|---|
| Match | Hostname equals `f1-api.gorkemkaryol.dev` |
| Characteristics | IP |
| Rate | 100 requests per 10 seconds |
| Action | Block for 10 seconds |

The site's own server-side fetches come from Cloudflare's network, not a visitor's IP. Check the rule's
analytics after a race weekend and raise the rate if SSR fetches are ever blocked. Bot Fight Mode is left
off: it can challenge those same Worker-to-Worker requests.

### Operator dashboard access (Cloudflare Access, recommended)

The Render service is reachable on its public `*.onrender.com` URL, and the login form is the only gate.
To put SSO in front of it without another service:

1. In Render, add a custom domain such as `ops.f1.gorkemkaryol.dev` and verify the DNS record it asks for.
2. In Cloudflare DNS, proxy that hostname to Render (orange cloud). Access only works on proxied hostnames.
3. Zero Trust → Access → Applications → Add a self-hosted application for `ops.f1.gorkemkaryol.dev`;
   add an Allow policy for the owner's email (or a one-time PIN).
4. Keep UptimeRobot pointed at the **direct Render URL**, not the Access-protected hostname: `HEAD /`
   stays public, and `/healthz` works without a session.
5. Never put the website or API behind Access: the browser and the Pages renderer must reach them.

The dashboard login still locks a client out for 5 minutes after 5 failures, caps POST bodies at 4 KB,
and sets `X-Frame-Options: DENY`, a strict CSP, nosniff, no-referrer and no-store. Passwords under
16 characters log a startup warning. Access is the second layer, not a replacement. If the custom-domain
step is not possible on the current Render plan, keep the long random `DASHBOARD_PASSWORD` and rotate it
after sharing the URL with anyone.

---

### Share images (R2 + GitHub Action, one-time)

Per-race and per-prediction share images come from `.github/workflows/og-images.yml` (ADR 0016). Until
the steps below are done, the workflow skips itself and pages keep `/og-image.jpg`.

1. **R2 → Create bucket** `f1-og-images`, then under Settings turn on public access: either the
   `r2.dev` URL or a custom domain such as `og.f1.gorkemkaryol.dev`.
2. **API token:** My Profile → API Tokens → Create, with permission *Account → Workers R2 Storage → Edit*.
3. **GitHub → Settings → Secrets and variables → Actions:**
   - secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`;
   - variable `OG_PUBLIC_URL` set to the bucket's public URL;
   - variable `OG_BUCKET`, only if the bucket isn't called `f1-og-images`.
4. Run the workflow by hand once (Actions → og-images → Run workflow), and once more with `year` set to
   last season if you want that season too.
5. Set `PUBLIC_OG_IMAGE_URL` to the same public URL in `apps/web/wrangler.toml` and push, so pages start
   pointing at the images.

## Annual season rollover

`season-bootstrap.yml` runs on 1 December and again on 5 January/February (or by hand) and:

1. inserts the season row if it is missing;
2. runs `sync_schedule` for that year.

The worker only re-syncs when its active race's name changes, so without this step the site can stay
on an empty current year until the first race weekend. If FastF1 has not published the calendar yet,
the run fails and the next scheduled attempt retries. A brand-new circuit still needs its
`circuits` row and `LOCATION_TO_CIRCUIT_KEY` entry first; the job logs a warning and skips it until
then.

## First-Time Setup

### 1. Database

```bash
pnpm install
cd apps/api
# Set DATABASE_URL in your shell or .env
pnpm run db:migrate   # applies drizzle/migrations/ to Neon (the DB is migrate-tracked: don't db:push)
```

Then seed circuits and seasons:

```bash
cd data-engine
source venv/bin/activate
python -m src.main --job sync_schedule --year 2025
python -m src.main --job sync_season   --year 2025 --round 1
```

### 2. API (Cloudflare Workers)

The repo is a pnpm workspace with one root `pnpm-lock.yaml`, so the Worker build runs its install
from the repo root even though the root directory stays `apps/api`. Node must be 26 and pnpm 12.16.1
(matching `.nvmrc` and the root `packageManager`) must be available on the build image.

1. Connect the `apps/api/` directory to a Cloudflare Worker via the GitHub integration in the
   Cloudflare dashboard:
   - Root directory: `apps/api` (build watch path `apps/api/**`)
   - Build command: `cd ../.. && HUSKY=0 pnpm install --frozen-lockfile --filter @f1/api...`
   - Deploy command: `cd ../.. && pnpm --filter @f1/api run deploy` (`run` is required: bare `pnpm deploy` is pnpm's built-in command and expects a target directory)
   - Build variable: `NODE_VERSION=26` (Workers Builds reads pnpm 12.16.1 from the root
     `packageManager`; set `PNPM_VERSION=12.16.1` too if the build image ignores it)
2. In the Worker's dashboard, add `DATABASE_URL` as a Secret.
3. Push to `master` to trigger the first deploy. `wrangler.toml`'s `routes` attaches the custom domain
   `f1-api.gorkemkaryol.dev`, which the edge cache needs: it does nothing on `*.workers.dev`.

### 3. Frontend (Cloudflare Pages)

1. Connect the `apps/web/` directory to Cloudflare Pages via the GitHub integration (set "Root
   directory" to `apps/web`).
2. Set build command: `cd ../.. && HUSKY=0 pnpm install --frozen-lockfile && pnpm --filter @f1/web build`
3. Set output directory: `dist`
4. `apps/web/wrangler.toml` already sets `SKIP_DEPENDENCY_INSTALL=1`, `NODE_VERSION=26` and
   `PNPM_VERSION=12.16.1` for the Pages build (Pages v3 does not read the root `.nvmrc` or
   `packageManager` for an app-directory project, so both build vars have to be explicit).
5. Set `PUBLIC_API_URL` in `apps/web/wrangler.toml`'s `[vars]` block (not the Pages dashboard:
   see the Environment Variables section above) to the API's custom domain, `https://f1-api.gorkemkaryol.dev`.
6. Push to `master` to trigger the first deploy.

### 4. Data Engine (Render)

1. Create a new Render service from the `data-engine/` directory.
2. Add `DATABASE_URL` and `DASHBOARD_PASSWORD` as environment variables, plus `NEON_API_KEY` and
   `NEON_PROJECT_ID` (listed in `render.yaml`) for the budget watchdog.
3. Configure as a **Web Service** (not a cron job) to utilize the free tier.
4. Set the Build Command: `pip install -r requirements.txt`
5. Set the Start Command: `python -m src.server`
   - Python is pinned to **3.12** via `data-engine/.python-version` (and `PYTHON_VERSION` in `render.yaml`). Don't let Render use its newer default: `numpy`/`pandas`/`psycopg2-binary` have no wheels there, so pip builds them from source and OOMs the 512 MB free instance.
6. **Important**: Since Render free tier web services spin down after 15 minutes of inactivity, set up an UptimeRobot HTTP monitor pointing to your Render URL (e.g. `https://f1-data-engine.onrender.com/`) to ping it every 5 minutes. This keeps the worker alive so it can check for newly published OpenF1/Jolpica session data automatically. Point a second monitor at `/healthz`: it returns 503 when the worker's last successful cycle is more than 8 hours old, so a stuck loop alerts instead of looking alive. The root URL only responds to `HEAD` for the uptime ping: navigating to it in a browser redirects to `/login`, where the `DASHBOARD_USER`/`DASHBOARD_PASSWORD` credentials unlock the live HTML dashboard of the engine's activities and logs.

   The worker is **schedule-gated** to keep Neon compute inside the free tier: it derives the current/next Grand Prix's race-weekend window purely from the FastF1 event schedule (no DB), runs `auto_runner.run_cycle` every ~20 min while inside that window, and every ~6 h otherwise. Outside a race weekend it never opens a Neon connection, so the database stays scaled to zero. Which jobs are due is decided by `src/weekend_pipeline.py` from each race's status. See `src/utils/schedule_window.py` and `auto_runner.poll_interval_for_window()`.

---

## Production Domain

Frontend: `https://f1.gorkemkaryol.dev` (custom domain on Cloudflare Pages)
API: `https://f1-api.gorkemkaryol.dev` (Workers custom domain, the only place the edge cache works).
`workers_dev = false`: the old `*.workers.dev` address is off, since every request there skipped the edge
cache and could wake Neon. `apps/web/wrangler.toml`'s `PUBLIC_API_URL` points at the custom domain.

---

## Local Development

Local dev never reads Neon: it uses a local copy (`docker-compose.dev.yml`), filled once from Neon
with one read-only dump:

```bash
cd data-engine && PROD_DATABASE_URL=postgresql://...neon.tech/... python scripts/dev_snapshot.py
```

Then point `apps/api/.dev.vars` at it (`DATABASE_URL=postgres://f1:f1@localhost:4446/f1_dev` and
`NEON_FETCH_ENDPOINT=http://localhost:4446/sql`), and `data-engine/.env` at
`postgresql://f1:f1@localhost:5435/f1_dev`. Scripts that must write production take
`DATABASE_URL=$PROD_DATABASE_URL` explicitly.

```bash
# All at once (from repo root)
pnpm install
pnpm dev

# API
cd apps/api
pnpm run dev        # starts on http://localhost:8787

# Frontend
cd apps/web
pnpm run dev        # starts on http://localhost:4321

# Data engine
cd data-engine
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # points at the local snapshot by default
```
