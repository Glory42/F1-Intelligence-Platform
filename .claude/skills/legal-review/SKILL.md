---
name: legal-review
description: Focused privacy review of a change, feature or PR in F1 Intelligence Platform — checks personal data, cookies/browser storage, third-party scripts/APIs/processors, uploads, tracking and public exposure, and names the legal docs/inventories to update. Use when reviewing a diff/PR, before shipping a feature that touches visitor data or storage, or when the user says "legal review", "/legal-review", "privacy review".
---

# Legal Review: F1 Intelligence Platform

A lightweight privacy-by-design review for one change or feature (or a whole diff). Faster than
`legal-audit`, and runs while the change is fresh before opening or merging a PR. Produces a
PASS/FAIL checklist with required edits; it is **not legal advice**.

## Baseline

F1 Intelligence Platform stores no visitor accounts or user content, has no analytics/tracking and
no third-party browser scripts. Browser storage today: cookies `theme`, `sidebar`; local storage
`f1-recent-searches`; conditional Cloudflare `__cf_bm`; operator-only `de_session`. Public racing
data in Neon is not visitor personal data.

## Triggers — run the full checklist when the diff touches any of these

- Accounts, auth/session, emails, passwords, profiles, user content, comments, uploads, forms,
  newsletters, push notifications or any new write endpoint.
- A new cookie, `localStorage`/`sessionStorage` key, `indexedDB` use, service-worker cache or
  storage API.
- A new third-party script/embed/font/analytics/tracker in the browser, a new external API called
  server-side or client-side, or a new env key/secret (`apps/api/.env.example`,
  `data-engine/.env.example`, `wrangler.toml`).
- A new hosting/storage/logging processor, or a change to what is logged, retained or exposed
  publicly (API response fields, share images, sitemap, metadata).
- A change to the published privacy page, footer legal link, controller identity or legal copy.
- Any analytics, advertising, consent or tracking change.

If none of the triggers apply, return a single line: "Not applicable — no personal data,
cookies/storage, processors or public user content touched." (Do not manufacture findings.)

## Checklist (when triggered)

1. **Minimise.** Is the new data/storage/processor actually needed? Is it first-party, local, and
   collected only when the visitor acts? Avoid tracking and unnecessary identifiers.
2. **Disclose.** Update `apps/web/src/pages/privacy.astro` copy (and bump `updated` in
   `apps/web/src/features/legal/controller.ts`) so every new cookie/storage key/processor/data flow
   is stated honestly. Humour is fine; false claims are not.
3. **Inventory.** Update `docs/legal/storage-inventory.json` (cookies + webStorageFiles, types
   matching scanned usage), `docs/legal/processors.json` (processor + env-key classification) and
   `docs/legal/compliance-register.md` (data inventory, bases, processors, retention, rights) in
   the same change.
4. **Decisions / gaps.** Unknown legal facts or operator decisions go in
   `docs/legal/open-questions.md` — never invented. If accounts/analytics/newsletters/user content
   are being added, flag that formal Privacy/Terms/Cookie documents and legal review become
   required before merge.
5. **Consent.** Optional cookies/tracking need consent where required; today no banner is needed
   because only UI preference storage exists.
6. **Verify.** Run `bun run tools:check` (includes `bun run tools:legal`) and `bun test tools/`;
   confirm the guard passes and the page + inventories match the code.

## Output

- PASS/FAIL per checklist item (or "Not applicable" when no trigger).
- Required edits as a short list with file paths, plus any open question for the operator.
- Never invent compliance claims; record uncertainty in `docs/legal/open-questions.md`.
