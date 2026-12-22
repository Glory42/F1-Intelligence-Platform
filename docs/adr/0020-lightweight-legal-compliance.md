# Lightweight legal compliance system with a no-data baseline

Interis has a full legal compliance system (ADR 0011 there: published Privacy Policy, KVKK
aydınlatma metni, Terms of Service, Cookie Policy, compliance register, processors/storage
inventories, legal skills and `audit:legal`) because it stores accounts, emails, private notes,
uploads, push subscriptions and moderation records. F1 Intelligence Platform has none of those:
no accounts, no forms, no user content, a read-only public API, no analytics or third-party browser
scripts, and only two preference cookies plus a local recent-search list in the browser. Copying
interis's legal documents and compliance claims verbatim would invent legal obligations and
promises this codebase does not need.

At the same time, the repo should not be blind to privacy: a public site still has hosting
processors, provider logs, browser storage and future features that could add personal data. The
blog-style "we collect nothing" claim should be verifiable rather than folklore.

## Decision

Adopt a lightweight, code-adjacent legal layer sized to the no-visitor-data baseline, with the
same shape as interis's system so it can grow without being replaced:

- **Tracked legal docs under `docs/legal/`:** `README.md` (system overview and triggers),
  `compliance-register.md` (data inventory, bases, processors, retention, security, gaps, change
  log), `processors.json` (processor ↔ env-key classification), `storage-inventory.json` (cookies
  and browser storage keys/files), `open-questions.md` (operator/lawyer decisions) and
  `runbook-data-requests.md` (request/incident steps for the current no-data baseline and for when
  personal data is added).
- **Published page:** `apps/web/src/pages/privacy.astro` at `/privacy`, linked from the footer,
  driven by `apps/web/src/features/legal/controller.ts`. Its copy is deliberately plain and funny
  ("we have no idea who you are") but every statement must match the code; it discloses every
  cookie, storage key and processor and links the controller contact. No KVKK notice, Terms of
  Service or formal Cookie Policy is published while there are no accounts or user data; formal
  documents are tracked in `open-questions.md` as a "when the site grows" item.
- **Agent skills:** `legal-audit` (full privacy audit), `legal-review` (focused pre-PR trigger
  review) and `legal-draft` (update the page/register from verified facts), mirrored
  `.claude/skills` → `.agents/skills` like the other workflow skills. `work-ticket`,
  `pre-pr-review`, `spec-to-tickets` and the agent docs invoke `legal-review` when a change touches
  personal data, cookies/storage, a new processor/third-party script/API/env key, uploads,
  tracking, user content or legal copy.
- **Deterministic guard:** `tools/check-repo/legal-audit.ts` (`bun run tools:legal`, also included
  in `bun run tools:check`) and its unit tests (`bun test tools/`). It checks required legal files,
  controller fields, config register sections and `Last reviewed` dates, every env key in
  `apps/api/.env.example` and `data-engine/.env.example` classified in `processors.json`, every
  processor named in the register and on the privacy page, every cookie/storage key disclosed and
  every web file touching browser storage recorded in `storage-inventory.json` with matching
  storage types, the footer `/privacy` link, no placeholder markers in the page, and the page
  referencing the controller contact/date.
- **CI:** the tools job runs `bun run tools:check` (includes the legal guard) and `bun test tools/`;
  docs changes remain covered by `link-check.yml`.

This is engineering-maintained honesty, not legal advice; open questions stay in
`docs/legal/open-questions.md`.

## Consequences

- Adding a cookie, browser-storage key, third-party browser script, processor/env key or personal
  data field now fails the guard until the inventory, register and privacy page are updated in the
  same change.
- The site can honestly link a privacy page from the footer without pretending to need (or never
  maintaining) a full KVKK/GDPR apparatus.
- Future features that add accounts, analytics, newsletters, comments or uploads have a ready
  checklist and skills; at that point the formal documents and legal bases become a real task in
  `open-questions.md`, not a surprise.
- Slight per-feature overhead only when a storage/processor/data trigger is touched; routine stats
  and UI work stays unaffected.

## Alternatives considered

- **Copy interis's full legal system (KVKK + GDPR notices, legal documents in typed web
  components, `audit:legal` on every doc):** heavy boilerplate for a site with no accounts or user
  data, and publishing legal claims about data that does not exist would be dishonest.
- **No legal layer at all:** simplest, but a storage key or analytics script could drift in
  silently and the site could not honestly answer a privacy question.
- **Static prose page only:** easy to write, but nothing keeps it true to the code; the inventory +
  deterministic guard is the part worth copying from interis.
