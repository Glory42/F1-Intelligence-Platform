# Legal & compliance system

F1 Intelligence Platform is maintained by a solo developer, so privacy upkeep lives in the
development workflow instead of a one-off document. This folder is the tracked source of truth for
the legal side of the project; the legal skills and the `tools:legal` guard keep it aligned with
the code.

> **Not legal advice.** These documents and registers are engineering-maintained drafts written to
> be accurate and transparent about what the code actually does. They are not a substitute for
> advice from a qualified lawyer. Review [`open-questions.md`](open-questions.md) before relying
> on them as final.

## Baseline (no-visitor-data posture)

- **Controller:** Görkem Karyol, individual developer operating F1 Intelligence Platform, contact
  `me@gorkemkaryol.dev`.
- **Nature of service:** free, non-commercial, anonymous Formula 1 statistics and prediction site.
  There are **no accounts, logins, forms, comments, uploads or user content**, the API is read-only,
  and there is **no analytics, advertising, tracking or third-party script** in the browser.
- **What exists in a visitor's browser:** two preference cookies (`theme`, `sidebar`), local
  storage for recent searches (`f1-recent-searches`), and any conditional Cloudflare edge cookie.
  The data-engine worker's operator-only dashboard uses a `de_session` cookie that public visitors
  never receive.
- **Published page:** [`apps/web/src/pages/privacy.astro`](../../apps/web/src/pages/privacy.astro)
  at `/privacy`, linked from the footer. It is deliberately plain and funny, but every statement
  must match the code.

## Sources of truth

| What | Where |
| --- | --- |
| Controller identity + last-updated date | `apps/web/src/features/legal/controller.ts` |
| Published privacy / cookies page | `apps/web/src/pages/privacy.astro` |
| Living compliance register (data inventory, purposes, retention, gaps) | [`compliance-register.md`](compliance-register.md) |
| Third-party processors + env-key classification | [`processors.json`](processors.json) |
| Cookies and browser storage inventory | [`storage-inventory.json`](storage-inventory.json) |
| Decisions and follow-ups for the operator | [`open-questions.md`](open-questions.md) |
| Data-request / incident runbook | [`runbook-data-requests.md`](runbook-data-requests.md) |

## Agent skills

The repo skills live in `.claude/skills/` and are mirrored to `.agents/skills/`:

- **`legal-audit`** — full-tree privacy/compliance audit. Use when asked to audit
  privacy/compliance, before a release, or after a long feature sprint.
- **`legal-review`** — focused pre-PR/feature review for changes that touch personal data,
  cookies/browser storage, third-party scripts/APIs/env keys, uploads, tracking, user content or
  public exposure. Produces a short PASS/FAIL checklist and required doc updates.
- **`legal-draft`** — drafts or updates the published privacy page from the compliance register
  and codebase facts, keeping the register, inventories, controller date and guard checks in sync.

## Commands

```bash
bun run tools:check          # includes the legal/compliance guard
bun run tools:legal          # legal guard on its own
bun test tools/              # unit tests for the guard validators (run with trailing slash)
```

`bun run tools:check` is what CI's `tools` job runs (together with `bun test tools/`).

## What the legal guard enforces

- All required legal files (`docs/legal/*`, `apps/web/src/features/legal/controller.ts`,
  `apps/web/src/pages/privacy.astro`, ADR 0020) exist.
- The controller module has a name, email and valid updated date.
- Every env key in `apps/api/.env.example` and `data-engine/.env.example` is classified as a
  processor key or internal key in `processors.json`, with no stale keys.
- Every processor is named in the compliance register and on the privacy page.
- Every cookie/storage key in `storage-inventory.json` is disclosed on the privacy page; every file
  under `apps/web/src` that touches `localStorage`, `sessionStorage`, `document.cookie` or
  `indexedDB` (comments stripped; legal copy excluded) is recorded in the inventory with matching
  storage types.
- The privacy page contains no placeholder markers, links the controller contact, and is linked
  from the footer (`/privacy`).
- The compliance register has the required sections and a valid `Last reviewed: YYYY-MM-DD` line.

## Changing personal data handling

When a change adds or alters data collection, storage, recipients, user rights or cookies:

1. Run `legal-review` (or walk its checklist manually) while the change is fresh.
2. Keep data minimisation, retention and least privilege intact in the feature.
3. Update the affected copy in `apps/web/src/pages/privacy.astro` and bump the `updated` date in
   `apps/web/src/features/legal/controller.ts`.
4. Update [`compliance-register.md`](compliance-register.md),
   [`processors.json`](processors.json) or [`storage-inventory.json`](storage-inventory.json) as
   applicable. Add new decisions/gaps to [`open-questions.md`](open-questions.md).
5. Run `bun run tools:check` and `bun test tools/`, plus the app checks for the touched app.
6. If the change is material to visitors, record it in the register's change log.

## Languages and tone

Published copy is English and should be plain, specific and honest about what the code actually
does. Dry humour on the privacy page is welcome; claims that the code does not implement are not.
Do not promise protections the system does not have, do not copy generic clauses that contradict
the no-accounts/no-tracking product, and do not leave unpublished placeholders in live pages. When
something is still a gap, record it in the register and open questions rather than hiding it in
legalese.
