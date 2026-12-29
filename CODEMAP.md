# F1 Intelligence Platform: Code Map

Complete directory structure and file reference for the codebase.

## Project Structure

```
f1-intelligence/
├── AGENTS.md              # Agent guidelines, constraints, and project conventions (canonical: every agent reads it)
├── CLAUDE.md              # Claude Code entry point: imports AGENTS.md
├── CODEMAP.md             # This file: codebase structure reference
├── CONTRIBUTING.md        # Contribution guidelines
├── CODE_OF_CONDUCT.md     # Contributor Covenant 2.1
├── SECURITY.md            # Supported versions, private vulnerability reporting, scope
├── CONTEXT.md             # Domain glossary: ubiquitous language for the project
├── README.md              # Project overview and getting started
├── LICENSE                # GPL-3.0
├── package.json           # Root orchestration (name `f1-intelligence`): dev/build/install:all/typecheck/lint/lint:types/test:e2e via plain `cd` scripts (no workspaces), husky
├── lint-staged.config.mjs # Pre-commit: typecheck + fast lint apps/api and apps/web on staged changes
├── .husky/pre-commit      # Runs lint-staged
├── .husky/pre-push        # Root typecheck + lint + lint:types (type-aware pass) before pushing
├── .husky/commit-msg      # Conventional commit + no Co-Authored-By trailers (tools/commit-msg)
├── tools/                 # Checked-in, dependency-light repo tooling (see tools/README.md)
│   ├── check-repo/        # tools:check: AGENTS.md size, skill parity, agent system audit (skills/docs/lessons/links), legal audit (privacy page/register/processors/storage/links), docs frontmatter, CODEMAP coverage, free-tier config, test DB
│   │   ├── agent-audit.ts # Validators for skill frontmatter/lists, required agent docs/templates/runbooks, lessons registry detection refs, index local links
│   │   ├── agent-audit.test.ts # Unit tests (bun test tools/) for the agent-system validators
│   │   ├── legal-audit.ts # tools:legal: validators for controller, privacy page, compliance register, processors/env keys, browser storage inventory
│   │   └── legal-audit.test.ts # Unit tests (bun test tools/) for the legal-system validators
│   ├── ci-changes/        # Path-aware CI scope classifier for .github/workflows/test.yml
│   │   ├── classify.ts    # classifyChangedFiles(): changed paths -> engine/api/web/e2e/og/skills/tools scope flags
│   │   └── classify.test.ts # Unit tests (bun test tools/) for the CI scope classifier
│   ├── openapi-diff/      # Breaking-change gate for apps/api/openapi.json against the PR base ref
│   ├── bundle-budget/     # Worker + client-JS gzip budgets (budget.json)
│   ├── feature-manifest/  # Generates the data block in apps/api/src/common/feature-manifest.ts from docs/*.json
│   ├── migration-guard/   # Destructive SQL in migrations changed since the base ref, unless explicitly acknowledged
│   ├── commit-msg/        # Conventional commit type/scope validation for the husky hook
│   └── eslint-plugin-f1/  # Vendored, dependency-free anti-slop ESLint rules: no-any-assertion, no-api-writes,
│       │                  #   no-astro-client-fetch, no-chained-type-assertions, no-client-island-outside-allowlist,
│       │                  #   no-conditional-empty-object-spread, no-focused-tests, no-module-mocking, no-public-env,
│       │                  #   no-raw-api-fetch, no-schema-outside-schema-dir, no-skipped-tests
│       └── rules/         # One file per rule, plain ESM; RuleTester cases live in the apps' tests/unit/lint
├── docker-compose.test.yml# Local Postgres 16 + Neon HTTP proxy (:4445) for apps/api integration tests
├── docker-compose.dev.yml # Local Postgres 17 (:5435) + Neon HTTP proxy (:4446) for day-to-day dev, filled by data-engine/scripts/dev_snapshot.py
├── .github/workflows/test.yml # CI: Classify Changes (tools:changes, --all on master) -> gated data-engine/api/web/e2e/og/agent-skills/tools jobs + always-on CI Required aggregator (skipped jobs pass; only failure/cancelled fails)
├── .github/workflows/codeql.yml # CodeQL for javascript-typescript + python on PRs, master and weekly
├── .github/workflows/f1db-import.yml # Weekly (Wed 06:00 UTC) + manual F1DB import; skips without a DATABASE_URL secret
├── .github/workflows/warm-api-cache.yml # Manual one-burst API snapshot warm-up after version bumps/manual purges (requires CACHE_PURGE_TOKEN)
├── .github/workflows/neon-backup.yml # Weekly pg_dump to the private R2 snapshot bucket; skips without DB/R2 secrets
├── .github/workflows/season-bootstrap.yml # Dec/Jan/Feb: ensure the season row and run sync_schedule for the next calendar
├── .github/ISSUE_TEMPLATE/ # Issue forms: bug report, data issue, feature request; config.yml disables blank issues
├── .github/pull_request_template.md # PR summary, areas touched, CI + critical-constraint checklist
├── preview/               # README screenshots
├── docs/                  # Project documentation (see Docs section below)
│   ├── adr/               # Numbered architectural decision records, 0000–0017
│   ├── slop-detection.md  # The lint gate, structural/behavioral checks, and what still needs review
│   └── plans/             # intelligence-platform-roadmap.md (roadmap + free-tier budget rules), architecture-deepening.md
├── apps/                  # JS/Bun-only convention: orchestrated by root package.json, no workspaces
│   ├── api/               # Hono REST API: Cloudflare Workers; also owns Drizzle schema + migrations
│   ├── web/               # Astro SSR frontend: Cloudflare Pages
│   └── e2e/               # Playwright smoke tests for apps/web: own package.json + playwright.config.ts
├── data-engine/           # Python ETL batch jobs: Render (outside apps/: no dev server, one-shot jobs)
├── .agents/skills/        # Codex's skill location: byte-identical copies of .claude/skills/ (CI diff)
└── .claude/skills/        # Edit source for the skills, one folder each (see Agent Skills section below)
```

---

## API (`apps/api/`)

Hono on Cloudflare Workers. NestJS-style module structure.
Must use `@neondatabase/serverless` (HTTP driver): no TCP in Workers.

