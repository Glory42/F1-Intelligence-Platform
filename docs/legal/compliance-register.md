# Compliance register — F1 Intelligence Platform

Last reviewed: 2026-12-22
Maintained by: Görkem Karyol (`me@gorkemkaryol.dev`)
Baseline: free, non-commercial, anonymous read-only site (no accounts, no tracking)

This register is the engineering source of truth for how F1 Intelligence Platform handles personal
data. The published page is `apps/web/src/pages/privacy.astro`; when the code changes, update this
register, the affected page copy, and `processors.json` / `storage-inventory.json` in the same
change. See [`README.md`](README.md) for the system overview.

## Data controller

- **Controller:** Görkem Karyol, individual developer operating F1 Intelligence Platform.
- **Location / jurisdiction:** individual operator; confirm in [`open-questions.md`](open-questions.md).
- **Contact for privacy questions:** `me@gorkemkaryol.dev` (also the public GitHub issue tracker).
- **Public services:** `https://f1.gorkemkaryol.dev` (site), `https://f1-api.gorkemkaryol.dev` (API).
- **Nature of service:** free, non-commercial Formula 1 statistics, history and race-prediction
  site; no ads, no selling data, no analytics/tracking, no automated decision-making about visitors.
- **Visitor data baseline:** no accounts, no login, no forms, no comments, no uploads, no
  newsletters, no user-generated content, no write endpoints. The API is public and read-only by
  design (`SECURITY.md`).

## Data inventory

Personal data categories processed by F1 Intelligence Platform, derived from the Drizzle schema
(`apps/api/src/db/schema/`), frontend storage and the data-engine worker.

| Category | Data in the system | Source in code | Notes |
| --- | --- | --- | --- |
| Public racing data | Seasons, teams, drivers, circuits, races, results, qualifying, lap times, telemetry, stints, race events, predictions, odds, history profiles | `apps/api/src/db/schema/` | Public Formula 1 sports data from OpenF1/Jolpica/F1DB/FastF1; no visitor records |
| Browser preference cookies | `theme` (dark/light), `sidebar` (collapsed/expanded) | `apps/web/src/lib/theme.ts`, `apps/web/src/lib/sidebarState.ts` | Set by browser JS only when the visitor toggles a preference; first-party, `SameSite=Lax`, 1 year |
| Browser local storage | `f1-recent-searches` (recent search queries) | `apps/web/src/features/search/useGlobalSearch.ts` | Stays in the visitor's browser; not stored server-side |
| Conditional edge cookies | `__cf_bm` (when Cloudflare issues a security challenge) | Cloudflare edge (configured outside this repository) | Controlled by Cloudflare; normal responses may set none |
| Operator dashboard session | `de_session` signed session cookie (7 days) | `data-engine/src/server.py` | Operator-only login on the Render worker; never issued to public visitors |
| Technical / security logs | IP address, user agent, requested URL, timestamps and error metadata in provider logs | Cloudflare, Render, Neon (provider-side) | Standard infrastructure plumbing; not queried or combined by app code |
| Public share assets | Generated race/prediction share images, driver headshots | `.github/workflows/og-images.yml`, `data-engine/src/mirror_headshots.py`, R2 buckets | Public racing imagery; no visitor data |
| Communications | Public GitHub issues / security advisories | GitHub | Only what the reporter chooses to publish; do not paste secrets or personal data |

Not collected today: account identities, emails, passwords, sessions, profiles, user content,
uploads, push subscriptions, analytics identifiers, advertising IDs, precise location, payment data
or contact forms. Standard provider logs may contain IP addresses; see the retention table.

## Legal bases

| Processing purpose | Basis (plain-language, not legal advice) |
| --- | --- |
| Serving the public site and API | No visitor account or contract; serving public content |
| Remembering theme/sidebar preferences and recent searches | Stored in the visitor's browser; strictly a UI preference, no cross-site tracking |
| Keeping the service available and secure (rate limits, WAF, logs, operator dashboard auth) | Legitimate interest in running and securing a public read-only service |
| Answering public issues or security reports | Voluntary public contribution through GitHub |

No special-category data is intentionally processed. No marketing, profiling or automated
decision-making about visitors is performed. If the site ever adds accounts, analytics, advertising,
newsletters, comments or other user content, this register must be rewritten before merge.

## Processors and recipients

Machine-readable manifest: [`processors.json`](processors.json). Every processor is named here and
on the published privacy page. The legal guard verifies that every env key in
`apps/api/.env.example` and `data-engine/.env.example` is classified as a processor key or internal
key, with no stale keys.

| Processor | Role | Data | Location |
| --- | --- | --- | --- |
| Cloudflare | Web/API hosting, edge cache and security, R2 snapshot/share-image/headshot storage | HTTP metadata, edge logs, public racing data snapshots, public images | Global edge network; R2 bucket location per bucket settings |
| Neon | Managed PostgreSQL database | Public Formula 1 racing data; no visitor records | Project region configured in Neon |
| Render | ETL worker hosting and operator dashboard | Worker/dashboard logs (may include IP/request metadata), operator session cookie | Service region configured in Render |
| GitHub | Source hosting, Actions (F1DB import, OG images, cache warmup, backups), issue tracker | Repository content, workflow logs, public issue content | Configured runner regions |
| OpenF1 | Live session data source (read by the worker) | API requests for finished session data; no visitor data | Third-party API |
| Jolpica | Official classification data source (read by the worker) | API requests for classifications; no visitor data | Third-party API |
| F1DB | Historical racing dataset (imported by workflow) | Public historical data download; no visitor data | GitHub / third-party dataset |
| FastF1 | Event calendar and local 2018–2022 backfill source | Schedule reads; local cache files; no visitor data | Third-party library/data source |
| Open-Meteo | Weather forecast for circuit race weekends | Server-side forecast request for circuit coordinates; visitor IP addresses are not sent | Third-party API |

