---
name: legal-draft
description: Draft or update the F1 Intelligence Platform privacy page and legal docs from the compliance register and codebase facts, keeping the page, register, inventories, controller date and guard checks in sync. Use when the user says "update privacy page", "legal copy", "/legal-draft", or when a feature change requires privacy-copy or inventory updates.
---

# Legal Draft: F1 Intelligence Platform

Edit the published privacy page and legal docs from verified facts, not boilerplate. The page is
checked by `bun run tools:legal` / `bun run tools:check` and must stay consistent with the code,
the compliance register and the inventories. This is engineering-maintained copy, not legal
advice — do not invent legal promises or formal policy language the product does not back.

## Process

1. Read `docs/legal/compliance-register.md`, `docs/legal/processors.json`,
   `docs/legal/storage-inventory.json`, `docs/legal/open-questions.md`,
   `apps/web/src/features/legal/controller.ts` and `apps/web/src/pages/privacy.astro`.
2. Verify facts in the code before writing them down: storage keys (`document.cookie`,
   `localStorage`, etc. under `apps/web/src`), cookies in `data-engine/src/server.py`, processors
   and data sources in `docs/legal/processors.json`, API read-only/no-auth routes and no analytics
   scripts in the layout.
3. Update the published copy in `apps/web/src/pages/privacy.astro`:
   - plain, specific, honest English; dry humour is welcome ("we have no idea who you are") but
     every claim must match the code;
   - disclose every cookie/storage key in `storage-inventory.json` and every processor in
     `processors.json` (exact names are checked);
   - keep `LEGAL_CONTROLLER.contactEmail` and `LEGAL_CONTROLLER.updated` rendered on the page.
   Bump `updated` in `controller.ts` whenever the page or controller facts change.
4. Update the register/inventories in the same change when the data flow changed:
   `compliance-register.md` (inventory, bases, processors, retention, rights, change log),
   `processors.json`, `storage-inventory.json`, `open-questions.md` for unresolved decisions.
   Never include placeholder text or `TODO`/`TBD`/`[insert ...]` markers in published copy.
5. If the site has gained accounts, analytics, newsletters, comments or user content since the
   no-data baseline, stop treating this as a joke page: the privacy copy needs the full formal
   review, and the operator/lawyer questions belong in `docs/legal/open-questions.md` first.
6. Run `bun run tools:check` (includes the legal guard) and `bun test tools/`; confirm the page
   renders in `pnpm --filter @f1/web build` when the page layout changes.

## Rules

- Do not copy generic clauses that contradict the product (no "we may share with partners" when
  there are none), and do not promise protections the code does not implement.
- Do not post legal conclusions as facts; unresolved items go to `docs/legal/open-questions.md`.
- Keep English; the site has no translation workflow today.