```
apps/api/
├── openapi.json                  # Generated OpenAPI 3.1 contract: every mounted GET /api route, query schemas, envelope
├── src/
│   ├── main.ts                    # Entry point: logger, CORS, nosniff, dev-only gate (/api/quality, /api/health/db 404 in production), edgeCache() then snapshotStore() then idGuard() on /api/*, /robots.txt, /api/health (no DB), mounts every module
│   ├── common/                    # Only what several modules share: module-only logic lives in that module's *.helpers.ts
│   │   ├── types/                 # Response types per domain (api, seasons, circuits, drivers, teams, races, race-events,
│   │   │                          #   strategy, race-story, telemetry, predictions, sprint, history, quality) + index.ts barrel
│   │   ├── stats.ts               # median(): shared by teammate battle and tyre degradation
│   │   ├── constants.ts           # SPRINT_FORMATS + PAYLOAD_BUDGET_BYTES (E2 egress ceilings for strategy, insights, race story, telemetry)
│   │   ├── mappers.ts             # toDriver(), toTeam(), toRace(), toCircuit(), toRaceResult(), toQualifyingResult(), toSprintResult(): canonical row→DTO mappers used by all services
│   │   ├── standings.ts           # resolveSeason(), buildStandings(), buildCareerStats(), championshipPoints(), sortByChampionshipStanding(): shared standings/career-stats pipeline for drivers, teams, predictions; drivers/teams pass a StatsAdapter
│   │   ├── session-kind.ts        # GP / SPRINT descriptors: prediction, feature, lap and result tables, date column, upcoming/done, preQuali (GP only)
│   │   │                          #   statuses typed against the race status enum, grid sheet, mapFeatures(); isDone()
│   │   ├── race-status.ts         # isCompleted/isCancelled/isResolved/isPending + remainingRaces(), BEFORE_QUALIFYING:
│   │   │                          #   cancelled is resolved, not pending; the single Race Status vocabulary
│   │   ├── session-reads.ts       # findPrediction(), findUpcomingPrediction(), findLapSummaries(): one read per kind, GP and sprint alike
│   │   ├── active-season.ts       # activeSeasonYear(): the newest season with a completed race (the dashboard's default year; mirrors apps/web lib/activeSeason.ts)
│   │   ├── route.ts               # raceRoute / seasonRoute / driverRoute / teamRoute: id/year/session validation, the 404,
│   │   │                          #   Cache-Control from the loaded row's own status/season (never ?year=), {data,error} envelope
│   │   ├── feature-manifest.ts    # MODEL_FEATURE_SPECS (each version's feature list, mirrored in docs/models.json) + GP_FEATURE_MANIFEST
│   │   │                          #   (key, label, shortLabel, importance); featureInfoFor(version) + mapGpFeatures(version, row):
│   │   │                          #   a legacy Prediction stores six features, not seven
│   │   ├── backtest-baselines.ts  # BACKTEST_BASELINES from backtest-baselines.json: served with model info for the Scorecard drift monitor
│   │   ├── identity.ts            # personKey(), isSamePerson(), f1dbPersonKey(), constructorKey()/constructorTeamKeys(), f1dbConstructorId():
│   │   │                          #   the only "same driver / same team" rules; golden cases in docs/identity-cases.json (shared with Python)
│   │   ├── cache.ts               # CACHE_COMPLETED/ACTIVE/QUIET/REFERENCE + isIngestWindow() (Fri–Mon noon UTC), cacheControlForActive/Status/Year(), cacheIfData();
│   │   │                          #   isWriteWindow() (Fri–Mon, Wed 06–09 UTC) + snapshotFreshUntil() for the snapshot store
│   │   ├── edge-cache.ts          # edgeCache() middleware: serves repeat GET/HEAD from the Workers Cache API (custom domain only); caches public 200/404, skips non-public/5xx responses; keeps copies 30 days past max-age and serves a lapsed 200 when the refresh 5xxs (never a cached 404); keys on canonicalPathname + declared query params; valid CACHE_PURGE_TOKEN bearer bypasses a fresh copy and sets x-edge-refresh (warm-up)
│   │   ├── snapshot-store.ts      # snapshotStore() middleware behind edgeCache(): one global copy per URL (200 and 404) in R2 (SNAPSHOTS), held until the next write window; lapsed 200 answers on a 5xx (never a 404); skips guard-blocked responses and all guarded-path responses while the manifest is absent; skipped in local dev (ADR 0013)
│   │   ├── id-guard.ts            # idGuard() middleware: rejects unknown/invalid numeric or slug ids (GET and HEAD, percent-decoded) from the warmed sitemap snapshot before they hit Neon; preserves history messages and null circuit-telemetry contract; caches valid-id sets for 60 s per isolate
│   │   ├── query-params.ts        # readsQuery() tags a handler with the query params it reads; canonicalCacheUrl() normalizes path segments and keys the edge/R2 cache on only the declared params, sorted
│   │   └── session.ts             # RACE_SESSION / QUALIFYING_SESSION: `?session=` param descriptors route.ts validates
│   ├── config/database.ts         # createDb(): Drizzle over Neon HTTP driver
│   ├── config/localNeonProxy.ts   # configureLocalNeonProxy(): points the Neon driver at a local proxy (tests, migrate, wrangler dev via NEON_FETCH_ENDPOINT)
│   ├── db/
│   │   ├── schema/                # Drizzle table definitions (source of truth)
│   │   │   ├── index.ts           # Re-exports all schemas
│   │   │   ├── seasons.ts
│   │   │   ├── circuits.ts        # Includes overtake_rate, sc_probability, category, corners/DRS, image URL
│   │   │   ├── teams.ts
│   │   │   ├── drivers.ts         # Season-scoped; unique per person per season (not per car number, ADR 0009)
│   │   │   ├── races.ts           # Includes sprint condition columns + event_format + OpenF1 session keys
│   │   │   ├── qualifying_results.ts
│   │   │   ├── race_results.ts
│   │   │   ├── race_control_messages.ts  # OpenF1 flags/SC/VSC/incident log per race + session_type (free/historical only, no live data)
│   │   │   ├── race_overtakes.ts  # OpenF1 on-track overtakes per race: two driver FKs (overtaking/overtaken)
│   │   │   ├── team_radio_clips.ts  # OpenF1 team radio audio URLs per race: one driver FK; coverage is inherently patchy (F1 doesn't release every clip)
│   │   │   ├── race_stints.ts     # Tyre stints, 2018+ (OpenF1 /stints from 2023, FastF1 before): one row per stint per session
│   │   │   ├── race_pit_stops.ts  # Pit stops, 2018+ (OpenF1 /pit from 2023, FastF1 before): stationary_ms only from the 2024 US GP on
│   │   │   ├── race_story.ts      # race_lap_traces (per-driver int[] arrays), race_battles, race_weather_traces: 2018+ (OpenF1 live, FastF1 backfill)
│   │   │   ├── qualifying_lap_telemetry.ts # Each driver's fastest Q/SQ lap (2018+: OpenF1 from 2023, FastF1 before) resampled every 10 m into one JSONB row
│   │   │   ├── title_odds.ts      # title_odds_drivers / title_odds_teams: Monte Carlo odds, one row per contender per round
│   │   │   ├── history.ts         # F1DB all-time tables: history_drivers, history_constructors, history_constructor_seasons,
│   │   │   │                      #   history_constructor_lineage, f1db_imports (CC-BY-4.0)
│   │   │   ├── lap_times.ts
│   │   │   ├── sprint_results.ts  # Sprint finish + SQ1/SQ2/SQ3 times + sq sector times
│   │   │   ├── sprint_lap_times.ts# Per-lap sprint data
│   │   │   ├── driver_season_stats.ts  # Includes sprint aggregates
│   │   │   ├── team_season_stats.ts
│   │   │   ├── race_predictions.ts
│   │   │   ├── driver_prediction_features.ts  # weighted-v4: features JSONB (value + contribution per feature)
│   │   │   ├── driver_sprint_features.ts  # sprint-v3: features JSONB like the GP (sprint-v2's *_score columns legacy)
│   │   │   ├── pre_quali_predictions.ts   # pre-quali-v1: a GP's forecast before qualifying, one row per driver of the previous race's lineup
│   │   │   ├── prediction_accuracy.ts     # One precomputed SeasonAccuracy payload per season, written by the ETL
│   │   │   ├── fp2_long_run_times.ts      # FP2 per-driver long-run stint data (FP1 fallback on sprint weekends)
│   │   │   ├── sprint_predictions.ts      # Sprint predicted winner
│   │   │   ├── data_quality_runs.ts       # One row per data-quality audit run (summary JSON)
│   │   │   └── data_quality_issues.ts     # Per-run audit issues (table, check, severity, resolved)
│   │   ├── migrate.ts             # Applies drizzle/migrations SQL in order (db:migrate, test:db:up); tolerates already-applied objects
│   │   └── seed.ts                # Seeds static circuit data (track category, image paths) + seasons
│   └── modules/                   # Feature modules (service / controller / module)
│       ├── races/
│       │   ├── races.service.ts   # DB queries: race list, race detail (results, qualifying, lap summaries)
│       │   ├── long-runs.service.ts # findLongRuns(): each driver's best practice long run + gap to fastest
│       │   ├── races.controller.ts# Parses context, calls service, returns JSON
│       │   └── races.module.ts    # GET /, /:id, /:id/long-runs
│       ├── circuits/              # Mounted at /api/races ahead of races' /:id (URLs predate the module)
│       │   ├── circuits.service.ts        # Circuit list, circuit details (history, eras, stats, outline), circuit telemetry (pole lap)
│       │   ├── circuit-era.helpers.ts     # Pure era bucketing: Era/EraMap/ERAS, aggregateEraWins(), buildDominanceByEra()
│       │   ├── circuit-stats.helpers.ts   # Pure per-response stats: buildCircuitHistory(), computeQualifyingImpactStats/WeatherStats/SafetyCarStats(), pickFastestLap()
│       │   ├── circuit-headshots.helpers.ts # backfillDriverHeadshots(): the one DB-reading enrichment (latest driver profiles into per-era win entries; no writes)
│       │   ├── track-outline.helpers.ts   # buildOutlinePath(): pole-lap x/y telemetry → closed SVG path for the circuit outline
│       │   ├── track-profile.helpers.ts   # trackProfile(), thinTrace(): track character from one real qualifying lap
│       │   ├── circuits.controller.ts
│       │   └── circuits.module.ts         # GET /circuits, /circuit/:circuitKey, /circuit/:circuitKey/telemetry
│       ├── race-events/           # OpenF1-sourced race data, separate from races/ to keep its controller under budget
│       │   ├── openf1.mappers.ts         # toRaceControlMessage(), toRaceOvertake(), toTeamRadioClip()
│       │   ├── race-events.service.ts    # getRaceControlMessages(), getOvertakes(), getTeamRadio(): per session_type
│       │   ├── race-events.controller.ts # three raceRoute declarations (race control, overtakes, team radio)
│       │   └── race-events.module.ts     # GET /:id/race-control, /:id/overtakes, /:id/team-radio (mounted at /api/races)
│       ├── strategy/              # Mounted at /api/races
│       │   ├── strategy.service.ts    # findStrategy(): OpenF1 stints + pit stops per driver; derives stints from lap times when OpenF1 has none
│       │   ├── strategy-insights.service.ts # findInsights(): session laps, traces, stops and race control → degradation + pit battles
│       │   ├── degradation.helpers.ts # teamDegradation(): fuel-corrected wear per team × compound (stints from lap − tyre age)
│       │   ├── pit-battles.helpers.ts # findPitBattles(): undercut/overcut/held/SC-assisted pairs; neutralisedLaps() from race control
│       │   ├── strategy.controller.ts
│       │   └── strategy.module.ts     # GET /:id/strategy, /:id/strategy-insights
│       ├── race-story/            # Mounted at /api/races
│       │   ├── race-story.service.ts  # findRaceStory(): lap traces in finishing order, battles, minute-by-minute weather
│       │   ├── recap.service.ts       # findRecap(): home "last race" card: winner, model pick + hit, fastest stop, longest battle
│       │   ├── race-story.controller.ts
│       │   └── race-story.module.ts   # GET /:id/race-story, /:id/recap
│       ├── telemetry/             # Mounted at /api/races
│       │   ├── telemetry.service.ts   # findComparison(): who has a Q/SQ telemetry lap, then samples for the two chosen drivers only
│       │   ├── telemetry.controller.ts
│       │   └── telemetry.module.ts    # GET /:id/telemetry
│       ├── drivers/
│       │   ├── drivers.service.ts # Driver list, standings, detail, career stats
│       │   ├── racecraft.service.ts       # findRacecraft(): GP overtakes made/suffered/net per driver for a season (2023+)
│       │   ├── teammate-battle.service.ts # findBattle(): quali/race/points head-to-head + race-by-race list vs the team-mate
│       │   ├── qualifying-gap.helpers.ts  # qualifyingGapMs() (deepest shared Q session), median(): teammate quali gap
│       │   ├── classification.helpers.ts  # isClassifiedFinish(): DSQ/DNS count as non-finishes (ADR 0002, mirrors compute_season_stats.py)
│       │   ├── drivers.controller.ts
│       │   └── drivers.module.ts  # GET /standings, /racecraft, /, /:id/career, /:id/history (HistoryController), /:id/teammate-battle, /:id
│       ├── teams/
│       │   ├── teams.service.ts   # Team list, standings, detail, career stats, pit-crew rankings, one team's pit stops
│       │   ├── teams.controller.ts
│       │   └── teams.module.ts    # GET /standings, /pit-stops, /, /:id/career, /:id/pit-stops, /:id/history (HistoryController), /:id
│       ├── predictions/
│       │   ├── predictions.service.ts # Upcoming (date-guarded), by race, history (incl. sprint), precomputed accuracy-by-season, accuracy breakdowns, standings, model-info
│       │   ├── accuracy-breakdowns.helpers.ts # buildAccuracyBreakdowns(): circuit / pick-team / pick-grid-slot hit rate + Brier, tiny samples suppressed
│       │   ├── prediction-history.helpers.ts # buildHistoryItems(), buildWinnerMap(), buildProbPosMaps(), mergeHistoryByDateDesc()
│       │   ├── intel-standings.helpers.ts # aggregateSeasonScores() (per-person average raw score + win probability) + buildIntelStandingRows() (rank + min-max normalise + sprint totals) for findIntelStandings()
│       │   ├── title-odds.service.ts  # findTitleOdds(): latest round's driver/team title odds + per-round history for charting; GP finish counts for countback
│       │   ├── pre-quali.service.ts   # PreQualiService.findUpcoming(): the next race still before qualifying with its forecast
│       │   ├── predictions.controller.ts
│       │   └── predictions.module.ts  # GET /model-info, /upcoming, /pre-quali/upcoming, /history, /accuracy, /accuracy/breakdowns, /standings, /title-odds, /race/:raceId
│       ├── sprint/
│       │   ├── sprint.service.ts  # Sprint prediction (upcoming/by race) + sprint detail: results, SQ grid, lap summaries
│       │   ├── sprint.controller.ts
│       │   └── sprint.module.ts   # GET /upcoming, /race/:raceId, /race/:raceId/detail
│       ├── history/               # F1DB all-time history (mounted at /api/history; driver/team history routes live on those modules)
│       │   ├── history.service.ts     # findRecords/Milestones/Lineages: the all-time record screens
│       │   ├── history-career.service.ts # one career read: driver/constructor stats + profile (core link, seasons, lineage) for both history routes
│       │   ├── on-this-day.service.ts # findOnThisDay(): completed races on a month-day (or the nearest one that has any)
│       │   ├── history.helpers.ts     # Pure: buildCoreLinks() (F1DB → core page ids, active flag), nearestMonthDay() (wraps New Year), buildChases() (best active driver per record), groupLineages()
│       │   ├── history.controller.ts  # Also serves /api/drivers/:id/history + /api/teams/:id/history; validates date=MM-DD
│       │   ├── history-profile.controller.ts # All-time driver/constructor profile routes (GET /drivers/:slug, /constructors/:slug)
│       │   └── history.module.ts      # GET /records, /milestones, /lineages, /on-this-day
│       ├── race-page/
│       │   ├── session-page.service.ts # findPage(): one page shape for GP + sprint: results, the session's grid, trimmed prediction, long runs, event feeds, circuit history
│       │   ├── race-page.controller.ts # raceRoute(session) → 404 for a sprint page on a conventional weekend
│       │   └── race-page.module.ts   # GET /api/races/:id/page
│       ├── home/
│       │   └── home.ts            # One file: GET /api/home, the dashboard composed from the season, races, prediction, pre-quali, standings, title odds, history and last-race recap/detail services (one site→API hop)
│       ├── seasons/
│       │   ├── seasons.service.ts # findAllSeasons(): year, raceCount, completedCount (shared with the dashboard)
│       │   └── seasons.ts         # One file: GET /, season list. Too small for a controller/module split
│       ├── search/
│       │   └── search.ts          # One file: GET /, unique drivers/teams/circuits + every race with its winner
│       ├── status/
│       │   ├── status.ts          # GET /api/status: public coverage/freshness, 6 h cache, no auth
│       │   └── status.service.ts  # findStatus(): per-season coverage counts, last completed race, latest stats write
│       └── quality/
│           └── quality.ts         # One file: GET /, latest data-quality report (dev-only, no write path);
│                                   #   exports castSeverity() for its own test
├── drizzle/
│   └── migrations/                # Generated SQL migration files + Drizzle metadata
│       ├── 0000_glamorous_galactus.sql … 0033_pre_quali_predictions.sql  # 34 migrations: initial schema, sprint,
│       │                                #   circuits, data quality, OpenF1, stints/pit stops, title odds, race story,
│       │                                #   weather traces, qualifying telemetry, F1DB history, per-person drivers,
│       │                                #   weighted-v4 (v3 score columns dropped, features JSONB), podium probability,
│       │                                #   sprint-v3 features JSONB (v2 score columns nullable), pre-quali forecasts
│       └── meta/                        # Drizzle migration metadata (_journal.json, snapshots)
├── scripts/check-coverage.ts      # Parses coverage/lcov.info and fails when src/ line coverage is below 50%
├── scripts/generate-openapi.ts    # Builds openapi.json from the live Hono route table
├── tests/
│   ├── unit/                      # bun test: mirrors src/, one *.test.ts per file
│   │   ├── modules/
│   │   │   ├── circuits/          # circuit-era + circuit-stats helpers, track-outline (viewBox, y flip), track-profile (throttle, braking, corners, thinTrace)
│   │   │   ├── drivers/           # classification (finishes vs DNF/DSQ/DNS), qualifying-gap (deepest shared session, median)
│   │   │   ├── history/           # history.helpers (buildCoreLinks, nearestMonthDay, buildChases, groupLineages)
│   │   │   ├── predictions/       # accuracy, accuracy-breakdowns, calibration (hand-computed scores), prediction-history, intel-standings helpers
│   │   │   ├── race-events/       # openf1.mappers (race control, overtakes, team radio)
│   │   │   └── quality/quality.test.ts # castSeverity()
│   │   ├── common/                # mappers, standings, feature-manifest, cache (write windows), edge-cache (stale-if-error), snapshot-store, id-guard, identity (golden cases from docs/identity-cases.json),
│   │   │                          #   query-params (canonical keys; every GET route declares its params; hand-written handlers read only declared ones)
│   │   └── lint/anti-slop-rules.test.ts # RuleTester cases for every tools/eslint-plugin-f1 rule
│   ├── integration/                # bun test: real Hono `app.request()` against a LOCAL Postgres (docker-compose.test.yml behind
│   │   │                           #   a Neon HTTP proxy; `bun run test:db:up`, config in .env.test): never Neon
│   │   ├── races/races.test.ts     # list/filter/detail/circuit-history joins
│   │   ├── races/long-runs.test.ts # best long run per driver + gap to fastest
│   │   ├── circuits/circuit-outline.test.ts # circuit outline from the latest stored pole lap; none without telemetry
│   │   ├── circuits/circuit-telemetry.test.ts # pole lap preferred over a faster non-pole lap; null without telemetry
│   │   ├── race-events/race-events.test.ts # race-control message + overtakes + team-radio lists, ordering, 404
│   │   ├── race-events/race-events-sessions.test.ts # ?session=sprint returns only sprint rows
│   │   ├── strategy/strategy.test.ts   # stints + stops in finishing order, lap-time-derived fallback, sprint session
│   │   ├── strategy/strategy-insights.test.ts # fuel-corrected wear per team, too-short stints left out, an undercut, SC-assisted sprint swap, empty race
│   │   ├── race-story/race-story.test.ts # traces in finishing order, named battles, weather °C, short cache when not backfilled
│   │   ├── telemetry/telemetry.test.ts # lists everyone with telemetry, samples only for the two requested / two fastest
│   │   ├── hub/hub.test.ts         # race recap (winner, model pick, fastest stop, longest battle) + on-this-day races
│   │   ├── history/history.test.ts # leaders w/ flags + active, strike-rate min starts, chases, milestones, lineages, on-this-day fallback
│   │   ├── edge-cache/edge-cache.test.ts # edge hits skip the DB; caches public 404; never caches non-public/5xx; per-request CORS origin; padded/reordered params share a copy
│   │   ├── snapshot-store/snapshot-store.test.ts # completed race answered from R2 without the DB; lapsed 200 copy while Neon is down (404 never masks 5xx); route public 404 stored; 5xx never stored; per-request CORS origin
│   │   ├── health/health.test.ts   # /api/health without the DB, /api/health/db, dev-only routes 404 in production, API robots.txt
│   │   ├── drivers/drivers.test.ts # list/filter/standings/detail
│   │   ├── drivers/career.test.ts  # career + search link a person's seasons across name variants
│   │   ├── drivers/racecraft.test.ts   # net GP overtakes ranking, sprint passes excluded
│   │   ├── drivers/teammate-battle.test.ts # head-to-head scores + race-by-race list with quali gap
│   │   ├── teams/teams.test.ts     # list/standings/detail
│   │   ├── teams/pit-stops.test.ts # crews ranked by median stationary time, stops without one ignored
│   │   ├── teams/team-pit-stops.test.ts # one team's timed GP stops, in round and lap order
│   │   ├── seasons/seasons.test.ts # race and completed counts
│   │   ├── home/home.test.ts       # /api/home: active year, last/next race, recap/detail, standings in one answer
│   │   ├── payload-budgets/payload-budgets.test.ts # full-grid strategy/insights/story/telemetry under their E2 byte ceilings
│   │   ├── query-counts/query-counts.test.ts # Neon HTTP round trips per route: drivers/teams 1, standings 2, telemetry 3 (was 4)
│   │   ├── race-page/race-page.test.ts # /races/:id/page: trimmed prediction, events, circuit history, normalised sprint results + SQ grid, 404s
│   │   ├── search/search.test.ts   # cross-season dedup
│   │   ├── predictions/predictions.test.ts # upcoming/by-id/history/standings/accuracy/breakdowns/model-info, pre-quali upcoming + preQualiProbability
│   │   ├── predictions/title-odds.test.ts  # latest-round odds ranked + history, expected-points tiebreak, finish counts
│   │   ├── sprint/sprint.test.ts   # upcoming/by-id/detail, conventional-race guard
│   │   ├── session-kind/           # predictions + lap summaries asserted the same way for GP and sprint (pit/null laps excluded)
│   │   ├── route/route.test.ts     # 400 on bad id/year/session, 404, Cache-Control from the row's own season not ?year=
│   │   ├── schema/foreign-key-indexes.test.ts # every FK has a leading index or a documented exemption; stale exemptions fail
│   │   └── teams/career.test.ts    # a team's career follows its constructor across rebrands
│   └── support/
│       ├── app/request.ts          # apiRequest(): in-process app.request() with TEST_DATABASE_URL env
│       ├── cache/fake-edge-cache.ts # FakeEdgeCache: in-memory Cache API (match/put), no expiry
│       ├── cache/fake-snapshot-bucket.ts # FakeSnapshotBucket: in-memory R2 bucket (get/put + customMetadata), can be set failing
│       ├── db/test-db.ts           # getTestDb()/truncateAll(): refuses *.neon.tech hosts and TEST_DATABASE_URL === DATABASE_URL
│       └── factories/              # one insert helper per table (preQualiPrediction.factory for the forecast), FK chain: season → team/circuit → driver → race → results
│                                   #   (+ prediction/sprint features, sprint lap times, OpenF1 events, stints/pit stops, race story, telemetry, title odds, history)
├── eslint.config.js               # Flat config: tiered `max-lines` (controller 80 / module 50 / service+helpers 200 / common 150 / default 150; schema+seed+types.ts+tests off),
│                                  #   anti-slop rules, no-console (allows console.error), no TCP driver imports; run via `bun run lint`
├── eslint.typecheck.config.js     # Type-aware pass (`bun run lint:types`): floating/misused promises, unnecessary/object-literal assertions
├── wrangler.toml                  # CF Workers config (name `f1-prediction-platform-api`): keep_vars = true, custom domain f1-api.gorkemkaryol.dev, workers.dev off, R2 binding SNAPSHOTS (f1-api-snapshots), SNAPSHOT_VERSION (in every cache key)
│                                  #   plus workers_dev = true, ENVIRONMENT var
├── drizzle.config.ts              # schema: src/db/schema, out: drizzle/migrations
├── tsconfig.json                  # CF Workers target over src/ + tests/: excludes the Node-only seed.ts (drizzle.config.ts isn't included)
├── tsconfig.node.json             # Node target for drizzle.config.ts + seed.ts (@types/node)
├── .env.example                   # DATABASE_URL (local dev: docker-compose.dev.yml proxy + NEON_FETCH_ENDPOINT) + R2 vars
├── .env.test                      # Committed: TEST_DATABASE_URL + NEON_FETCH_ENDPOINT for the local docker proxy
├── README.md                      # Short API readme: stack, local dev, env vars
└── package.json                   # dev / deploy / typecheck / lint / lint:types / test / test:unit / test:integration / test:db:up|down / db:* scripts
```

### Module Pattern

Each module follows the same three-file pattern:

| File | Responsibility |
|------|---------------|
| `*.service.ts` | Drizzle queries, no Hono context, returns typed data |
| `*.controller.ts` | Reads `c.req.query`/`c.req.param`, calls service, returns `c.json()` |
| `*.module.ts` | Creates Hono sub-router, wires routes to controller handlers |

A module with a second query area adds another `*.service.ts` beside the first (e.g. `drivers/racecraft.service.ts`,
`predictions/title-odds.service.ts`) under the same controller. `seasons`, `search`, `quality` are single files.

### Routes

