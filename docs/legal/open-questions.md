# Open legal / compliance questions

Decisions and follow-ups that need the operator or a qualified lawyer. They are tracked here so
the register stays factual and the published page stays honest. Tick items off and update the
register/page when resolved.

Last reviewed: 2026-12-22

## Current posture (keep doing)

F1 Intelligence Platform is a free, non-commercial side project on the operator's own subdomain.
It has no accounts, no user content, no analytics/tracking, no third-party scripts and a read-only
public API. The only browser storage is two preference cookies (`theme`, `sidebar`) and recent
searches (`f1-recent-searches`) in browser storage.

- Keep `/privacy` linked from the footer, honest about what the code does, and in sync with
  `storage-inventory.json` / `processors.json` / `compliance-register.md`.
- Keep the site tracker-free; if analytics, ads, logins, comments, newsletters or third-party
  scripts/API calls from the browser are ever added, run `legal-review` before merge and update the
  privacy page, register, inventories and consent mechanism in the same change.
- Run `bun run tools:check` and `bun test tools/` (legal guard included) before every PR.

## Cheap follow-ups when touching the area (not blockers)

- [ ] **Operator jurisdiction / controller details.** Confirm the operator's legal jurisdiction
      (Türkiye/KVKK and/or EU/UK GDPR reach for the visitors actually served) and whether this
      page's honest notice is sufficient without a formal policy. Record the answer here. The
      controller identity and contact (`me@gorkemkaryol.dev`) are in
      `apps/web/src/features/legal/controller.ts`.
- [ ] **Open-Meteo attribution.** The circuit weather forecast uses Open-Meteo free API data fetched
      server-side; it is credited in `docs/data-sources.md` but not yet next to the forecast UI.
      Add "Weather data by Open-Meteo.com" (with link) where the forecast is shown if their terms
      require it, then re-review the page copy.
- [ ] **Cloudflare edge cookies.** `__cf_bm` is described as conditional (issued only when Cloudflare
      runs a security challenge). Check a real browser session if exact cookie names ever matter.
- [ ] **Operator dashboard access.** `data-engine/src/server.py` warns if `DASHBOARD_PASSWORD` is
      under 16 characters. Use a long random password and/or put the dashboard behind Cloudflare
      Access (`docs/deployment.md`). The `de_session` cookie is operator-only and not visitor data.
- [ ] **Processor regions and DPAs.** Neon/Render/R2 regions and provider DPA/SCC terms are not
      recorded in detail because no visitor personal data is stored. Confirm them if the site ever
      starts collecting visitor data or answers a formal request.
- [ ] **Provider backups/logs.** Record actual Neon/Render/Cloudflare log and backup retention
      windows if a formal privacy notice is ever needed.

## When the site grows

- [ ] **Accounts/auth or user content added.** Rewrite this legal baseline: add a full data
      inventory (profiles, sessions, emails, content), legal bases, retention and data-subject
      rights; publish Privacy/Terms/Cookie documents; add consent/age steps if needed; run
      `legal-review` then `legal-draft`.
- [ ] **Analytics/ads/tracking added.** Requires a consent mechanism (where required), storage
      inventory, registry entry, privacy page update, and a new processor in `processors.json`.
- [ ] **Newsletter / email delivery added.** Add the email processor, env keys, retention and
      unsubscribe flow; update privacy page and register.
- [ ] **Formal legal review.** Paid lawyer review of the privacy page and any future Terms/Policy
      documents before relying on them as final.
- [ ] **Terms of Service.** Not currently needed for an anonymous read-only site with no accounts or
      user content; revisit if accounts, comments or user submissions are added.
- [ ] **Legal entity change.** If the project moves from an individual to a company, update
      `controller.ts`, the register, the privacy page and contact details everywhere.
