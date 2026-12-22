# packages/

Shared, platform-neutral TypeScript workspace packages live here (`@f1/*`), consumed by apps via
`workspace:*`. Reserved for code both `apps/api` and `apps/web` genuinely need (for example wire
contracts/types); there are no packages yet. Keep packages free of DOM, Node, Bun and Workers APIs so
any app can import them.
