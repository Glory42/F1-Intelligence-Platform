@AGENTS.md

# Claude Code notes

The import above pulls in the repo's canonical guide (`AGENTS.md`), so edit that file rather than repeating
project rules here. Anything that doesn't understand `@` imports should read `AGENTS.md` directly.

- **Skills:** `.claude/skills/` is the edit source, mirrored byte-for-byte into `.agents/skills/` for Codex.
  CI runs `diff -r .claude/skills .agents/skills` and fails when the two drift. Available: `backfill`,
  `build`, `codebase-audit`, `codebase-cleanup`, `commit`, `legal-audit`, `legal-draft`, `legal-review`,
  `performance-check`, `pre-pr-review`, `refactor-hunt`, `retro-lesson`, `spec-to-tickets`, `work-ticket`.
- **Workflow:** `work-ticket` drives a GitHub issue to a PR (including commit/push/open-PR), `pre-pr-review`
  runs a fresh-context Standards/Spec review, `spec-to-tickets` splits a PRD into issues, `retro-lesson`
  records durable lessons. See `docs/agents/README.md`; skills, templates and `docs/agents/lessons.json` are
  audited by `bun run tools:check`.
- **Legal:** `docs/legal/README.md` holds the no-visitor-data baseline, register, processors/storage
  inventories and open questions; the page is `apps/web/src/pages/privacy.astro` at `/privacy`. Run
  `legal-review` when a change touches data, storage, processors or public exposure; `bun run tools:legal`
  and `bun run tools:check` enforce the sync.
- **Search:** for broad, read-only questions prefer the `Explore` subagent over reading files one by one.
- **Review:** run `pre-pr-review` in a fresh subagent context; never write the PASS marker without it.
- **Permissions:** no project-specific MCP servers, hooks or permission settings are configured.
- **Reference:** deeper detail lives in `docs/` and `CODEMAP.md`.