| Method | Path | Query params |
|--------|------|-------------|
| GET | `/api/health` | - (never touches the DB) |
| GET | `/api/health/db` | - |
| GET | `/api/seasons` | - |
| GET | `/api/home` | - (the dashboard in one composed answer) |
| GET | `/api/search` | - |
| GET | `/api/status` | - (public coverage/freshness) |
| GET | `/api/quality` | `year` (dev-only report) |
| GET | `/api/races` | `year`, `status` |
| GET | `/api/races/circuits` | - |
| GET | `/api/races/circuit/:circuitKey` | - |
| GET | `/api/races/circuit/:circuitKey/telemetry` | - |
| GET | `/api/races/:id` | - |
| GET | `/api/races/:id/long-runs` | - |
| GET | `/api/races/:id/page` | `session` (the race page's results, prediction, events and circuit history in one answer) |
| GET | `/api/races/:id/race-control` | `session` (`race`\|`sprint`) |
| GET | `/api/races/:id/overtakes` | `session` |
| GET | `/api/races/:id/team-radio` | `session` |
| GET | `/api/races/:id/strategy` | `session` |
| GET | `/api/races/:id/strategy-insights` | `session` |
| GET | `/api/races/:id/race-story` | `session` |
| GET | `/api/races/:id/recap` | - |
| GET | `/api/races/:id/telemetry` | `session` (`Q`\|`SQ`, default `Q`), `a`, `b` (driver codes) |
| GET | `/api/drivers` | `year`, `team_id` |
| GET | `/api/drivers/standings` | `year` |
| GET | `/api/drivers/racecraft` | `year` |
| GET | `/api/drivers/:id` | `year` |
| GET | `/api/drivers/:id/career` | - |
| GET | `/api/drivers/:id/history` | - |
| GET | `/api/drivers/:id/teammate-battle` | `year` (cache lifetime only) |
| GET | `/api/teams` | `year` |
| GET | `/api/teams/standings` | `year` |
| GET | `/api/teams/pit-stops` | `year` |
| GET | `/api/teams/:id` | `year` |
| GET | `/api/teams/:id/career` | - |
| GET | `/api/teams/:id/pit-stops` | `year` (cache lifetime only) |
| GET | `/api/teams/:id/history` | - |
| GET | `/api/predictions/model-info` | - |
| GET | `/api/predictions/upcoming` | - |
| GET | `/api/predictions/history` | `year` |
| GET | `/api/predictions/accuracy` | - |
| GET | `/api/predictions/standings` | `year` |
| GET | `/api/predictions/title-odds` | `year` |
| GET | `/api/predictions/race/:raceId` | - |
| GET | `/api/sprint/upcoming` | - |
| GET | `/api/sprint/race/:raceId` | - |
| GET | `/api/sprint/race/:raceId/detail` | - |
| GET | `/api/history/records` | - |
| GET | `/api/history/milestones` | - |
| GET | `/api/history/lineages` | - |
| GET | `/api/history/on-this-day` | `date` (`MM-DD`, required) |

---

## Frontend (`apps/web/`)

Astro SSR with Cloudflare adapter. All data fetching is server-side in Astro frontmatter: the only client-side
fetches are `GlobalSearch`, `DriverCompareTool`, `TeamCompareTool` (see AGENTS.md §3).

```
apps/web/
├── src/
│   ├── content/
│   │   └── config.ts              # Astro Content Layer: docs collection via glob('../../docs'), excluding adr/ + plans/
│   ├── pages/                     # File-based routes
│   │   ├── index.astro            # Home: season progress strip + next race, last race (Recap), championship blocks
│   │   ├── prediction.astro       # Tabs: Upcoming (GP + sprint panels, model ratings) · Scorecard (history, calibration, Brier, breakdowns); loads via loadPredictionHubData
│   │   ├── prediction/[id].astro  # Historical GP prediction: contribution breakdown, radar compare, what-if lab
│   │   ├── 404.astro              # Interactive race-control hero, search, popular pages, noindex (status 404)
│   │   ├── 500.astro              # Interactive race-control hero, retry, report, popular pages, noindex (status 500)
│   │   ├── error-probe.astro      # Dev-only page that throws, so e2e proves the 500 path (404 outside DEV)
│   │   ├── boxbox.astro           # Hidden route /boxbox: box-box radio corner (noindex, not in sitemap)
│   │   ├── undercut.astro         # Hidden route /undercut: undercut radio corner (noindex, not in sitemap)
│   │   ├── drs.astro              # Hidden route /drs: DRS radio corner (noindex, not in sitemap)
│   │   ├── health-quality.astro   # Dev-only data-quality dashboard (404-guarded outside DEV)
│   │   ├── status.astro           # Public /status: freshness, season coverage, known gaps (noindex; 503 fallback)
│   │   ├── offline.astro          # Prerendered offline fallback; links the last cached race
│   │   ├── privacy.astro          # Public /privacy: honest/funny no-tracking privacy + browser storage disclosure page (legal audit checks it)
│   │   ├── history.astro          # /history: tabs Records · Milestones · On this day · Lineage (F1DB); current-grid legend under the subtitle
│   │   ├── history/drivers/[f1dbId].astro # All-time driver: totals, firsts, 1980+ seasons/team links, core round-trip
│   │   ├── history/constructors/[f1dbId].astro # All-time constructor: totals, chassis/engine seasons, lineage, core link
│   │   ├── search-docs.json.ts    # Prerendered docs index (title/description/slug) for the search palette
│   │   ├── docs-index.json.ts     # Prerendered headings index for in-docs search (slug/title/heading/anchor/depth)
│   │   ├── calendar.ics.ts        # Subscribable iCalendar feed: this + next season's SQ/sprint/qualifying/race sessions (503, never empty, when the season can't be read)
│   │   ├── sitemap-dynamic.xml.ts # Detail pages (season's races, predictions, drivers, teams + all circuits) the build-time sitemap can't see
│   │   ├── compare/
│   │   │   ├── drivers.astro      # /compare/drivers: driver head-to-head comparison tool
│   │   │   ├── teams.astro        # /compare/teams: team head-to-head comparison tool
│   │   │   └── circuits.astro     # /compare/circuits: circuit stats/winners comparison, URL-backed pair
│   │   ├── docs/
│   │   │   ├── index.astro        # Docs index: card grid of all docs
│   │   │   └── [slug].astro       # Individual doc page: all-docs sidebar, content, on-this-page rail
│   │   ├── circuits/
│   │   │   ├── index.astro        # Circuits directory: tabs This season · All circuits (filters/sorting)
│   │   │   └── [key].astro        # Circuit detail: tabs Overview · Winners · Dominance · Telemetry; weather forecast
│   │   ├── races/
│   │   │   ├── index.astro        # Race calendar: sprint-aware cards
│   │   │   └── [id]/
│   │   │       ├── index.astro    # GP detail: results, qualifying, long runs, laps, strategy, incidents, overtakes, team radio, circuit;
│   │   │       │                  #   links to race story + telemetry once completed
│   │   │       ├── sprint.astro   # Sprint detail: same tab set over the sprint session (SQ grid, sprint laps, conditions)
│   │   │       ├── race-story.astro # Gap-to-leader + position charts, battles, session weather (`?session=sprint` for the sprint)
│   │   │       └── telemetry.astro  # Two drivers' fastest Q/SQ laps: speed/delta traces, mini-sector dominance map (plain GET form)
│   │   ├── prediction/
│   │   │   └── sprint/
│   │   │       └── [id].astro     # Sprint prediction detail: same feature set as GP, sprint model (8 weights)
│   │   ├── drivers/
│   │   │   ├── index.astro        # Tabs: Standings · Title fight · Racecraft
│   │   │   └── [id].astro         # Driver profile: tabs This season · Teammate battle · Career (F1DB card + seasons) · Model
│   │   └── teams/
│   │       ├── index.astro        # Tabs: Standings · Title odds · Pit crews
│   │       └── [id].astro         # Team profile: tabs This season · Pit crew · History
│   ├── layouts/
│   │   └── BaseLayout.astro       # Shared layout: skip link + route announcer, Sidebar + MobileNav, slot, Footer, GlobalSearch; applies the sidebar/theme cookies in head scripts (pages are cached cookie-free); localiseTimes() on astro:page-load
│   ├── components/                # Generic, cross-feature only: domain UI lives in features/
│   │   ├── layout/
│   │   │   ├── Sidebar.astro      # Desktop collapsible sidebar: search, Season/Explore groups, docs, collapse toggle
│   │   │   ├── MobileNav.astro    # Mobile top bar + modal drawer: grouped list, inert background, focus trap + restore
│   │   │   ├── NavGroups.astro    # The grouped destination list both Sidebar and MobileNav render
│   │   │   ├── SiteLogo.astro     # Brand mark SVG
│   │   │   ├── ThemeToggle.astro  # Sidebar/mobile light-dark switch (icons+label via data-theme CSS)
│   │   │   ├── ThemeCar.astro     # Hidden car layer the theme view transition lifts above the page snapshots
│   │   │   ├── navLinks.ts        # buildNavGroups() + buildNavUtilities(isDev) + activeDestination(): nav model
│   │   │   └── Footer.astro       # Shared footer
│   │   ├── page/                  # Page chrome
│   │   │   ├── PageHeader.astro       # Kicker + h1 + subtitle; "aside" slot holds the season picker
│   │   │   ├── PageTabs.astro         # Server-rendered link tabs (?tab=, or a route href per tab)
│   │   │   ├── TabIntro.astro         # Tab lead line + term legend (replaces footnote paragraphs under tables)
│   │   │   ├── SectionKicker.astro    # "./label" section heading with optional link
│   │   │   ├── EmptyState.astro       # Bordered "nothing here yet" / error message
│   │   │   ├── ErrorState.astro       # Shared 404/500 race-control hero: car, click-to-rev, action slot
│   │   │   ├── ErrorCar.astro         # Purple F1 car SVG for the error scene
│   │   │   ├── errorScene.ts          # Error hero: pointer steering + click-to-rev car; 404 clicks spin the car and cycle DNF lines
│   │   │   ├── HiddenCorner.astro     # Hidden route frame /boxbox /undercut /drs: radio toast on arrival + replay radio, back to grid
│   │   │   ├── PopularPages.astro     # "Pit lane" quick links shared by 404 and 500
│   │   │   ├── YearSelect.astro       # Year selector; hrefFor (seasonTabHref) or extraParams keeps tab/filter on year change
│   │   │   └── YearSelectLinks.astro  # Year selector using anchor links; keyboard menu (Escape/arrows/Home/End) from lib/yearSelectMenu.ts
│   │   ├── data/                  # Data display
│   │   │   ├── DataList.astro / DataRow.astro  # Standings-style row list with table roles (rows/cells) for a11y + tests
│   │   │   ├── LocalTime.astro        # <time data-local-time>: UTC text (labelled) from the server, the visitor's zone after BaseLayout's script
│   │   │   ├── RankCell.astro         # Rank cell: trophy for P1, highlighted top N
│   │   │   ├── StatTiles.astro        # Grid of label/value stat tiles
│   │   │   ├── HeadToHead.astro       # Two-side head-to-head bar rows (driver teammate tab, team page)
│   │   │   ├── headToHead.ts          # HeadToHeadRow type, importable by .ts loaders
│   │   │   ├── ShareButton.astro      # Share trigger (race, sprint, prediction, driver, team): opens the global share dialog
│   │   │   ├── ShareDialog.astro      # Global share modal: URL, WhatsApp, X, email, copy link
│   │   │   ├── shareDialog.ts         # shareLinks(), openShareDialog(), copy + delegated trigger handlers
│   │   │   ├── ExportButtons.astro    # CSV/JSON export buttons + the per-table payload (one delegated listener)
│   │   │   ├── exportTable.ts         # escapeCsv()/toCsv() (RFC 4180) + toJson() (visible labels) + download
│   │   │   ├── LineChart.astro        # Plain SVG multi-series line chart: ticks, end labels, dashes, <desc>; optional legend/tooltip/playhead
│   │   │   ├── chartScale.ts          # linearScale(), niceTicks(): d3-style scales for the plain-SVG charts
│   │   │   ├── lineChartInteractive.ts # Series toggles, hover tooltip, playhead on race-story-lap, playbackSummary()
│   │   │   ├── chartText.ts           # lineDashes() (repeated colour → dash pattern) + lineChartSummary() (last values, for <desc>)
│   │   │   └── labelLayout.ts         # spreadLabels(): nudge end-of-line chart labels apart without reordering
│   │   ├── identity/
│   │   │   ├── DriverAvatar.astro     # Square driver photo: 64/160 srcset from the R2 mirror, width/height, decoding, number-tile fallback (onerror removes the img)
│   │   │   └── DriverIdentity.astro / TeamIdentity.astro  # Headshot/logo + linked name cell inside a DataRow
│   │   └── ui/                    # Shadcn/ui primitives + generic widgets
│   │       ├── table.tsx          # Shadcn table primitives: TableHead scope=col, TableRowHead scope=row
│   │       ├── search-select.tsx  # ARIA combobox autocomplete (text or entity-card trigger): arrows/Home/End/Enter/Escape, active option; shared by all compare tools
│   │       ├── Dialog.astro       # Reusable native <dialog> shell with a global open/close script
│   │       └── dialog.ts         # openDialog() + delegated open/close/backdrop handlers
│   ├── features/
│   │   ├── legal/                    # LEGAL_CONTROLLER: operator identity, contact email and privacy-page updated date (controller.ts)
│   │   ├── predictions/              # Shared prediction UI: GP + sprint pages compose these (accent prop)
│   │   │   ├── types.ts               # PredictionAccent, GP_ACCENT/SPRINT_ACCENT, PredictionPageKind, view-model interfaces
│   │   │   ├── buildPredictionPageData.ts  # buildPredictionPageData(kind, raceId): the fetch/winner-pick/
│   │   │   │                          #   view-model assembly both prediction/[id].astro and prediction/sprint/[id].astro
│   │   │   │                          #   call; returns facts + a slim PREDICTION_BEHAVIOUR axis (fetchers, weights, meta, date field)
│   │   │   ├── loadPredictionHubData.ts # one fetch/assembly for /prediction: tabs, season, panels (sprint → GP → pre-quali), standings, history, accuracy
│   │   │   ├── currentForecast.ts      # currentForecast(): Prediction vs pre-quali for one Race; forecastDrivers(): the page's ForecastDriver rows
│   │   │   ├── predictionCopy.ts       # PREDICTION_COPY[kind]: all GP-vs-sprint wording (titles, kicker, labels, headings, blurbs); the views own it
│   │   │   ├── calibration.ts          # combineCalibration(): sums the API's per-season bins into one all-seasons chart
│   │   │   └── components/
│   │   │       ├── PredictionPageBody.astro        # Full page body (header→banner→table→radar→WhatIfLab); both
│   │   │       │                                   #   [id].astro routes reduce to a fetch + <PredictionPageBody data={data} copy={copy} />
│   │   │       ├── ConfidenceBadge.astro           # LOCK / LIKELY / TOSS-UP badge from the P1−P2 win-probability gap
│   │   │       ├── PredictionHeader.astro          # Round kicker + title + ConfidenceBadge + circuit/model lines
│   │   │       ├── PredictionOutcomeBanner.astro   # Predicted → actual winner banner
│   │   │       ├── ContributionBar.astro           # "why {CODE}": stacked bar of each feature's share of the driver's edge over the field
│   │   │       ├── PredictionDriverTable.astro     # Full ranked driver table (accent via scoped <style define:vars>)
│   │   │       ├── DriverRadarCompare.astro        # 2-driver radar; two labelled native selects redraw it from a JSON payload node
│   │   │       ├── ModelWeightsGrid.astro          # Feature-weight grid (rendered xl + mobile per page)
│   │   │       ├── ModelRatingsTable.astro         # /prediction: season-average model rating per driver
│   │   │       ├── WhatIfLab.astro                 # Re-weight sliders scale each feature's term; whatIfProbabilities() in-browser
│   │   │       ├── Scorecard.astro                 # Scorecard tab: hit rates, season GP Brier, best call/worst miss/streak, race by race, seasons
│   │   │       ├── AccuracyBreakdowns.astro        # Circuit / pick-team / pick-grid-slot hit rate + Brier, tiny samples hidden
│   │   │       ├── CalibrationDrift.astro          # Warns when live Brier/log loss drifts past the served backtest baseline
│   │   │       ├── CalibrationChart.astro          # Whole-field predicted vs actual win rate (every season, GP) + perfect-calibration diagonal
│   │   │       ├── ForecastScores.astro            # Per-season GP Brier + log loss next to the pole and equal-chances baselines
│   │   │       └── UpcomingPredictionPanel.astro   # /prediction hero panel (GP + sprint share it)
│   │   ├── races/
│   │   │   ├── loadRacePageData.ts    # loadRacePageData(kind, id, { now, tab }): one /races/:id/page read; resolves the ?tab= panel
│   │   │   ├── raceSessionBehaviour.ts # GP vs sprint descriptor: session, status rules, visible tabs, labels, accent
│   │   │   ├── raceTabs.ts            # initRaceCountdown() (shared ticker) + initRaceTabs(): tabs + observer cleanup on swap
│   │   │   ├── raceEventDisplay.ts    # timeOf(), dotColor(): shared by the three Race Event list components
│   │   │   ├── raceCalendarFeed.ts    # raceCalendarEvents() (stable UID per race + session) + buildRaceCalendar(): the /calendar.ics feed
│   │   │   ├── calendar.ts            # calendarEntries() (sprint weekends → two entries, filter, sort), calendarQuery(), calendarSummary()
│   │   │   ├── loadRaceEvents.ts      # RaceEvents type + raceEventTabs(): which event tabs the page shows
│   │   │   ├── raceView.ts            # GP/sprint page view logic: predicted podium, winner, fastest lap, conditions, year links, SQ grid
│   │   │   ├── gridPenalties.ts       # gridDrops(): grid drops vs qualifying (pit-lane start = grid 0)
│   │   │   ├── weatherSpells.ts       # rainSpells(): contiguous rainfall minutes → spells
│   │   │   └── components/
│   │   │       ├── LapChart.astro         # Plain SVG lap time chart (no chart library)
│   │   │       ├── LongRunsTable.astro    # Long Runs tab (GP page): each driver's best practice long run, compound, gap to fastest
│   │   │       ├── CalendarSubscribe.astro # /races: webcal:// Subscribe + Google Calendar links to /calendar.ics
│   │   │       ├── CalendarRow.astro / CalendarCard.astro # /races: completed row, upcoming card (status badge + prediction links)
│   │   │       ├── RaceEventPanels.astro  # Strategy / Incidents / Overtakes / Team radio tab panels, shared by GP + sprint pages
│   │   │       ├── CircuitStatsGrid.astro # Circuit tab: laps, length, distance, corners, DRS, overtake rate (race or sprint distance)
│   │   │       ├── RaceTabs.astro / RaceTabPanel.astro # URL-backed tab links (server picks the panel; JS swaps locally) + route links for heavy analysis
│   │   │       ├── SessionSwitcher.astro  # Grand Prix ⇄ Sprint switch for a sprint weekend (overridable hrefs)
│   │   │       ├── StintChart.astro       # Strategy tab: SVG tyre-stint bars per driver, compound colours
│   │   │       ├── PitBattleList.astro    # Strategy tab: pit-window battles (undercut/overcut/covered, SC/VSC tagged)
│   │   │       ├── TyreDegradation.astro  # Strategy tab: a LineChart per compound (team lines) + team × compound ms/lap table
│   │   │       ├── PitStopTable.tsx       # Strategy tab: per-driver pit stops (RaceResultsTable conventions)
│   │   │       ├── BattleList.astro       # Race story: longest close battles (chaser, leader, laps, min gap)
│   │   │       ├── WeatherStrip.astro     # Race story: track/air temperature LineChart + rain spells
│   │   │       ├── RaceControlTimeline.astro # Flags/SC/VSC/incident log, ordered by session time
│   │   │       ├── OvertakesList.astro    # On-track overtakes list; resolves driver codes via a driverMap prop built from race results
│   │   │       ├── TeamRadioList.astro    # Team radio list: labelled play button + native range seek (aria-valuetext), error state; hidden <audio>
│   │   │       ├── RaceResultsTable.tsx   # Race results with team color dots; flColor prop for sprint (orange)
│   │   │       ├── QualifyingGrid.tsx     # Qualifying session grid; labelPrefix prop ("Q" or "SQ")
│   │   │       ├── RaceYearSelect.astro   # Year selector for race/sprint detail; variant="orange"|"purple", extraParams prop
│   │   │       ├── RaceHeroInfo.astro     # Hero left column: status badge, meta, weekend schedule strip, conditions, countdown (accent prop)
│   │   │       ├── RaceStoryPlayback.astro # Lap slider + running-order readout; drives both race-story chart playheads
│   │   │       ├── raceStoryPlayback.ts    # Playback model: lap → running order and the visible chart window
│   │   │       └── RacePredictionPanel.astro  # Hero right column: predicted winner + podium (accent prop)
│   │   ├── telemetry/
│   │   │   ├── telemetryCompare.ts    # lapDelta(), sectorBounds(), miniSectorWinners(): two resampled laps compared
│   │   │   ├── trackMap.ts            # projectTrack(): telemetry x/y → SVG points, aspect ratio preserved
│   │   │   └── components/
│   │   │       └── DominanceMap.astro # Track map coloured by which of two drivers won each mini-sector
│   │   ├── career/
│   │   │   └── loadCareerPageData.ts  # the driver/team frame: tab, career year, season links, one failure path; each page supplies fetches + path
│   │   ├── drivers/
│   │   │   ├── loadDriverPageData.ts  # loadDriverPageData(url, id): career frame + active tab's driver fetch
│   │   │   ├── legendQuotes.ts        # legendFor(fullName): hand-mapped legends' quotes for the avatar five-click egg
│   │   │   └── teammateTally.ts       # Per-driver podiums, retirements, averages, best finish over shared races
│   │   ├── drivers/components/
│   │   │   ├── TeammateBattleCard.astro # Teammate tab: quali gap tiles, head-to-head bars, race-by-race list
│   │   │   ├── DriverStatsGrid.tsx    # Driver season stats card grid
│   │   │   ├── RecentResultsTable.tsx # Compact recent results table
│   │   │   ├── DriverCareerTable.astro # Per-season career rows (Career tab)
│   │   │   └── ModelTrackRecord.astro # Races the model tipped this driver to win (Model tab)
│   │   ├── teams/
│   │   │   ├── loadTeamPageData.ts    # loadTeamPageData(url, id): career frame + active tab's team fetch, teammate head-to-head rows
│   │   │   ├── pitStopSummary.ts      # driverStopSummaries(): per-driver stop count, median, best
│   │   │   ├── teamHistory.ts         # mergeTeamHistory(): our seasons + F1DB chassis/power unit by year
│   │   │   └── components/
│   │   │       ├── TeamPitCrew.astro  # Pit crew tab: tiles, every-stop dot chart, per-driver split, all crews
│   │   │       ├── PitCrewRankingTable.astro # Crews ranked by median stationary time (/teams Pit crews tab + team Pit crew tab)
│   │   │       └── TeamHistoryTable.astro # History tab: one season-by-season table incl. chassis + power unit
│   │   ├── standings/
│   │   │   └── titleScenario.ts       # remainingWeekends(), weekendMaxPoints(), clinchOutlook() + clinchSentence(), rankWithCountback(), applyScenario(), scenarioOutcome(), isDreamScenario()
│   │   │   └── titleRace.ts           # buildTitleRace(): one model of remaining weekends, contention, alive field and clinch sentence; titleContention()
│   │   ├── standings/components/
│   │   │   ├── TitleWhatIf.tsx        # client:idle island: pick places for the rest of the season → who takes the title, where (props only)
│   │   │   ├── ClinchNote.astro       # "X clinches at Y by outscoring Z by N or more" line on both title tabs
│   │   │   ├── ShareBar.astro         # Percentage bar cell (title odds)
│   │   │   ├── DriverStandingsTable.astro / TeamStandingsTable.astro  # Standings tabs on /drivers, /teams
│   │   │   ├── TitleFight.astro       # /drivers Title fight: clinch sentence, odds table, mathematically-out flags, odds-over-season chart
│   │   │   ├── RacecraftTable.astro   # /drivers Racecraft: overtakes made/suffered/net
│   │   │   └── ConstructorTitleOdds.astro # /teams Title odds: clinch sentence, constructors' title probability + likely final points
│   │   ├── hub/                       # Home
│   │   │   ├── raceHighlights.ts      # Podium, pole, fastest lap, retirements from a race's results
│   │   │   ├── nextSession.ts         # nextSession(), weekendSessions(): done/next/upcoming session state for a race weekend
│   │   │   ├── seasonWrap.ts          # isSeasonComplete(), nextSeasonOf(): post-finale home card + next calendar lookup
│   │   │   ├── modelVerdict.ts        # The model's GP call for a race: pick, confidence, winner's rank, season tally
│   │   │   ├── loadNextRaceForecast.ts # Fri-Sun Open-Meteo days for the next race, labels from sessionLabelsForRace; null beyond 16 days or on any failure
│   │   │   ├── types.ts               # HomeFact
│   │   │   └── components/            # Home's blocks + header strip
│   │   │       ├── HomeBlock.astro    # Shared block frame: ./kicker heading (region name) + footer links
│   │   │       ├── HomeFacts.astro    # Compact label/value fact grid inside a block
│   │   │       ├── SeasonProgress.astro # Header strip: one segment per round, next round highlighted
│   │   │       ├── NextRaceBlock.astro # Countdown, weekend schedule (local times), weekend forecast, circuit facts, model top 3; later-season opener gets a season badge
│   │   │       ├── SeasonCompleteBlock.astro # Post-finale block: champions, 23/23 rounds, final round, next-season calendar
│   │   │       ├── LastRaceBlock.astro # Podium, race facts, model check, Recap lines
│   │   │       └── ChampionshipBlock.astro # Top 5 drivers + teams: points, gap, title odds
│   │   ├── history/                   # F1DB all-time history: /history + driver/team career tabs
│   │   │   ├── loadHistoryPageData.ts # loadHistoryPageData(url): open tab's fetch + leaderboard/record rows
│   │   │   ├── loadHistoryProfile.ts  # driver/constructor all-time profile fetch, missing/failed → null (404 page)
│   │   │   ├── types.ts               # Leaderboard / record tile view-model types
│   │   │   ├── historyView.ts         # Pure view helpers: bar widths, record holders, rate/chase summary, month-day
│   │   │   │                          #   parse/step/format, years-ago label, lineage timeline spans + totals + colours
│   │   │   ├── f1dbCountries.ts       # F1DB country id ('united-kingdom') → flag emoji / display name
│   │   │   └── components/
│   │   │       ├── RecordTile.astro       # Headline record tile: value, holder(s) with flag + active dot
│   │   │       ├── Leaderboard.astro      # Ranked list w/ bars, flags, active dot; top 5 shown + <details> expander
│   │   │       ├── RecordChases.astro     # How far the best active driver is from each record (progress bar)
│   │   │       ├── LineageTimeline.astro  # Lineage tab: team family timeline (member segments by year) + chain list
│   │   │       ├── OnThisDayList.astro    # On this day tab: prev/next date nav, nearest-date fallback, races with winners
│   │   │       ├── CareerCard.astro       # Driver Career tab: F1DB all-time totals + debut/first podium/pole/win
│   │   │       ├── ActiveBadge.astro      # "active" dot (compact) or badge for drivers on the current grid
│   │   │       └── F1dbCredit.astro       # CC-BY-4.0 F1DB attribution line
│   │   ├── circuits/
│   │   │   ├── components/
│   │   │   │   ├── CircuitsGrid.tsx      # React component for circuits grid (filters/sorting)
│   │   │   │   ├── CircuitOverview.astro # Overview tab: track card, key stats, model insights, forecast, safety car, weather split
│   │   │   │   ├── CircuitTrackCard.astro # Track photo with pole-lap outline fallback (+ broken-image script)
│   │   │   │   ├── WeatherForecast.tsx   # Weather forecast widget, server-rendered (no client directive) from the page's Open-Meteo fetch
│   │   │   │   ├── CircuitTelemetryProfile.astro # Telemetry tab: pole-lap tiles, speed trace, corners by apex speed
│   │   │   │   ├── CircuitWinningFacts.astro # Winners tab sidebar: fastest lap record + how races here are won
│   │   │   │   ├── CircuitWinnersTable.astro   # Recent-winners list for the circuit
│   │   │   │   └── DominanceCard.astro         # Era-filtered constructor/driver dominance + tab script
│   │   │   ├── circuitCoordinates.ts  # Track lat/lng for the race-week weather forecast
│   │   │   ├── circuitView.ts         # isRaceWeekCircuit() (forecast only for the next race's track), weatherSplit()
│   │   │   ├── winnerFacts.ts         # winnerFacts(): races, different winners, longest streak at a circuit
│   │   │   └── weather.ts             # Open-Meteo forecast fetch + ForecastDay type
│   │   ├── compare/
│   │   │   ├── components/
│   │   │   │   ├── DriverCompareTool.tsx  # Driver head-to-head comparison: entity-specific config over shared compare pieces
│   │   │   │   ├── CircuitCompareTool.tsx # Circuit pair via useCompareController + a key/id location adapter (?a=monza&b=spa): stats, winners, swap/share
│   │   │   │   ├── TeamCompareTool.tsx    # Team head-to-head comparison: entity-specific config over shared compare pieces
│   │   │   │   ├── CompareLayout.tsx      # Top bar with entity-card selectors, year/mode, swap/share + centered stats
│   │   │   │   ├── ComparisonRow.tsx      # Generic stat comparison bar; shared by Driver/TeamCompareTool
│   │   │   │   ├── CompareEntityCard.tsx  # Generic profile card (slot badge + avatar/logo + name + subtitle); shared by both tools
│   │   │   │   ├── CompareSlotBadge.tsx   # A/B side badge in the entity's colour
│   │   │   │   ├── CompareModeToggle.tsx  # Season/career mode switch
│   │   │   │   ├── CompareYearSelect.tsx  # Year selector variant for compare tools
│   │   │   │   └── CompareStatus.tsx      # Loading/error/empty-stats status display
│   │   │   ├── compareStats.ts        # aggregateCareerStats() + DEFAULT_COMPARE_YEAR: career stat aggregation
│   │   │   ├── driverCompareConfig.ts # seasonStatConfig + careerStatConfig: the driver stat rows
│   │   │   ├── teamCompareConfig.ts   # the team stat rows (championship points from the API's championshipPoints)
│   │   │   ├── compareReducer.ts      # Pure compareReducer(state, action, config): hydrate/year/selection/mode
│   │   │   │                          #   transitions + stale-request guarding; no React import, tested directly
│   │   │   ├── useCompareController.ts # Thin useReducer wiring over compareReducer.ts: URL sync via injectable
│   │   │   │                          #   locationAdapter, discriminated season/career `comparison` result
│   │   │   └── compareTabs.ts         # COMPARE_TABS: Drivers/Teams/Circuits route tabs shared by the compare pages
│   │   ├── docs/
│   │   │   ├── components/
│   │   │   │   ├── OnThisPage.astro   # Sticky right-rail TOC of a doc's h2 sections; scrollspy sets aria-current
│   │   │   │   ├── DocsSearch.astro   # Search input + results dropdown on the docs index and every doc
│   │   │   │   └── DocsCodeCopy.astro # Code-block Copy buttons + confirmation live region
│   │   │   ├── docsSearch.ts          # Fetches /docs-index.json on demand; filters headings, Enter/Escape
│   │   │   └── docsCopy.ts            # Wraps pre blocks, clipboard copy, label reset + status
│   │   └── search/
│   │       ├── components/
│   │       │   ├── GlobalSearch.tsx   # Modal palette shell: dialog/inert/focus trap + restore, filter pills, loading/error/retry, group composition
│   │       │   ├── SearchEntityGroups.tsx # Drivers/teams/circuits rows + races (name/year/round/winner)
│   │       │   ├── SearchPageGroups.tsx   # Recent selections, docs and the four history views
│   │       │   └── GlobalSearchLoader.astro # #global-search-root host (persisted) + binds the loader: no client:* directive
│   │       ├── loadGlobalSearch.ts    # Imports React/cmdk on first open; Cmd/Ctrl+K and open-global-search triggers
│   │       ├── searchEggs.ts          # matchSearchEgg(query): palette easter eggs (quotes, hidden route shortcuts, DOTD confetti)
│   │       ├── searchModel.ts         # SearchFilter/Selection/Doc types, HISTORY_LINKS, shared row class
│   │       └── useGlobalSearch.ts     # Open state + fetch (API + /search-docs.json), localStorage recents, error/retry, close animation
│   │   ├── easterEggs/
│   │   │   └── hiddenRoutes.ts        # HIDDEN_ROUTES copy for /boxbox, /undercut and /drs
│   ├── lib/                       # App plumbing + shared F1 reference data (single-feature logic lives in its feature)
│   │   ├── api.ts                 # Typed API client: all fetch calls, uses PUBLIC_API_URL
│   │   ├── site.ts                # SITE_NAME: the brand string
│   │   ├── pageTabs.ts            # resolveTab() + tabHref() + seasonTabHref(): ?tab= link tabs that keep other params
│   │   ├── careerYear.ts          # resolveCareerYear(): requested year → current year → latest active season
│   │   ├── sidebarState.ts        # Sidebar collapse cookie: sidebarCookie() + SIDEBAR_COLLAPSED_PAIR (read by BaseLayout's head script)
│   │   ├── theme.ts               # Theme cookie + currentTheme()/initTheme(): pre-paint theme is applied by BaseLayout, controls only sync it
│   │   ├── themeTransition.ts     # Slipstream theme switch: car + root clip on one WAAPI timeline; instant fallback for reduced motion/no VT
│   │   ├── easterEggs/            # Client-only hidden fun (no extra fetches, no cache impact); holidays also runs SSR
│   │   │   ├── index.ts           # initGlobalEasterEggs(): binds Konami, VSC triple toggle, logo pit stop, legend avatars, console hint + rare events
│   │   │   ├── konami.ts          # advanceKonami() + runKonamiLap(): Konami code sends the ThemeCar across the viewport
│   │   │   ├── radio.ts           # showRadioToast(): shared team-radio toast element
│   │   │   ├── consoleHint.ts     # logPitWallHint(): devtools pit-wall message with the Konami / boxbox hint
│   │   │   ├── vsc.ts             # vscTriggered() + showVscBanner(): three fast theme toggles deploy a Virtual Safety Car banner
│   │   │   ├── rain.ts            # shouldRain() + maybeShowRain(): 2% per page view weather chip
│   │   │   ├── safetyCar.ts       # shouldDeploySafetyCar() + maybeDeploySafetyCar(): 1% per page view safety-car sweep
│   │   │   ├── pitStop.ts         # initLogoPitStop(): seven rapid logo clicks trigger the 2.3s stop animation
│   │   │   ├── legendAvatar.ts    # initLegendAvatars(): five clicks on a legend's avatar flips it and reveals the quote
│   │   │   ├── tapReveals.ts      # initTapReveals(): touch equivalents — tap footer for the timing tower, tap the fastest lap bar for PURPLE
│   │   │   ├── confetti.ts        # fireConfetti(): Driver of the Day confetti burst
│   │   │   └── holidays.ts        # UTC April 1 / May 4 helpers: aprilFoolsLabel(), isStarWarsDay(), STAR_WARS_DAY_LINE
│   │   ├── pageHold.ts            # pageHoldSeconds(): how long a page/API answer is kept (mirrors the API's write windows, capped at 00:00 UTC)
│   │   ├── renderHealth.ts        # AsyncLocalStorage per render: marks API outages so the page isn't cached; missingPageStatus() → 200/404/503
│   │   ├── apiFailure.ts          # reportApiFailure() hook: api.ts reports, the server's renderHealth listens (api.ts also runs in islands)
│   │   ├── buildId.ts             # BUILD_ID (astro.config define): part of every edge-cache key, so a deploy starts fresh
│   │   ├── legacyRedirects.ts     # legacyRedirect(path, search): retired URLs (prediction recap, /records, /drivers|teams/compare) → their new home
│   │   ├── canonicalHost.ts       # canonicalHostRedirect(): the production *.pages.dev address → 301 to the custom domain (previews stay)
│   │   ├── icalendar.ts           # serializeCalendar() + foldLine(): RFC 5545 (CRLF, 75-octet folding, TEXT escaping)
│   │   ├── localTime.ts           # formatUtc() / formatLocal() / localiseTimes(): the session/datetime/date formats LocalTime renders
│   │   ├── seo.ts                 # describe() for meta copy + JSON-LD builders (SportsEvent, Person, SportsTeam, BreadcrumbList)
│   │   ├── routeFocus.ts          # After a client swap: announce the title and focus main h1; initial load/deep links untouched
│   │   ├── countdown.ts           # countdown()/countdownLabel() + runCountdown(): hidden-tab pause, live state, stop on swap
│   │   ├── sitemap.ts             # loadSitemapSources(year) + sitemapPaths() + renderUrlset(): the dynamic sitemap
│   │   ├── shareImage.ts          # shareImageKey/Url(), raceShareImage(), predictionShareImage(), race/predictionShareCard(): shared with apps/og (ADR 0016)
│   │   ├── apiCache.ts            # fetchApiCached(): API answers kept in the site's edge Cache API (held as long as a page; the API's shorter max-age wins inside a write window): each site→API fetch is a billed Worker request; writes handed to ctx.waitUntil
│   │   ├── backgroundWork.ts      # deferToBackground(): browser-safe hook for work that outlives a response; renderHealth routes it to the render's ctx.waitUntil
│   │   ├── pageCache.ts           # servePageCached(): rendered HTML (and the XML/calendar feeds) kept in the edge Cache API for pageHold.ts's hold (30 min in a write window, else until the next one or 00:00 UTC), keyed by path + sorted page params + build id; 200/404 kept, degraded renders never (Workers Free: 10 ms CPU)
│   │   ├── pageQuery.ts           # PAGE_QUERY_PARAMS (every ?param a page reads) + strayQueryRedirect(): unknown params 301 away
│   │   ├── raceStatus.ts          # isCompleted/isCancelled/isResolved/isPending + remainingRaces(), allRoundsResolved(),
│   │   │                          #   SPRINT_STILL_TO_RUN/SPRINT_DONE_STATUSES: the web's single Race Status vocabulary
│   │   ├── securityHeaders.ts     # securityHeaders(apiOrigin) + withSecurityHeaders(): HSTS, nosniff, frame/CSP (script sources report-only)
│   │   ├── utils.ts               # cn() (clsx + tailwind-merge), unwrapSettled(), formatMs/Probability/Date/StopSeconds/AgeFromDays
│   │   └── f1/                    # F1 reference data + maths used across features
│   │       ├── teamColors.ts      # team_key → official hex color map (fallback #6B7280); readableOnBlack() for team-coloured text
│   │       ├── teamLogos.ts       # team_key → /teams/<file> static logo path (null if no logo)
│   │       ├── countryFlags.ts    # country/nationality/driver code → emoji flag + display name helpers
│   │       ├── predictionMath.ts  # softmax, confidenceTier, driverPredictionRecord,
│   │       │                      #   bestCall/worstMiss/longestStreak (no model metadata: the API serves featureInfo)
│   │       ├── predictionTerms.ts # termsOf(): each driver's served contributions; edgeBreakdown(), fieldScaled(),
│   │       │                      #   whatIfProbabilities(): the "why" bar, radar and What-If Lab for both models
│   │       ├── championshipMath.ts # pointsSystem(year), formatTitleOdds()
│   │       └── tyres.ts           # compoundToken(compound, year): tyre compound → colour token (2018 named compounds use the 2018 palette)
│   ├── middleware.ts              # 301s the pages.dev alias, retired URLs and unknown query params; serves pages through servePageCached(); adds security headers to every response
│   ├── types/                     # Type-only re-exports of apps/api common/types/ (+ search.ts GlobalSearchResponse): seasons, circuits,
│   │                              #   drivers, teams, races, race-events, strategy, race-story, telemetry, predictions,
│   │                              #   sprint, history, quality: imported via the index.ts barrel as '@/types'
│   ├── styles/
│   │   ├── error-scene.css        # 404/500 stage: car, speed lines, track, glow, spin/rev + reduced-motion rules
│   │   └── globals.css            # Tailwind base, dark/light tokens, literal-utility light overrides, easter-egg motion (Konami lap, toast, VSC, rain, safety car, confetti, footer tower, pit stop, legend flip, PURPLE flash)
│   └── env.d.ts                   # Astro env type declarations
├── public/
│   ├── _headers                   # HSTS/CSP/etc. for prerendered docs and static assets (Pages bypasses middleware)
│   ├── manifest.webmanifest       # PWA manifest (standalone, black theme, 192/512 maskable icons)
│   ├── sw.js                      # Production service worker: versioned cache, offline fallback, last-race entry
│   ├── icon-192.png / icon-512.png / apple-touch-icon.png # PWA / iOS icons
│   ├── favicon.svg
│   ├── robots.txt
│   ├── og-image.jpg               # 1200×630 link-preview image (og:image / twitter:image)
│   └── teams/                     # Static team logo files (PNG/SVG/JPG) served at /teams/<teamKey>.*
├── tests/
│   ├── unit/
│   │   ├── features/compare/
│   │   │   ├── compareStats.test.ts          # aggregateCareerStats(): pure, `node` env
│   │   │   ├── driverCompareConfig.test.ts / teamCompareConfig.test.ts  # championship points row reads championshipPoints
│   │   │   ├── compareReducer.test.ts        # pure, `node` env: hydrate/year/mode transitions, stale-request
│   │   │   │                                 #   guarding, explicit 6bf3415 hydration-race regression case
│   │   │   └── useCompareController.test.ts  # jsdom: URL hydration, career mode, location-adapter seam
│   │   ├── components/
│   │   │   ├── layout/navLinks.test.ts       # pure: sidebar groups, utilities, active-destination matching
│   │   │   └── data/                         # chartScale, labelLayout, chartText, shareDialog, exportTable
│   │   ├── lib/                              # pure, `node` env: pageTabs / activeSeason / sidebarState / legacyRedirects / canonicalHost / pageCache / apiCache / pageQuery / securityHeaders / sitemap / icalendar / localTime (jsdom) / themeTransition (jsdom) / shareImage / utils
│   │   │   └── f1/                           # predictionMath (all exports), predictionTerms, championshipMath, teamColors, teamLogos, tyres
│   │   ├── lint/astro-client-fetch.test.ts   # RuleTester case for f1/no-astro-client-fetch (Astro parser)
│   │   ├── features/races/ · features/telemetry/  # calendar, raceCalendarFeed, raceView + raceEventTabs, gridPenalties, weatherSpells, raceEventDisplay, tyreDegradation, pitBattles · telemetryCompare, trackMap
│   │   ├── features/predictions/
│   │   │   └── buildPredictionPageData.test.ts / loadPredictionHubData.test.ts / currentForecast.test.ts / predictionCopy.test.ts / calibration.test.ts / drift.test.ts  # page data, hub loaders, forecast choice, copy table, all-season bins, drift tolerance
│   │   ├── features/{drivers,teams,races,history}/load*PageData.test.ts  # page-data loaders, `node` env, MSW-stubbed API
│   │   ├── features/history/
│   │   │   └── historyView.test.ts / f1dbCountries.test.ts  # pure, `node` env: bars, holders, rates, chases, month-day, lineage, flags
│   │   ├── features/hub/
│   │   │   └── raceHighlights.test.ts / modelVerdict.test.ts / nextSession.test.ts / seasonWrap.test.ts  # pure, `node` env
│   │   ├── features/drivers/
│   │   │   ├── teammateTally.test.ts         # pure, `node` env
│   │   │   └── legendQuotes.test.ts          # pure, `node` env: name matching for legend avatar eggs
│   │   ├── features/search/searchEggs.test.ts # pure, `node` env: magic query normalisation + matches
│   │   ├── lib/easterEggs.test.ts            # pure, `node` env: holidays, Konami, VSC window, rare-event thresholds
│   │   ├── lib/easterEggs.dom.test.ts        # jsdom: toasts, confetti, Konami lap, VSC banner, rain/safety car, pit stop, legend flip, tap reveals
│   │   ├── lib/easterEggsIndex.test.ts       # jsdom: initGlobalEasterEggs binds once, logs hint, rolls rare events on astro:page-load
│   │   ├── features/circuits/
│   │   │   └── winnerFacts.test.ts / circuitView.test.ts  # pure, `node` env
│   │   ├── features/teams/
│   │   │   └── teamTabs.test.ts              # pure, `node` env: driverStopSummaries, mergeTeamHistory
│   │   └── features/search/                  # jsdom: hook + component tests, MSW-mocked API
│   │       ├── useGlobalSearch.test.ts
│   │       └── GlobalSearch.test.tsx
│   └── support/
│       ├── setup.ts                # jest-dom matchers, MSW server lifecycle, ResizeObserver stub for cmdk
│       └── msw/                    # fixtures.ts + handlers.ts + server.ts: mocks src/lib/api.ts endpoints;
│                                   #   routes.ts: apiOk/apiError/recordApiRequests for loader tests
├── vitest.config.ts                # jsdom is opt-in per file via `// @vitest-environment jsdom`; default env is `node`
├── eslint.config.js              # Flat config: tiered `max-lines` (pages 300 / components 250 / lib 200), anti-slop rules incl.
│                                 #   no-astro-client-fetch, no-console (allows console.error), run via `bun run lint`
├── eslint.typecheck.config.js    # Type-aware pass (`bun run lint:types`): floating/misused promises, unnecessary/object-literal assertions
├── wrangler.toml                  # CF Pages config (name `f1-intelligence-web`): PUBLIC_API_URL (the API's custom domain f1-api.gorkemkaryol.dev) + Pages build vars
├── astro.config.mjs               # site f1.gorkemkaryol.dev, output: 'server', Cloudflare adapter, React + sitemap (minus /health-quality, /compare, /404, /500; customSitemaps adds sitemap-dynamic.xml)
├── tailwind.config.mjs
├── postcss.config.cjs
├── .env.example                   # PUBLIC_API_URL
├── icon.svg                       # SVG Repo icon source (not referenced by the app; the site uses public/favicon.svg)
├── README.md                      # Short web readme: stack, local dev, env vars
├── tsconfig.json
└── package.json
```

### Pages

| Route | Data source | Notes |
|-------|-------------|-------|
| `/docs` | Astro Content Collections | Doc index: card grid of all 9 docs (adr/ and plans/ excluded) |
| `/docs/[slug]` | Astro Content Collections | Rendered markdown with sidebar nav + on-this-page rail |
| `/` | `races?year=` + `races/:id` + `predictions/upcoming` + `predictions/history` + `races/:id/recap` + driver/team standings + `predictions/title-odds` | Season progress strip + three blocks: next race, last race Recap, championship top 5 with title odds |
| `/prediction` | Upcoming: `predictions/upcoming` + `sprint/upcoming` + `predictions/standings` + `predictions/model-info` · Scorecard: `predictions/history?year=N` + `predictions/accuracy` + `predictions/accuracy/breakdowns?year=N` | Tabs: Upcoming · Scorecard (hit rates, best call/worst miss/streak, race by race, calibration when ≥5 races, circuit/team/grid breakdowns, every season) |
| `/prediction/[id]` | `predictions/race/:id` + `races/:id` | Historical GP prediction: contribution breakdown, radar compare, in-browser what-if lab |
| `/prediction/sprint/[id]` | `sprint/race/:id` + `sprint/race/:id/detail` | Sprint prediction detail: same feature set, sprint model |
| `/prediction/recap[/year]` | - | 301 → `/prediction?tab=scorecard[&year=N]` (`src/middleware.ts`) |
| `/races` | `GET /api/races?year=N` | Race calendar: filter (ALL/SPRINT/GP), sort (ASC/DESC), sprint weekends as two cards |
| `/races/[id]` | `races/:id` + `predictions/race/:id` + `races/:id/long-runs` + `races/circuit/:key` + `strategy` + race-control/overtakes/team-radio | GP results, qualifying, practice long runs, laps, strategy, race events, circuit; links to race story + telemetry |
| `/races/[id]/sprint` | `sprint/race/:id/detail` + `races/circuit/:key` + `strategy` + race events (`session=sprint`) | Sprint results, SQ grid, sprint lap chart, conditions |
| `/races/[id]/race-story` | `races/:id` + `races/:id/race-story` | Gap/position charts, battles, weather; `?session=sprint` for the sprint |
| `/races/[id]/telemetry` | `races/:id` + `races/:id/telemetry?session=&a=&b=` | Two-lap qualifying comparison; drivers picked with a plain GET form |
| `/circuits` | `races/circuits` + `races?year=N` | Tabs: All circuits · This season |
| `/circuits/[key]` | `races/circuit/:circuitKey` + `races/circuit/:circuitKey/telemetry` + Open-Meteo | Tabs: Overview · Winners · Dominance · Telemetry |
| `/drivers` | `drivers/standings` · `predictions/title-odds` + `races` · `drivers/racecraft` | Tabs: Standings · Title fight · Racecraft |
| `/compare/drivers` | `drivers?year=N` + `seasons` + `search`; details fetched client-side | Driver head-to-head comparison page |
| `/drivers/[id]` | `drivers/:id?year=N` · `drivers/:id/teammate-battle` · `drivers/:id/career` + `drivers/:id/history` · `predictions/history` | Tabs: This season · Teammate battle · Career · Model |
| `/teams` | `teams/standings` · `predictions/title-odds` + `teams/standings` + `races` · `teams/pit-stops` | Tabs: Standings · Title odds · Pit crews |
| `/compare/teams` | `teams?year=N` + `seasons` + `search`; details fetched client-side | Team head-to-head comparison page |
| `/teams/[id]` | `teams/:id?year=N` + driver standings · `teams/:id/pit-stops` + `teams/pit-stops` · `teams/:id/career` + `teams/:id/history` | Tabs: This season · Pit crew · History |
| `/history` | `history/records` · `history/milestones` · `history/on-this-day?date=` · `history/lineages` | History: tabs Records · Milestones · On this day · Lineage (F1DB, credited) |
| `/health-quality` | `quality?year=N` + `seasons` | Dev-only data-quality dashboard |
| `/404` · `/500` | none: static copy, `noindex` | Branded error pages Astro serves for unmatched routes and thrown renders |
| `/error-probe` | none | Dev-only throw used by e2e; 404 outside DEV |
| `/boxbox` · `/undercut` · `/drs` | none: static radio-corner copy, `noindex`, not in sitemap | Hidden easter-egg routes (palette eggs link to them; radio toast replays on arrival) |

### Key Library Files

| File | Purpose |
|------|---------|
| `lib/api.ts` | Single typed API client. All pages call functions from here: never raw `fetch`. |
| `lib/site.ts` | `SITE_NAME`: the brand string used in titles and the header. |
| `lib/f1/teamColors.ts` | Maps `team_key` strings (e.g. `red_bull`, `ferrari`) to official hex colors. Used for colored badges/dots across standings, driver pages, and result tables. |
| `lib/f1/teamLogos.ts` | Maps `team_key` to a static logo path under `/teams/`. Returns `null` for historical teams with no logo file. Used on teams index, teams detail, and drivers standings pages. |
| `features/history/f1dbCountries.ts` | `f1dbCountryFlag()` / `f1dbCountryName()`: F1DB kebab-case country ids → flag emoji (via ISO 3166 codes) and display name; used by the history leaderboards, record tiles and chases. |
| `lib/f1/championshipMath.ts` | The era's points tables and title-odds formatting. |
| `features/standings/titleRace.ts` | `buildTitleRace()`: one model of remaining weekends, mathematical contention, the alive field and the clinch sentence; the Title Fight and What-If read it. |
| `lib/raceStatus.ts` | The web's Race Status vocabulary: completed/cancelled are resolved, never pending; remaining-round counts and season completion read it. |
| `components/data/chartScale.ts` / `labelLayout.ts` | Scale + tick + label-spreading primitives behind the plain-SVG `LineChart` and `StintChart` (no chart library). |
| `lib/activeSeason.ts` | `activeSeasonYear(seasons, now)`: current year when it has a completed race, else the latest completed season. Keeps the home/standings/calendar pages on last season during the off-season. |
| `lib/pageTabs.ts` | `resolveTab(url, tabs)` picks the open `?tab=` (first tab when absent/unknown); `tabHref()` builds a tab link that keeps `year` etc. and drops `tab` for the default. Pages fetch only the open tab's data. |
| `lib/sidebarState.ts` | Writes the `sidebar` cookie: a cookie (not localStorage) so `BaseLayout`'s head script applies the width before first paint, while the server renders one cookie-free copy for the edge cache. |
| `lib/utils.ts` | `cn()`: combines `clsx` and `tailwind-merge` for conditional class names. `unwrapSettled(result, fallback)`: one-line `PromiseSettledResult` unwrap, used wherever a page fans out `Promise.allSettled()` calls. Plus `format*` display helpers. |
| `features/history/historyView.ts` | Pure view logic for the History page: leaderboard bar widths, chase summaries, month-day stepping for On this day, lineage timeline spans and family totals; unit-tested directly. |
| `features/compare/compareReducer.ts` | Pure `compareReducer(state, action, config)`: every hydrate/year-change/selection/mode transition and stale-fetch-response guard, as one reducer with no React dependency; unit-tested directly. |
| `features/compare/useCompareController.ts` | Generic hook powering both compare tools: wraps `compareReducer` in `useReducer` plus the URL-hydrate, URL-sync, and fetch effects. Item list, A/B selection, discriminated `comparison` (season/career) result, URL sync through an injectable `locationAdapter` seam. |
| `features/search/useGlobalSearch.ts` | Hook powering `GlobalSearch`: open/close state, Cmd/Ctrl+K + Escape keyboard shortcut, `open-global-search` event bridge from the Sidebar/MobileNav search buttons, fetch-on-first-open, close-animation timing. |

---

## E2E (`apps/e2e/`)

Own package: see `docs/adr/0001-apps-layout-scoped-to-js-bun.md` for why this isn't nested under
`apps/web/`. Playwright drives a real browser against `apps/web`'s `astro dev` server; a fixture
HTTP server stands in for `apps/api` since the pages under test fetch data server-side (in Astro
frontmatter), where Playwright's own request interception can't reach.

The fixture server also needs CORS headers (`Access-Control-Allow-Origin`), even though every
other route is only ever hit server-side: `GlobalSearch`/`DriverCompareTool`/`TeamCompareTool`
fetch client-side (the sanctioned exception in the web app's data-fetching rule), so from the
browser that's a real cross-origin request to the fixture server's port, subject to the same CORS
enforcement the real Hono API's `cors()` middleware handles in production.

```
apps/e2e/
├── fixtures/
│   ├── data.ts                    # Fixture objects typed against the API's response types (type-checked in CI)
│   └── server.ts                  # Bun.serve(): serves { data, error: null } + CORS headers for the routes under test
├── eslint.config.js               # Flat config: anti-slop rules; tests/fixtures exempt from the test-double rules
├── eslint.typecheck.config.js     # Type-aware pass (`bun run lint:types`): floating/misused promises and assertions
├── tests/
│   ├── visual/
│   │   └── visual.spec.ts          # Chromium full-page snapshots: home/race/driver/prediction/circuit, desktop + 375 px
│   └── smoke/
│       ├── branding.spec.ts        # /: dashboard title carries the brand exactly once
│       ├── countdown.spec.ts       # race hero countdown digits render and tick without layout shift
│       ├── pwa.spec.ts             # manifest + icons installable, service worker registered
│       ├── theme.spec.ts           # dark/light toggle persists across the listed pages
│       ├── sidebar.spec.ts         # Season/Explore groups, active destination, collapse persists across reloads
│       ├── security.spec.ts        # security headers on pages; unknown query params 301 to the plain page
│       ├── errors.spec.ts          # branded 404/500 race-control scene (car click, search, popular links); noindex + headers
│       ├── easter-eggs.spec.ts     # hidden /boxbox /undercut /drs corners + radio toast, Konami lap, 404 spin/DNF cycle
│       ├── export.spec.ts          # CSV/JSON downloads from race, sprint, standings and prediction tables
│       ├── share.spec.ts           # share dialog links and copy path across browsers
│       ├── sitemap.spec.ts         # /sitemap-dynamic.xml lists the season's detail pages
│       ├── internal-links.spec.ts  # a circuit page reaches its races and drivers within two clicks
│       ├── metadata.spec.ts        # canonical + Open Graph/Twitter tags on the listed pages
│       ├── year-select.spec.ts     # season menu keeps working after client-router swaps
│       ├── mobile.spec.ts          # 375 px: no page scrolls sideways; wide charts scroll in their panel; sticky scorecard season; axe on a phone
│       ├── accessibility.spec.ts   # axe (@axe-core/playwright) on 10 key pages: no serious/critical violations (contrast included); team-mates' lines dashed
│       ├── race-calendar.spec.ts   # /races subscribe links (webcal + Google); /calendar.ics is CRLF iCalendar with the season's sessions
│       ├── local-time.spec.ts      # Tokyo browser: race hero + prediction 'Computed' in local time, after a client-router click too
│       ├── home-hub.spec.ts        # /: exactly three blocks: next race (schedule, circuit), last race recap, championship
│       ├── global-search.spec.ts   # Cmd/Ctrl+K opens, shows results, Escape closes (client-side fetch)
│       ├── docs.spec.ts            # in-docs heading search, code copy, sidebar/TOC aria-current
│       ├── status.spec.ts          # /status freshness/coverage/noindex + standings 'data as of'
│       ├── prediction.spec.ts      # /prediction tabs + Scorecard, recap URL redirect
│       ├── sprint-prediction.spec.ts # /prediction/sprint/2: sprint prediction detail page
│       ├── race-detail.spec.ts     # /races/1: results, qualifying, prediction, long runs, incidents, overtakes tabs
│       ├── race-sprint.spec.ts     # /races/2/sprint: sprint results + prediction panel + GP ⇄ sprint links
│       ├── race-story.spec.ts      # /races/1/race-story: gap/position/battles, weather with rain spells
│       ├── telemetry.spec.ts       # /races/1 → telemetry: two qualifying laps picked in a plain GET form
│       ├── circuits.spec.ts        # /circuits: this season's circuits
│       ├── circuit-detail.spec.ts  # /circuits/monza: overview + tabs, winners facts, telemetry outline
│       ├── drivers-standings.spec.ts # /drivers: standings, title fight, racecraft tabs keep the season
│       ├── driver-detail.spec.ts   # /drivers/10: stats grid + recent results, tabs, teammate battle
│       ├── driver-compare.spec.ts  # /compare/drivers: URL-param-driven season comparison, drivers ⇄ teams switch (client-side fetch)
│       ├── circuits-compare.spec.ts # /compare/circuits: pair selection, share/copy path (client-side fetch)
│       ├── teams-standings.spec.ts # /teams: standings, title odds, pit crews tabs
│       ├── team-detail.spec.ts     # /teams/1: stats + roster, history tab, pit crew tab
│       ├── teams-compare.spec.ts   # /compare/teams: URL-param-driven constructor comparison (client-side fetch)
│       ├── history-driver.spec.ts  # /history/drivers/max-verstappen: career totals, firsts, core-season links
│       ├── history-constructor.spec.ts # /history/constructors/red-bull: totals, seasons, lineage links
│       └── history.spec.ts         # /history tabs (records, chases, milestones, on this day, lineage), old-URL redirects, driver/team history tabs
├── playwright.config.ts           # webServer: [fixture server, `astro dev` in ../web]
├── tsconfig.json
└── package.json
```

---

## Share images (`apps/og/`)

Own package so `@resvg/resvg-js` (native) stays out of the Pages build. Run by
`.github/workflows/og-images.yml` (every 3 h Fri–Mon + manual); ADR 0016.

```
apps/og/
├── src/
│   ├── generate.ts   # season's completed races + stored predictions → render the ones not yet in the bucket (HEAD check)
│   ├── render.ts     # satori → SVG → resvg PNG at 1200×630; Sora + JetBrains Mono WOFF from @fontsource
│   └── card.ts       # ShareCard (apps/web/src/lib/shareImage.ts) → satori element tree
└── tsconfig.json     # @/* → ../web/src/*: same types and card builders as the web
```

---

## Data Engine (`data-engine/`)

Python 3.12 (pinned via `.python-version` + `PYTHON_VERSION` in `render.yaml`) batch jobs. Fetches F1 data via
OpenF1/Jolpica (ADR 0011; FastF1 only for the calendar, the pre-2018 legacy jobs and local 2018–2022 backfills), computes predictions, writes directly to Neon via psycopg2.

```
data-engine/
├── src/
│   ├── weekend_pipeline.py        # The only Race Status interpreter: plan() (what is due + when), chain()/JOBS (step table derived from jobs/registry.py),
│   │                              #   due_statuses()/statuses_after() (CLI auto-detect), repair_plan()/repair_steps()
│   ├── session_kind.py            # The data engine's session vocabulary: SPRINT_FORMATS/is_sprint_weekend(), RACE/SPRINT (code, name, tag,
│   │                              #   key cache column), OpenF1 readiness delays, source_for(year), results_ingest_for(year)
│   ├── enrichment_coverage.py     # What each weekend is owed per (table, session), FP2 long runs included: COVERAGES, read_coverage(), missing(),
│   │                              #   CONFLICT_KEYS, normalize_compound()
│   ├── auto_runner.py             # Runs weekend_pipeline chains on the worker cycle; reverts status on failure.
│   │                              # Schedule-gated: skips the DB entirely outside a race-weekend window;
│   │                              # retries only the (table, session) gaps enrichment_coverage.missing() reports;
│   │                              # short reads only, never a connection held while jobs run; retries only NOT_READY errors;
│   │                              # bumps the API cache version after writes; failing race events retried every 2 h;
│   │                              # Neon budget watchdog pauses optional steps when over/on pace for the quota
│   ├── server.py                  # HTTP server: login-gated dashboard (rate limit, 4 KB body cap, security headers) + HEAD liveness and /healthz;
│   │                              # worker loop polls ~20 min in-window, ~6 h otherwise; closes the DB pool after each cycle
│   ├── health.py                  # health_state(): 200 while the last successful cycle is fresh, 503 once it is stale
│   ├── dashboard.py               # Renders the /login and status-dashboard HTML (styled to match apps/web)
│   ├── main.py                    # CLI entry point over jobs/registry.py: --job, --year, --round, --race_id, --session, --all, --resolve_run
│   │                              # auto_detect_round(job, year): the round in a status weekend_pipeline says the job is due in
│   ├── config.py                  # FastF1 cache setup, environment loading
│   ├── db/
│   │   ├── client.py              # get_conn(): pooled psycopg2 RealDictCursor connection (close() returns it to the pool); close_pool()
│   │   └── __init__.py
│   ├── jobs/
│   │   ├── mirror_headshots.py         # Grid headshots → public R2 (64/160 px WebP); logs a skip without R2_* env
│   │   ├── sync_schedule.py            # Populate races table: includes sprint_date, event_format; renumber-safe (matches by event name)
│   │   ├── sync_season.py              # Populate teams + drivers from a round's OpenF1 entry list
│   │   ├── ingest_qualifying.py        # Q1/Q2/Q3 + sector times via run_qualifying_ingest_job (OpenF1 + Jolpica, 2023+); date guard rejects future rounds
│   │   ├── ingest_qualifying_legacy.py # Qualifying from Ergast: pre-2018
│   │   ├── ingest_race.py              # Race results + lap times + conditions + race story (traces/battles/weather) via run_ingest_job (OpenF1 + Jolpica, 2023+)
│   │   ├── ingest_race_story.py        # Race story alone (traces/battles/weather): worker retry when ingest_race skipped it under the storage tier
│   │   ├── ingest_race_control.py      # OpenF1 race-control messages → race_control_messages: one CONFIG (OpenF1JobConfig) over run_openf1_job (ingest_runner.py)
│   │   ├── ingest_overtakes.py         # OpenF1 overtakes → race_overtakes: CONFIG pairs openf1_session.overtakes with session_records.overtake_rows
│   │   ├── ingest_team_radio.py        # OpenF1 team radio → team_radio_clips: same CONFIG shape, empty/partial results are normal
│   │   ├── ingest_stints.py            # OpenF1 /stints → race_stints: CONFIG over run_openf1_job
│   │   ├── ingest_pit_stops.py         # OpenF1 /pit → race_pit_stops: CONFIG over run_openf1_job (stationary time from 2024 US GP on)
│   │   ├── ingest_qualifying_telemetry.py # OpenF1 laps/car_data/location → qualifying_lap_telemetry (fastest Q/SQ lap per driver);
│   │   │                              #   resumable across cycles under the OpenF1 request budget, storage-guarded; run() returns False while unfinished
│   │   ├── ingest_race_legacy.py       # Race results from Ergast (no laps): pre-2018
│   │   ├── ingest_sprint_qualifying.py # SQ session → sq1/sq2/sq3 + sector times + speed via run_qualifying_ingest_job; date guard
│   │   ├── ingest_fp2.py               # Practice long-run stint data → fp2_long_run_times (FP2 primary; FP1 fallback on sprint weekends)
│   │   ├── ingest_sprint.py            # Sprint results + sprint_lap_times + sprint conditions
│   │   ├── compute_season_stats.py     # Aggregate driver/team stats including sprint aggregates
│   │   ├── compute_title_odds.py       # Monte Carlo title odds after the latest completed round → title_odds_drivers/teams (seeded, idempotent);
│   │   │                              #   run(year, after_round) replays an earlier round (later races still to run)
│   │   ├── registry.py                 # The one job list: Job(name, needs, run); main.py and weekend_pipeline.JOBS read it
│   │   ├── compute_features.py         # weighted-v4 Prediction spec: committed fit → prediction_run (features JSONB, probabilities, winner)
│   │   ├── compute_pre_quali.py        # pre-quali-v1 / pre-season-v1 spec: after a race, the next race's forecast before qualifying → pre_quali_predictions
│   │   ├── compute_prediction_accuracy.py # Scores every season's accuracy + GP calibration → prediction_accuracy (one row per season)
│   │   ├── compute_sprint_features.py  # sprint-v3 Prediction spec: weighted-v4's committed weights on sprint_features, stored like a GP
│   │   ├── import_f1db.py              # Import an extracted F1DB release → history_* tables (weekly GitHub Action or local; skips imported versions)
│   │   ├── data_quality_audit.py        # Per-table completeness/coverage audit → data_quality_runs/issues
│   │   ├── data_quality_checks.py       # extended per-race checks, appended through the audit's AuditContext
│   │   └── data_quality_repair.py       # Re-ingests data for fixable audit issues via weekend_pipeline.repair_plan()
│   ├── models/
│   │   ├── gp_v4.json             # weighted-v4's fitted weights (written by scripts/fit_model_v4.py, committed, ADR 0010)
│   │   └── gp_v4_prequali.json    # pre-quali-v1's fitted weights (fit_model_v4.py --pre-quali, ADR 0015)
│   └── utils/
│       ├── openf1_session.py      # load_session() + race_results(), qualifying_results(), lap_times(), lap_records(), safety_car_laps(),
│       │                          # weather_label/details(), is_complete(): OpenF1 + Jolpica → the ingest row shapes (ADR 0011)
│       ├── jolpica_client.py      # fetch_classification(): Jolpica race/sprint results (grid, status, points, times)
│       ├── math_utils.py          # normalize_minmax(), bayesian_win_rate(), clamp()
│       ├── upsert.py              # upsert(conn, table, rows, conflict_cols, exclude_update=[])
│       ├── driver_registry.py     # register_session_drivers(): adds a session's missing drivers/teams; season_drivers(): one resolver by car number or code
│       ├── session_records.py     # the adapter interface: Stint, PitStop, RaceControlMessage, Overtake, RadioClip, Car/PositionSample + one row mapper per table;
│       │                          # SessionNotReady (source hasn't published the session yet: the worker retries only that)
│       ├── f1db.py                # normalize_person_name() (join key with apps/api common/identity.ts f1dbPersonKey), career_milestones(), career_championships(), driver_row(),
│       │                          # constructor_row(), constructor_seasons(): F1DB release → history_* rows
│       ├── f1db_results.py        # match_f1db_driver(), race_row(), qualifying_row(): F1DB record → our rows
│       ├── f1db_backfill.py       # plan_season(): pure diff of one season vs F1DB (codes, new drivers, merges, rows)
│       ├── neon_usage.py          # fetch_neon_usage() (control-plane API, no DB wake), project_usage(): used/projected CU-h + egress vs budget
│       ├── api_warm.py            # warm_urls(): every sitemap-derived API URL for one-burst R2 snapshot cache warming
│       ├── openf1_client.py       # paced, budgeted HTTP only: find_weekend_session_key(), fetch_session_data(), fetch_lap_samples()
│       │                          # over one shared _get(): paced + per-cycle request budget (OpenF1BudgetExceeded), free tier only
│       ├── race_story.py          # session_story() (traces + battles + weather), build_lap_traces(), find_battles(), weather_trace(): pure, from either adapter's lap records
│       ├── telemetry.py           # build_lap_telemetry(): resample either adapter's car/position samples onto a 10 m distance grid; telemetry_samples(): JSONB shape
│       ├── fastf1_session.py      # the FastF1 adapter (local 2018–2022 backfills + legacy jobs): same session_records as OpenF1, lap_records(), get_session()
│       ├── title_odds.py          # Plackett-Luce finishing-order sampling + season simulation → title odds (ADR 0007)
│       ├── prediction_accuracy.py # accuracy_by_season() + calibration_by_season(): the ETL's scorer, pinned by docs/accuracy-cases.json
│       ├── finishing_order.py     # place_probabilities() (Plackett–Luce + Henery discount), podium_probabilities() (PODIUM_DISCOUNT 0.8), podium_updates() for the backfill
│       ├── storage_guard.py       # storage_tier()/read_storage_tier(): Neon Free 1 GB tiers gating optional writes + backfills
│       ├── logging_utils.py       # log_job_failure(), log_job_ok(), peak_rss_mb(): structured JSON job logs + optional deduped webhook alert
│       ├── conditional_logit.py   # LogitModel + fit_conditional_logit(): softmax over coef · standardized features, fitted by max likelihood
│       ├── gp_features_v4.py      # gp_features(history, race_id): weighted-v4's features in real units, from races before this one only;
│       │                          #   sprint_features(): the same from the sprint's grid sheet (SQ times; qualifying's in 2021–22);
│       │                          #   PRE_QUALI_FEATURES + pre_quali_features() over previous_lineup() (the season's last race)
│       ├── gp_model_v4.py         # the GP model: training_races() → fit(before=) → predict(); MODEL_SPECS (versions → features,
│       │                          #   mirrored in docs/models.json); load_committed()/save_model() for src/models/gp_v4.json,
│       │                          #   load_pre_quali() for gp_v4_prequali.json
│       ├── prediction_run.py      # the one write path: PredictionWrite spec, model_rows/prediction_rows, write_prediction(),
│       │                          #   prediction_for(): committed-fit guard → history window → predict → store, shared by every live job
│       ├── race_history.py        # RaceHistory + load_history(conn, since, until): the in-memory slice the v4 features read (incl. sprint_grid)
│       ├── identity.py            # person_key(), is_same_person(), constructor_key(): mirrors apps/api common/identity.ts
│       ├── season_aggregates.py   # Driver/team season aggregates for compute_season_stats, optionally as of a race date
│       ├── backtest.py            # race_metrics() (log loss, Brier, top-1/3), summarize(), paired_difference(), calibration_table(), GridWinRates baseline,
│       │                          #   place_metrics() + GridPlaceRates (P(top k | grid slot)) for --places
│       ├── ingest_runner.py       # Three seams: run_ingest_job(...), shared headshot/results/lap-time/race-story/status logic for
│       │                          # ingest_race + ingest_sprint; run_qualifying_ingest_job(...): shared logic for
│       │                          # ingest_qualifying + ingest_sprint_qualifying (no weather/laps/headshots);
│       │                          # run_openf1_job(...): shared resolve/guard/upsert logic for the OpenF1-sourced jobs
│       │                          # (race control, overtakes, team radio, stints, pit stops); each supplies only a
│       │                          # table, the session part, an openf1_session record reader and a session_records row mapper
│       ├── quality_utils.py       # AuditContext (issue row shape, queries, canonical Sprint predicate) + health_from_issues() + is_fixable() (derived from weekend_pipeline.repair_steps)
│       └── schedule_window.py     # race_weekend_window(): pure race-weekend window from the FastF1 calendar, no DB
├── scripts/                       # One-off/operational scripts: not imported by src/
│   ├── run_backfill.py            # Historical backfill runner: legacy Ergast jobs < 2018, OpenF1 jobs 2023+, skips 2018–2022
│   ├── backfill_full.py           # Full historical backfill: sync + ingest + sprint + predictions, routed by results_ingest_for
│   ├── backfill_sprint.py         # Sprint-only backfill for specific years
│   ├── backfill_fp2.py            # Backfill FP2 long-run data for completed OpenF1-era (2023+) races
│   ├── backfill_openf1.py         # Backfill any OpenF1 job (race control, overtakes, radio, stints, pit stops) for a year range: 2023+, local only,
│   │                              #   skips covered races unless --refresh, stops at the storage guard
│   ├── backfill_fastf1_enrichment.py # Stints, pit stops, race control, Q telemetry for 2018–2022 from FastF1 [--only] [--refresh]: local only, skips covered races
│   ├── backfill_title_odds.py     # Replay title odds after every completed round for a year range (default 2018–2026)
│   ├── backfill_race_story.py     # Backfill race_lap_traces/battles/weather for completed 2018–2022 races: FastF1 cache, local only
│   ├── backfill_all_predictions.py # Regenerate GP (weighted-v4 / weighted-legacy-v1 for 2010–2017), sprint (sprint-v3) and pre-quali predictions, fitted per season on earlier seasons: local only ([--skip-gp] [--skip-sprint] [--skip-pre-quali])
│   ├── backfill_podium_probability.py # Fill podium_probability from stored win probabilities (no refit): local only, writes Neon
│   ├── backfill_historical.sh     # Shell loop over sync_schedule/ingest/compute for OpenF1 seasons (2023+)
│   ├── backtest.py                # Walk-forward GP backtest on the local snapshot: CANDIDATES vs grid-history/uniform baselines; --places scores P(podium)/P(points)
│   ├── backtest_sprint.py         # Walk-forward sprint backtest: v4 transfer / pooled / sprint-only fit vs the stored model, grid, uniform (ADR 0014)
│   ├── backtest_preseason.py      # Season-opener backtest: pre-quali features over the new entry list, refit before each opener, vs equal chances
│   ├── backtest_snapshot.py       # Copy Neon into the local backtest Postgres (docker-compose.backtest.yml); read-only on Neon
│   ├── dev_snapshot.py            # Copy Neon into the local dev Postgres (docker-compose.dev.yml); read-only on Neon
│   ├── neon_snapshot.py           # copy_neon_into(): shared pg_dump/pg_restore of the two snapshot scripts
│   ├── neon_usage.py              # Print this month's Neon usage + projection (control-plane API: never wakes the DB)
│   ├── warm_api_cache.py          # One-burst warm of sitemap-derived API snapshots (after version bumps / purges)
│   ├── fit_model_v4.py            # Refit weighted-v4 on the snapshot → src/models/gp_v4.json + importances in docs/feature-weights.json; --pre-quali → gp_v4_prequali.json
│   ├── backtest.py                # Walk-forward GP model vs baselines; --publish writes apps/api/src/common/backtest-baselines.json
│   ├── f1db_release.py            # Download + SHA-256-verify + extract an F1DB release (shared by the scripts below)
│   ├── import_f1db.py             # Import F1DB all-time history tables (weekly via .github/workflows/f1db-import.yml, or local)
│   ├── audit_results_vs_f1db.py   # Read-only: every race's results vs F1DB; --modern-plan lists 2018+ races to re-ingest
│   ├── backfill_results_from_f1db.py # Rebuild 1980–2017 results/drivers from F1DB (ADR 0009): dry run unless --apply
│   └── populate_all.sh            # One-time population run for 2021–2025
├── tests/                          # pytest: pure functions directly; DB-touching functions via a fake-db double
│   ├── conftest.py                 # Placeholder DATABASE_URL so importing job modules doesn't need a real .env
│   ├── support/
│   │   ├── fake_db.py              # FakeCursor/FakeConnection: scripted RealDictCursor-shaped rows, no real DB
│   │   ├── race_history.py         # sample_history(): a small in-memory RaceHistory for the v4 feature, model and job tests
│   │   ├── f1db_fixtures.py        # Loads tests/fixtures/f1db/*.json (trimmed real F1DB records)
│   │   ├── fake_openf1.py          # FakeOpenF1 at openf1_client._get (spends the real budget), weekend() /sessions builder
│   │   └── openf1_fixtures.py      # Loads tests/fixtures/openf1/*.json (recorded Monza 2024/2025, Bahrain 2026 responses)
│   ├── fixtures/{f1db,openf1,jolpica}/  # Recorded JSON fixtures
│   ├── test_math_utils.py          # normalize_minmax, bayesian_win_rate, clamp
│   ├── test_quality_utils.py       # AuditContext issue row + canonical Sprint predicate, health_from_issues + is_fixable
│   ├── test_data_quality_checks.py # extended checks: stale status, dates, points/positions, laps, stints, sprint predicate
│   ├── test_weekend_pipeline.py    # plan() per status/format + readiness, chains, due_statuses, repair_plan: pure
│   ├── test_enrichment_coverage.py # missing(), compound normalisation across sources, coverage query via fake_db
│   ├── test_session_kind.py        # sprint formats, race sessions by name/code, source_for, results_ingest_for (2018–2022 refused)
│   ├── test_compute_features.py    # weighted-v4 job: one transaction, stale drivers dropped, in-sample races skipped, stored p = backtest p
│   ├── test_conditional_logit.py   # fit recovers known weights from simulated races, field probabilities
│   ├── test_gp_features_v4.py      # quali/long-run/pace gaps, neutralisation rate, decayed form, gp_features, sprint_features, pre_quali_features, load_history
│   ├── test_gp_model_v4.py         # gp_v4.json save/load, importance percentages, training set
│   ├── test_model_catalog.py       # MODEL_SPECS against docs/models.json (the API mirrors the same fixture)
│   ├── test_identity.py            # person_key/is_same_person/constructor_key against docs/identity-cases.json
│   ├── test_backtest.py            # race metrics, summarize, paired difference, calibration table, GridWinRates
│   ├── test_main_cli.py            # CLI dispatch over jobs/registry.py: session jobs, sprint auto-detect, race-scoped exit(1), every job a CLI choice + pipeline step
│   ├── test_season_stats_db.py     # driver/team season aggregates incl. DNF rate, sprint points: via fake_db
│   ├── test_openf1_session.py      # OpenF1 + Jolpica → ingest rows on recorded Bahrain 2026 (accurate laps, SC/VSC, results, quali)
│   ├── test_jolpica_client.py      # fetch_classification: race vs sprint endpoint, unpublished, retries
│   ├── test_weights.py             # the committed fit scores exactly the computed features; GP importances (vs gp_v4.json)
│   │                                #   checked against docs/feature-weights.json
│   ├── test_upsert.py              # upsert() param shape + no-op-on-empty: via fake_db + monkeypatched execute_batch
│   ├── test_schedule_window.py     # race_weekend_window + RaceWeekendWindow.contains
│   ├── test_auto_runner.py         # run_cycle() schedule gate, revert-on-failure, poll_interval_for_window (jobs swapped in weekend_pipeline.JOBS),
│   │                                #   per-table retry reruns, memo settling, budget-limited telemetry stays pending,
│   │                                #   2 h race-event retry, Neon budget watchdog (logs only)
│   ├── test_neon_usage.py          # month-end projection, over budget on actual usage only
│   ├── test_api_warm.py            # warm_urls(): complete deduped API URL list, sprint variants only on sprint weekends
│   ├── test_warm_api_cache.py      # warm script: fails without CACHE_PURGE_TOKEN, requires x-edge-refresh bypass header, sends bearer token
│   ├── test_server_health.py       # /healthz freshness: ok, stale, starting, unknown
│   ├── test_server_auth.py         # login lockout after five failures, old attempts pruned
│   ├── test_logging_alerts.py      # optional webhook: dedupe per job/race, outage swallowed
│   ├── test_ingest_runner.py       # run_ingest_job + run_qualifying_ingest_job (fake_db + monkeypatched readers); run_openf1_job end to end with fake_openf1 (session lookup, key cache, guards)
│   ├── test_ingest_fp2.py          # FP2 vs FP1 choice, long_run_rows() (runs split at pit visits, best median per compound)
│   ├── test_ingest_race_control.py # raw OpenF1 rows through the job's CONFIG reader + row mapper: message shaping, missing optional fields
│   ├── test_ingest_overtakes.py    # same CONFIG path: overtake shaping, unknown overtaking/overtaken driver numbers skipped
│   ├── test_ingest_team_radio.py   # same CONFIG path: clip shaping, unknown driver numbers skipped
│   ├── test_ingest_stints.py       # same CONFIG path on recorded Monza 2024 stints, unknown drivers skipped
│   ├── test_ingest_pit_stops.py    # same CONFIG path: stationary ms (2025) vs none (pre-2024 US GP), unknown drivers skipped
│   ├── test_ingest_qualifying_telemetry.py # fastest lap per driver, skip stored drivers, partial write on budget exhaustion
│   ├── test_openf1_client.py       # find_weekend_session_key (meeting match, cancelled skipped), 404 = empty, pacing/budget/retries
│   ├── test_race_story.py          # lap traces (gap to leader, interval, lapped cars, positions), battles, weather trace
│   ├── test_telemetry.py           # openf1_session.fastest_laps/lap_samples, 10 m resampling against the official lap time
│   ├── test_fastf1_session.py      # FastF1 adapter: stint/pit/race-control records (red-flag waits dropped), telemetry samples, ms_to_int, lap records, weather
│   ├── test_title_odds.py          # finishing-order sampling + title simulation invariants
│   ├── test_compute_title_odds.py  # run() writes driver + team odds for the latest completed round; after_round replay ignores later results
│   ├── test_storage_guard.py       # storage tiers vs Neon Free 1 GB, what each tier allows
│   ├── test_data_quality_audit.py  # _audit_race gate/threshold branching per race status: via fake_db
│   ├── test_data_quality_repair.py # run() audit-run selection, one repair plan per race through weekend_pipeline.JOBS, resolve/rollback
│   ├── test_main_auto_detect.py    # auto_detect_round(job): due statuses per job, row→(year,round), exit(1) closes the connection
│   ├── test_sync_schedule.py       # _to_utc_iso + run() circuit-key resolution (Madrid/Spielberg year overrides), status-preserving upsert, round renumbering
│   ├── test_sync_season.py         # run() hands the round's drivers to the registry, refreshing known ones
│   ├── test_driver_registry.py     # OpenF1 session entries (code fallbacks, team keys) + registering missing drivers/teams
│   ├── test_season_drivers.py      # season_drivers: by car number, falling back to code
│   ├── test_f1db.py                # normalize_person_name, career_milestones, career_championships, driver_row
│   ├── test_import_f1db.py         # run() imports drivers/constructors/lineage, skips already-imported releases
│   ├── test_f1db_results.py        # F1DB driver matching (accents, surname, aliases) + race/qualifying row building
│   ├── test_f1db_backfill.py       # plan_season: stand-ins sharing a number, NAN codes, merges, wrong-driver deletes
│   ├── test_compute_pre_quali.py   # pre-quali-v1/pre-season-v1: next race over the lineup just raced or the new entry list, one transaction, finale and in-sample skips
│   ├── test_compute_prediction_accuracy.py # per-season payloads, undecided sessions unscored, sprint bucket
│   ├── test_prediction_accuracy.py # the ETL scorer against docs/accuracy-cases.json
│   └── test_compute_sprint_features.py # sprint-v3: GP weights on the sprint grid, stored like a GP, one transaction, in-sample skip
├── docker-compose.backtest.yml    # Local Postgres (:5434) holding the Neon snapshot scripts/backtest.py replays
├── render.yaml                    # Render web service f1-data-engine: `python -m src.server` (worker loop + dashboard), PYTHON_VERSION 3.12.8,
│                                  #   DATABASE_URL + Neon API env vars (NEON_API_KEY, NEON_PROJECT_ID)
├── .python-version                # 3.12.8
├── requirements.txt               # Python dependencies
├── requirements-dev.txt           # requirements.txt + pytest
├── pyproject.toml                 # pytest config (pythonpath, testpaths)
├── README.md                      # Data-engine readme
└── .env.example                   # DATABASE_URL (local dev DB, :5435) + PROD_DATABASE_URL, dashboard login, optional Neon API keys
```

### Jobs

| Job | Input | Purpose |
|-----|-------|---------|
| `sync_schedule` | `--year` | Populates `races` table with sprint dates and event_format |
| `sync_season` | `--year [--round]` | Populates `teams` and `drivers` from one round's OpenF1 entry list; ingests register later arrivals themselves |
| `ingest_qualifying` | `--year --round` | Q1/Q2/Q3 times, sector times, grid positions from OpenF1 + Jolpica (2023+; stored 2018–2022 rows came from FastF1) |
| `ingest_qualifying_legacy` | `--year --round` | Grid positions and Q times via Ergast: pre-2018; run via `scripts/run_backfill.py` (not a `main.py` job) |
| `ingest_race` | `--year --round` | Race results + per-lap timing + conditions + race story (traces, battles, weather) from OpenF1 + Jolpica (2023+; stored 2018–2022 rows came from FastF1) |
| `ingest_race_legacy` | `--year --round` | Race results only via Ergast: pre-2018; run via `scripts/run_backfill.py` (not a `main.py` job) |
| `ingest_sprint_qualifying` | `--year --round` | SQ session → sprint_results (sq1/sq2/sq3 + sector times + speed); date guard rejects future rounds |
| `ingest_fp2` | `--year --round` | Practice long-run stints → `fp2_long_run_times` (FP2 primary, FP1 fallback on sprint weekends); shown on the race page's Long Runs tab |
| `ingest_sprint` | `--year --round` | Sprint results + sprint_lap_times + sprint conditions; sprint weekends only |
| `ingest_race_control` | `--year --round [--session]` | OpenF1 flags/SC/VSC/incident messages: completed races only, 2023+ (no OpenF1 coverage before; 2018–2022 backfilled from FastF1), gated past OpenF1's live window |
| `ingest_overtakes` | `--year --round [--session]` | OpenF1 on-track overtakes: same 2023+/completed/live-window gating; skips rows whose driver number can't be resolved |
| `ingest_team_radio` | `--year --round [--session]` | OpenF1 team radio clips: same 2023+/completed/live-window gating; F1 doesn't release radio for every session, so a partial or empty result is normal |
| `ingest_stints` | `--year --round [--session]` | OpenF1 tyre stints → `race_stints`: same gating (2018–2022 backfilled from FastF1) |
| `ingest_pit_stops` | `--year --round [--session]` | OpenF1 pit stops → `race_pit_stops`: same gating; stationary time only from the 2024 US GP (2018–2022 backfilled from FastF1, pit-lane time only) |
| `ingest_qualifying_telemetry` | `--year --round [--session Race\|Sprint]` | Fastest Q (or SQ) lap telemetry per driver → `qualifying_lap_telemetry`; resumable, budget- and storage-guarded (2018–2022 backfilled from FastF1) |
| `ingest_race_story` | `--year --round --session` | Race story alone for a race whose `ingest_race` skipped it under the storage tier |
| `compute_season_stats` | `--year` | Rolling aggregates for drivers and teams, including sprint stats |
| `compute_title_odds` | `--year` | Monte Carlo driver/team title odds after the latest completed round; `scripts/backfill_title_odds.py` replays every earlier round |
| `compute_features` | `--race_id` | weighted-v4 Prediction for a GP: 7 features (value + contribution), win probabilities, predicted winner |
| `compute_pre_quali` | `--race_id` | The race after this one: its forecast before qualifying (pre-quali-v1) over this race's lineup, or pre-season-v1 over the new entry list when it is a season opener |
| `compute_sprint_features` | `--race_id` | sprint-v3 Prediction: weighted-v4's weights on the sprint grid, win probabilities, predicted sprint winner |
| `data_quality_audit` | `[--year] [--all]` | Completeness/coverage audit → `data_quality_runs`/`data_quality_issues` |
| `data_quality_repair` | `[--year] [--resolve_run]` | Re-runs the fixable audit issues' jobs and resolves them |
| `import_f1db` | via `scripts/import_f1db.py [--version]` | F1DB release → `history_*` tables; weekly GitHub Action (`f1db-import.yml`) or local, storage-guarded (not a `main.py` job) |

### Utilities

| File | Key functions |
|------|--------------|
| `openf1_session.py` | The OpenF1 + Jolpica adapter, the only module that knows their fields: `load_session(year, race_date, session_type, parts, session_key=None)` finds the weekend by `races.race_date` (or uses the cached key) and fetches only the parts a job needs; `session_entries()`, the `session_records` readers (`stints()`, `pit_stops()`, `race_control_messages()`, `overtakes()`, `radio_clips()`), `practice_laps()`, `fastest_laps()` + `lap_samples()`; `race_results(session, classification)` (Jolpica grid/status/points/times + OpenF1 fastest lap and headshots), `qualifying_results()`, `lap_times()` (FastF1 `pick_accurate()` rules: green-flag laps from `neutralisations()`), `lap_records()` (running order by line-crossing time), `safety_car_laps()`, `weather_label()`/`weather_details()`/`session_weather_trace()`, `is_complete()` (ADR 0011) |
| `jolpica_client.py` | `fetch_classification(year, round, sprint=False)`: Jolpica `Results`/`SprintResults`, empty until published |
| `math_utils.py` | `normalize_minmax(values)`: min-max to [0,1]; `bayesian_win_rate(wins, races)`: Laplace smoothed; `clamp(value)` |
| `conditional_logit.py` / `gp_model_v4.py` | `fit_conditional_logit()` (damped Newton, L2 on standardized features) → `LogitModel` (`probabilities()`, `contributions()`); `training_races()` → `fit(before=)` → `predict()`, the only path to a GP Prediction (live job, backfill, fit script, backtest); `load_committed()`/`save_model()` for `src/models/gp_v4.json` (`load_pre_quali()` for `gp_v4_prequali.json`), `importance_percentages()` (ADR 0010) |
| `prediction_run.py` | The one stored-Prediction path: `PredictionWrite` names the version/tables, `write_prediction()` writes rows + winner in one transaction, `prediction_for()` applies the committed-fit guard, history window and predict; the three live jobs are specs. |
| `gp_features_v4.py` / `race_history.py` | `gp_features(history, race_id)`: grid, quali_pace, team_quali_pace, driver_points, teammate_edge, grid_processional, team_race_pace (plus backtest-only candidates) from an in-memory `RaceHistory` (`load_history(conn, since, until)`); `sprint_features(history, race_id)`: the same from the sprint grid sheet (`RaceHistory.sprint_grid`); `pre_quali_features(history, race_id)`: `PRE_QUALI_FEATURES` over `previous_lineup()`; `LEGACY_FEATURES`: the reduced 2010–2017 set |
| `season_aggregates.py` | Driver/team season aggregates for `compute_season_stats`; `before=` limits them to races before a date |
| `backtest.py` | Scoring for `scripts/backtest.py`: `race_metrics()`, `summarize()`, `paired_difference()`, `calibration_table()`, `GridWinRates` (P(win \| grid slot) from earlier races) |
| `upsert.py` | `upsert(conn, table, rows, conflict_cols, exclude_update=[])`: idempotent bulk write; `exclude_update` prevents overwriting specified columns (used to protect sprint race data from SQ re-ingest) |
| `ingest_runner.py` | Three seams, matched to three different session shapes (see the module docstring for why they're not one). `run_ingest_job(year, round, IngestJobConfig)`: full race/sprint session (weather, SC/VSC, results, lap times, headshots, race story when storage allows); `IngestJobConfig.mark_status` writes the job's own `races` row, an optional `cross_table_hook` runs after it for effects on other tables (e.g. `ingest_race`'s `circuits.sc_probability` recompute). `run_qualifying_ingest_job(year, round, QualifyingJobConfig)`: qualifying-only session (just quali times, no weather/laps/headshots); `QualifyingJobConfig.rows_from_quali` is the per-job typed `session → rows` function used by `ingest_qualifying`/`ingest_sprint_qualifying`. `run_openf1_job(year, round, OpenF1JobConfig, session_name=...)`: the shared resolve-race/completed-guard/live-window-guard/storage-guard/upsert/commit shape behind the five OpenF1-sourced jobs; each job is an `OpenF1JobConfig`: the session `part` it reads, the `openf1_session` reader that turns it into `session_records`, and the `session_records` row mapper (`(rows, skipped)`, drivers resolved by `season_drivers`); the session is found once per weekend and its key cached on `races.openf1_{race,sprint}_session_key` (the race/sprint ingest caches it too) |
| `openf1_client.py` | Paced, budgeted HTTP only: `find_weekend_session_key(year, race_date, names)`, `fetch_session_data(endpoint, key)`, `fetch_lap_samples(endpoint, key, number, start, end)` over one `_get()`; a per-cycle request budget raises `OpenF1BudgetExceeded` (ADR 0004). Only `openf1_session` calls it |
| `race_story.py` | `build_lap_traces()` (gap to leader, interval, position, laps down), `find_battles()` (3+ laps within 1.0 s), `weather_trace()` |
| `telemetry.py` | `build_lap_telemetry()`: resample a lap (picked by `openf1_session.fastest_laps()` or the FastF1 adapter) onto a 10 m grid for `qualifying_lap_telemetry` (ADR 0008); `telemetry_samples()` shapes the JSONB `samples` for both the OpenF1 job and the FastF1 backfill |
| `fastf1_session.py` | The FastF1 adapter for 2018–2022 and the legacy jobs: `stints()`, `pit_stops()` (pit-lane time only, visits over 120 s dropped as red-flag waits), `race_control_messages()`, `telemetry_inputs()` return the same `session_records` as `openf1_session`; plus `get_session()`, `ms_to_int()`, `lap_records()`, `session_weather_trace()` |
| `title_odds.py` | `simulate_title_odds()`: Plackett-Luce finishing orders sampled from win probabilities, season totals summarised into title probability + P10/P90 points (ADR 0007) |
| `storage_guard.py` | `read_storage_tier(conn)` → `StorageTier` (`allows_optional`, `allows_backfill`) against Neon Free's 1 GB: gates race story, OpenF1 enrichment, telemetry, F1DB import and backfills |
| `f1db.py` / `f1db_results.py` / `f1db_backfill.py` | F1DB release → `history_*` rows; F1DB → our race/qualifying rows; per-season backfill plan (ADR 0009) |
| `schedule_window.py` | `race_weekend_window(schedule, now)` → `RaceWeekendWindow \| None`: the current/next GP's window (FP1−1h … race+24h) derived purely from the FastF1 calendar, no DB; `RaceWeekendWindow.contains(now)`. Used by `auto_runner` to gate all DB access and to size the worker's poll interval |

---

## Docs (`docs/`)

| File | Content |
|------|---------|
| `architecture.md` | Monorepo layout, ASCII system diagram, data flow through a race weekend |
| `data-sources.md` | Each source (OpenF1, Jolpica, F1DB, FastF1, Open-Meteo), what each era has, credits |
| `data-pipeline.md` | Job descriptions, required chain order, worker schedule, local commands, backfill, idempotency |
| `database-schema.md` | Every table with all columns, types, and notes; ER-style relationship diagram |
| `prediction-model.md` | GP `weighted-v4` (fitted, 7 features), sprint `sprint-v3` (the same weights on the sprint grid), podium chance, softmax, backtests, data availability by era |
| `rulebased-architecture.md` | Historical record of the retired hand-weighted models: sprint-v2 (replaced by sprint-v3, ADR 0014) and GP weighted-v3 |
| `api-reference.md` | All endpoints with query params, response shapes, error codes |
| `frontend.md` | Astro SSR app: stack, server-only data-fetch rule + 3 exceptions, `components/` vs `features/`, routes, styling, file-size budget |
| `deployment.md` | Env vars for all three platforms, CORS config, first-time setup, local dev |
| `testing.md` | The five suites (pytest, api unit/integration, web vitest, e2e Playwright): what each covers, how to run, CI jobs |
| `slop-detection.md` | The anti-slop ladder: lint rules, structural checks, external scanners, behavior tests, test quality, judgment |
| `README.md` | Docs index (also lists agent/runbook docs); excluded from the public docs site |
| `agents/README.md` | Agent workflow, skills, templates, lessons registry, deterministic checks |
| `agents/domain.md` | Domain docs / ADR reading order and glossary usage |
| `agents/issue-tracker.md` | GitHub Issues conventions (`gh` CLI, labels, sub-issues, blocking edges) |
| `agents/triage-labels.md` | Canonical triage labels vs repo labels |
| `agents/templates/*.md` | Issue, epic/PRD, PR body and research-brief templates |
| `agents/lessons.json` | Durable lessons registry; each entry points at an existing check/test (`agent-audit.ts`) |
| `runbooks/README.md`, `runbooks/_TEMPLATE.md` | Operational runbook index and template |
| `legal/README.md` | Legal-lite system overview, baseline, skills, commands, triggers and what the legal guard enforces |
| `legal/compliance-register.md` | Data controller, data inventory, legal bases, processors, retention, cookies/storage, rights, security, gaps, change log |
| `legal/processors.json` | Processor ↔ env-key classification (validated against both env examples) |
| `legal/storage-inventory.json` | Cookies and browser-storage files/keys (validated against scanned web storage) |
| `legal/open-questions.md` | Operator/lawyer follow-ups before relying on formal policies or adding personal data |
| `legal/runbook-data-requests.md` | Data-request, incident and future-personal-data runbook |
| `identity-cases.json` | Golden "same driver / same team" cases read by the API's `identity.test.ts` and pytest's `test_identity.py` / `test_f1db.py` |
| `feature-weights.json` | Canonical GP importances + labels (sprint-v3 shares them): checked by `test_weights.py` (against `gp_v4.json`) and the API's `feature-manifest.test.ts` (labels, importances) |
| `models.json` | Every model version's feature list + legacy flag: read by pytest's `test_model_catalog.py` and the API's `feature-manifest.test.ts` |
| `championship-points.json` | GP/sprint points by year and the fastest-lap window: pytest's `test_title_odds.py` and the web's `championshipMath.test.ts` pin both languages |
| `plans/intelligence-platform-roadmap.md` | Intelligence-platform roadmap + free-tier budget rules (Neon, Render, OpenF1) |
| `plans/architecture-deepening.md` | Plan from the 2026-10-13 architecture review: nine deepening candidates + bugs, in three tracks (data engine, API, web) |
| `adr/0000`–`0020` | Legacy decisions; apps/ layout; DNF incl. DSQ/DNS; local-Postgres integration tests; OpenF1 pacing/budget; edge-cached responses; race events `session_type`; Plackett-Luce title odds; telemetry as resampled JSONB; drivers unique per person + pre-2018 results from F1DB; GP model as a fitted conditional logit; live ingest from OpenF1 + Jolpica; versioned KV read cache (superseded: KV Free's write cap); R2 snapshot store behind the edge cache; sprint model reuses the GP weights; forecast before qualifying; share images rendered in a GitHub Action; anti-slop guardrails are lint rules; pnpm workspace single lockfile; agentic development system; lightweight legal compliance with a no-data baseline |

---

## Agent Skills (`.agents/skills/`, `.claude/skills/`)

One skill per folder (`SKILL.md`); `.agents/skills/` is a byte-identical copy of `.claude/skills/` for Codex.
Edit `.claude/skills/`, then `cp -a .claude/skills/. .agents/skills/`: CI runs `diff -r` and fails on drift.

| Skill | Purpose |
|-------|---------|
| `commit/` | Conventional commit format, domain scopes, and workflow. Always read before committing. |
| `build/` | Build verification runbook |
| `backfill/` | Historical backfill runbook and checklist |
| `performance-check/` | Audits N+1 queries, sequential awaits, per-row ETL loops, missing indexes |
| `codebase-audit/` | Health check against AGENTS.md critical constraints, schema drift, `any` types |
| `refactor-hunt/` | Finds duplication, especially GP/sprint pipeline drift |
| `codebase-cleanup/` | Removes dead code, unused imports, orphaned migrations |
| `work-ticket/` | Drives a GitHub issue end-to-end to a PR (TDD, verification, fresh-context review, evidence) |
| `pre-pr-review/` | Fresh-context two-axis Standards/Spec review with head-bound PASS marker |
| `spec-to-tickets/` | Turns a settled PRD/decision into a GitHub epic + child issues with blocking edges |
| `retro-lesson/` | Records a durable lesson in `docs/agents/lessons.json` with a real check/test detection |
| `legal-audit/` | Full privacy/compliance audit against code, register, inventories and privacy page |
| `legal-review/` | Focused pre-PR privacy review with triggers, checklist and required updates |
| `legal-draft/` | Updates the privacy page and legal docs from verified code facts |
