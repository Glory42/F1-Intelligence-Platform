---
name: legal-audit
description: Privacy and compliance audit of F1 Intelligence Platform — data inventory drift, browser storage, processors, privacy page, footer link and open questions. Use when the user says "legal audit", "privacy audit", "compliance audit", "/legal-audit", before a release, or after a feature that touches personal data, cookies/storage, third-party scripts/APIs/env keys or public user content.
---

# Legal Audit: F1 Intelligence Platform

A structured privacy/compliance audit across backend, frontend, data-engine and the tracked legal
documents. Reports findings grouped by severity; does not edit files unless the user asks. This is
an engineering audit, **not legal advice** — anything needing a lawyer goes to
`docs/legal/open-questions.md`.

## Baseline to check against

F1 Intelligence Platform is a free, non-commercial, anonymous read-only site: no accounts, no
login, no forms, no user content, no analytics/tracking, no third-party browser scripts. The only
browser storage is the preference cookies `theme` and `sidebar` plus `f1-recent-searches` in browser
storage; the operator dashboard uses `de_session` on Render only. Public racing data in Neon is not
visitor personal data. If the code has moved past this baseline, that itself is the top finding.

## Scope

Default: `docs/legal/**`, `apps/web/src/pages/privacy.astro`,
`apps/web/src/features/legal/controller.ts`, browser-storage usage under `apps/web/src`,
`data-engine/src/server.py` cookies, env examples (`apps/api/.env.example`,
`data-engine/.env.example`), the footer link, and the processors/data sources in `docs/`.

## Audit areas

### 1. Deterministic guard

- Run `bun run tools:check` (includes `bun run tools:legal`) and `bun test tools/`. Any failing
  legal guard check is a finding; fix the drift, do not weaken the check.
- `bun run tools:legal` checks: required legal files, controller fields, register sections +
  `Last reviewed`, env-key classification in `processors.json`, processor mentions in the register
  and privacy page, cookie/storage-key disclosure and storage-type parity with scanned web files,
  footer `/privacy` link, no placeholder markers in the page.

### 2. Data inventory vs code

- Read `docs/legal/compliance-register.md` and compare with the Drizzle schema
  (`apps/api/src/db/schema/`), API routes (read-only, no write endpoints, no auth/user tables),
  data-engine jobs and frontend storage. Flag any new personal data, visitor records, analytics,
  tracking, third-party browser requests, uploads, newsletters, comments or user content that is not
  in the register.
- Check `docs/legal/open-questions.md` for unresolved decisions; add new gaps there rather than
  inventing compliance claims.

### 3. Browser storage and privacy page

- Read `docs/legal/storage-inventory.json`, `apps/web/src/pages/privacy.astro` and
  `apps/web/src/features/legal/controller.ts`. Confirm every cookie/key is disclosed on the page,
  the page's statements match the code (no "we collect nothing" while a script or endpoint collects
  something), the controller contact/date are current, and no placeholder text is published.
- Confirm the footer links `/privacy` and the page is reachable.

### 4. Processors and env keys

- Read `docs/legal/processors.json`: every processor and data source used by the site/worker must be
  listed with role/data/location, named in the register and on the privacy page, and every active
  env key in the env examples classified as a processor key or `internalEnvKeys`.
- Flag new third-party services (hosting, analytics, email, weather, data API) that are missing
  from the manifest, and stale entries that no longer exist.

### 5. Published copy and tone

- Plain, specific, honest, English; dry humour is fine but no claim may exceed what the code does.
- If the site has added personal data since the baseline, the page needs a real formal review via
  `legal-review` / `legal-draft`; list that as a high-severity finding.

## Report

Group findings by severity (high / medium / low), each with `file:line` and proof (command output
or code reference), and list what passed. Do not fix unless the user explicitly asks.