No data is sold or shared with ad networks. Future changes such as email delivery, analytics, error
tracking, login/accounts or a new storage provider must add a processor entry, register row,
published-page mention and env-key mapping before merge.

## International transfers

Cloudflare, Neon, Render, GitHub and the upstream data sources operate infrastructure outside the
operator's country (typically the United States / global edge). The site is anonymous and stores no
visitor records; any future personal-data feature must record provider regions, DPAs/SCCs and the
applicable transfer basis here and in [`open-questions.md`](open-questions.md).

## Retention

| Data | Current behaviour / retention | Gap or follow-up |
| --- | --- | --- |
| Racing data in Neon | Kept indefinitely as historical statistics; updated by idempotent ETL | None for privacy; data corrections via data issues |
| R2 API snapshots | Bucket lifecycle deletes objects 90 days after upload (`docs/deployment.md`) | Confirm lifecycle rule stays configured |
| R2 share images / headshots | Public assets regenerated by workflows; kept while referenced | Add cleanup if assets accumulate |
| Neon backups | Weekly `pg_dump` to R2, ~12 kept by the 90-day lifecycle (`neon-backup.yml`) | Confirm provider backup windows |
| Preference cookies + local storage | 1 year (`theme`, `sidebar`) or until the visitor clears browser data (`f1-recent-searches`) | None |
| Operator dashboard session | 7-day signed cookie, cleared on logout (`data-engine/src/server.py`) | Confirm dashboard password is long/random; prefer Cloudflare Access (docs) |
| Provider logs | Per Cloudflare/Render/Neon retention; not controlled by app code | Record actual log retention windows in open questions |

## Cookies and local storage

Machine-readable inventory: [`storage-inventory.json`](storage-inventory.json). The legal guard
scans `apps/web/src` for `localStorage`/`sessionStorage`/`document.cookie`/`indexedDB` (comments
stripped, legal copy excluded); any new file or key must be added to the inventory and disclosed on
the privacy page.

- **Cookies:** first-party preference cookies `theme` and `sidebar` (1 year, `SameSite=Lax`, set by
  browser JS); conditional Cloudflare edge cookies (`__cf_bm`) if a security challenge is issued;
  operator-only `de_session` on the Render worker dashboard (never sent to public visitors).
- **Browser storage:** `f1-recent-searches` keeps the last few search queries in the visitor's
  browser for the search palette.
- **PWA cache:** `public/sw.js` caches the offline page and static assets; `/api/` answers are never
  cached (`docs/deployment.md`).
- **No analytics/advertising/third-party trackers** in the browser and no consent banner is needed
  while that remains true. Adding any optional cookie/storage/tracker/script requires a consent
  mechanism + page update + inventory update in the same change.

## Data subject rights

| Right | How it is provided today |
| --- | --- |
| Access / information | Nothing is held about visitors; the public privacy page explains what exists |
| Rectification | No visitor records to correct; data corrections go through public data issues |
| Erasure | Clear cookies/browser storage in the browser; server-side data about visitors does not exist |
| Portability | No visitor data to export |
| Restriction / objection | Contact the operator; no processing tied to an identified visitor |
| Complaints | Contact the operator first, then the local supervisory authority if applicable |

The response/incident steps live in [`runbook-data-requests.md`](runbook-data-requests.md).

## Security measures

- HTTPS/TLS at Cloudflare/Render; security headers from `apps/web/src/middleware.ts`.
- Read-only public API with no auth or write endpoints; rate limiting and crawler blocking at the
  Cloudflare edge (`docs/deployment.md`); edge cache + R2 snapshot store protect Neon free tier.
- Secrets stay in environment variables (`DATABASE_URL`, R2 keys, `DASHBOARD_PASSWORD`); tests and
  local dev never point at Neon and refuse `*.neon.tech` hosts.
- Operator dashboard login rate-limits failures, caps request bodies, sets strict headers and is
  recommended to sit behind Cloudflare Access (`docs/deployment.md`).
- The privacy page and inventories are checked in CI (`bun run tools:check`).

## Known gaps and open questions

Tracked in [`open-questions.md`](open-questions.md) so the register stays factual. Summary:

1. Confirm operator jurisdiction and whether a formal privacy notice beyond the honest `/privacy`
   page is needed for the visitors actually served.
2. Add Open-Meteo attribution next to the forecast UI (currently credited in docs only).
3. Confirm Cloudflare edge cookie names actually issued on the site; `__cf_bm` is conditional.
4. Confirm provider DPA/SCC terms and log/backup retention windows if formal policies are ever needed.
5. Banter is not a legal document: if the site gains accounts, analytics, comments, newsletters or
   any personal data, switch to the full formal workflow (legal-review + legal-draft + updated
   register/page) before merge.
6. Confirm the Render `DASHBOARD_PASSWORD` is long/random (the server warns under 16 characters)
   and/or put the dashboard behind Cloudflare Access.

## Change log

- **2026-12-22 — v1.0:** Initial legal-lite baseline: no visitor accounts/tracking; documented
  preference cookies/local storage, processors, storage inventory, honest `/privacy` page with
  footer link, open questions, data-request runbook, legal skills and the deterministic legal guard.
