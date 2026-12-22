---
name: retro-lesson
description: Turn a repeated mistake, escaped bug or review finding into a durable lesson with a programmatic check or test, fixing at the highest level instead of adding prose. Use after a PR, incident or repeated review finding.
---

# Retro and lesson capture

Capture a lesson only when it passes all three gates: someone could not find it
in five minutes of searching, it is specific to this codebase, and it took real
effort or caused a real problem.

## Highest-level fix first

1. Architecture, types or API design that removes the bad option.
2. Lint rule, deterministic script check or guard (`tools/`,
   `tools/eslint-plugin-f1/`, `tools/check-repo`, `bun run tools:check`).
3. Test or fixture that catches the regression (transport-level if possible).
4. Documentation or prose last, and never by bloating `AGENTS.md`.

## Record

- Add an entry to `docs/agents/lessons.json` with `id` (`L-###`), `title`,
  `context`, `lesson`, `application`, `proof` and `detection`.
- `detection` must be:
  - `{ "type": "check", "ref": "<repo-relative path to a check script/rule/config>" }` or
  - `{ "type": "test", "ref": "<repo-relative path to an existing test>" }`
  pointing to a real file in the repo (checked by `tools/check-repo/agent-audit.ts`).
  Test refs must be a `.test`/`.spec` TS/JS file or a pytest `test_*.py` file.
- A lesson without a working detection is rejected by `bun run tools:check`. If
  the right check or test is missing, add it in the same change. Keep new checks
  deterministic, dependency-free (for `tools/`), and fast.
- If the lesson changes contributor-facing conventions, update `AGENTS.md` (and
  `CONTRIBUTING.md` when appropriate) in one concise sentence; do not paste the
  whole lesson prose into `AGENTS.md`.
- Run `bun run tools:check` (and `bun test tools/` if tooling changed) to verify.
  Do not post retrospective bot comments; update the issue/PR body or create a
  linked follow-up issue if there is remaining work.
