# Data request and incident runbook

Last reviewed: 2026-12-22
Owner: operator (`me@gorkemkaryol.dev`)
Related docs/ADRs: [`README.md`](README.md), [`compliance-register.md`](compliance-register.md), [`open-questions.md`](open-questions.md)

## When to use this

- A visitor asks what data the site holds about them, or asks to access/delete it.
- A suspected data breach, leaked secret or unexpected third-party data flow is reported.
- A feature is about to add accounts, analytics, comments, uploads, newsletters or any personal
  data, and the legal baseline needs to catch up.

## Prerequisites

- Access to this repository and the operator's GitHub / Cloudflare / Neon / Render dashboards.
- Environment variable names only (never paste secret values into issues, commits or logs).
- Confirm whether the request concerns visitor data (currently none) or public racing data.

## Steps

### Data request (current no-visitor-data baseline)

1. Check the three storage sources: `docs/legal/storage-inventory.json`,
   `docs/legal/processors.json`, and `docs/legal/compliance-register.md`.
2. Confirm there is no visitor account, form or server-side visitor record in the current schema
   (`apps/api/src/db/schema/`). Today there is nothing to export or delete server-side.
3. Reply to the requester (GitHub issue or `me@gorkemkaryol.dev` — do not paste personal details
   into a public issue): explain that the site has no accounts and stores only browser-local
   preferences (`theme`, `sidebar`, `f1-recent-searches`), which they can clear in their browser.
4. If the requester believes a provider log about them exists, do not invent an answer; record it
   in `open-questions.md` and escalate to the operator.

### Suspected incident

1. Do not commit secrets or paste credentials into issues/PRs. Rotate any exposed secret in the
   provider dashboard (Cloudflare, Neon, Render, GitHub).
2. Revoke sessions/keys if relevant; check `SECURITY.md` for private reporting.
3. Record what happened (without secrets or unnecessary personal data), affected services and
   follow-ups in `open-questions.md` / an incident note.
4. If a future feature holds personal data, follow the legal obligations that apply to the
   operator and update the register + privacy page in the same change.

### Feature adds personal data (future)

1. Run the `legal-review` skill before merge.
2. Add/refresh the data inventory, legal bases, retention, rights table, processors and storage
   inventory; update the published privacy page via `legal-draft`.
3. Run `bun run tools:check` and `bun test tools/`.

## Verification

- `bun run tools:check` passes (legal guard, storage inventory, processors).
- The reply / change is consistent with `docs/legal/compliance-register.md` and the published
  `/privacy` page.

## Rollback / recovery

- If a feature accidentally adds undisclosed storage, tracking or third-party data, remove/revert
  it or disclose it in the inventory + page immediately; never leave the register stale.
- Rotate leaked credentials before restoring service.

## Post-incident / follow-up

- Update `compliance-register.md` change log and `open-questions.md`.
- Add a lesson via `retro-lesson` if a guard or check was missing, then run `bun run tools:check`.
