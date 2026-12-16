@./AGENTS.md

# Gemini CLI notes

The import above loads the repo's canonical guide (`AGENTS.md`): edit that file, not this one. Run
`/memory show` to confirm it loaded. Skills live in `.claude/skills/`, mirrored into `.agents/skills/`;
Gemini CLI does not read either tree, so load a skill's `SKILL.md` directly when the task matches.
