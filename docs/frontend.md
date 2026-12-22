---
title: "Frontend"
description: "Astro SSR app, routing, the server-only data-fetch rule, component layout, and styling"
order: 5.5
---

# Frontend

The `apps/web/` app is [Astro](https://astro.build) in SSR mode (`output: 'server'`) on the
Cloudflare adapter, deployed to Cloudflare Pages. React is available as an island renderer
(`@astrojs/react`) but is used sparingly: most of the UI is `.astro`.

## Stack

| Concern | Choice |
|---|---|
| Framework | Astro `output: 'server'`, `@astrojs/cloudflare` adapter |
| Islands | React 18 via `@astrojs/react`: only where interactivity is required |
| Styling | Tailwind, dark by default, opt-in light theme via `data-theme` + a cookie |
| Icons | `lucide-react` |
| UI primitives | hand-rolled Astro/React + Tailwind, `clsx` + `tailwind-merge` only: no Radix, no `cva`, no animation plugin |
| Fonts | Sora + JetBrains Mono variable fonts, self-hosted via `@fontsource-variable` and bundled by Vite |
| Path alias | `@/*` → `src/*` (Vite + tsconfig) |
| Data | `PUBLIC_API_URL` → the Hono API; no other backends |

Entry points: `astro.config.mjs` (adapter, sitemap, Vite aliases), `src/layouts/BaseLayout.astro`
(document shell, `<head>`, Sidebar/MobileNav/Footer, view transitions), `src/middleware.ts`
(301s for retired URLs via `lib/legacyRedirects.ts`).

## Data fetching is server-side only

**All data fetching happens in Astro frontmatter (`---` blocks), never in a `client:*` island.**
Pages call the typed client in `src/lib/api.ts` and pass plain data down as props. A page fans its
calls out with `Promise.allSettled` and degrades per-slice on failure:

```astro
---
import { api } from '@/lib/api';

const year = Number(Astro.url.searchParams.get('year') ?? new Date().getFullYear());

let history: PredictionHistoryItem[] = [];
const [historyResult] = await Promise.allSettled([api.getPredictionHistory(year)]);
if (historyResult.status === 'fulfilled') history = historyResult.value;
---
```

### Page-data loaders

Pages with tabs, fallbacks or shaping keep that logic out of frontmatter: a loader in
`features/<area>/` takes the request URL (and `now`, so tests can pin the date) and returns a typed
view model; the page destructures it and only renders. The loader is still called from frontmatter,
so fetching stays server-side.

| Loader | Page | Owns |
|---|---|---|
| `drivers/loadDriverPageData` | `/drivers/[id]` | career frame (tab/year/links/failure), active-tab fetch (teammate / career / model), headshot/titles/flag |
| `teams/loadTeamPageData` | `/teams/[id]` | career frame (tab/year/links/failure), active-tab fetch (standings / pit crew / history), teammate head-to-head rows |
| `races/loadRacePageData(kind)` | `/races/[id]` + `/races/[id]/sprint` | status badge, visible tabs, prediction verdict, hero data; GP vs sprint differences live in one descriptor (`races/raceSessionBehaviour.ts`) |
| `history/loadHistoryPageData` | `/history` | per-tab fetch, leaderboard rows, headline tiles, on-this-day date, lineage start year |
| `predictions/buildPredictionPageData(kind)` | `/prediction/[id]` + `/prediction/sprint/[id]` | prediction + detail fetch, winner, breakdown |

Each loader degrades optional data to typed empties (`null` / `[]`) and reports a missing main
resource as `error`, never a throw. Career-year resolution (requested season if they raced in it,
else this season, else their last) is `lib/careerYear.ts`; season links keep the open tab through
`seasonTabHref` in `lib/pageTabs.ts`.

### The three sanctioned client-fetch exceptions

Client-side fetching is allowed **only** for UI whose data depends on arbitrary user input at view
time, so it can't be pre-rendered into frontmatter:

| Component | Directive | Why it fetches client-side |
|---|---|---|
| `features/search/components/GlobalSearch.tsx` | mounted on first open | live search query |
| `features/compare/components/DriverCompareTool.tsx` | `client:load` | arbitrary driver pair × year, picked on demand |
| `features/compare/components/TeamCompareTool.tsx` | `client:load` | arbitrary team pair × year, picked on demand |

These are the only client-side `fetch` calls in the app, and the only reason the e2e fixture server
sends CORS headers. Any *new* client fetch must fit the same shape: data genuinely unknowable until
the user interacts. If it's knowable at request time (a circuit's coordinates, a fixed list), it
belongs in frontmatter. `CircuitsGrid.tsx` is `client:load` but only for filtering/sorting a list
already passed in as a prop: it does not fetch. Nor does `TitleWhatIf.tsx` (`client:idle`, title-fight
tab): standings, finish counts and the remaining rounds come in as props and it only re-scores them.

## The API client

`src/lib/api.ts` is the single place any `fetch` to the API happens. Every page imports `api` and
calls a named method: never a raw `fetch`. `get<T>()` unwraps the `{ data, error }` envelope and
throws on `error` or a non-2xx status, so callers get `T` directly. Response types come from
`@/types`.

Every request carries a 5 s `AbortSignal`; a timeout marks the render degraded (it is never cached),
two concurrent reads of the same URL share one request, and `lib/apiCache.ts` hands its Cache API
write to `ctx.waitUntil` through `lib/backgroundWork.ts` instead of holding the response open.

## Directory layout

```
src/
├── pages/              file-based routes: one .astro per URL, frontmatter fetches + composes
├── layouts/            BaseLayout (app chrome)
├── components/         generic, cross-feature only: grouped by role
│   ├── layout/         Sidebar, MobileNav, NavGroups, Footer, nav model
│   ├── page/           page chrome: PageHeader, PageTabs, TabIntro, SectionKicker, EmptyState, YearSelect(Links)
│   ├── data/           data display: DataList/DataRow, StatTiles, RankCell, HeadToHead, LineChart (+ chartScale, labelLayout), LocalTime
│   ├── identity/       DriverIdentity, TeamIdentity
│   └── ui/             Shadcn primitives (table, search-select)
├── features/           domain UI, grouped by area (one per sidebar section, plus docs, search, standings, telemetry)
│   └── <area>/
│       ├── components/ the area's .astro / .tsx pieces
│       └── *.ts        pure logic, hooks and page-data loaders (compareStats, useCompareController, loadRacePageData, …)
├── lib/                app plumbing: api client, utils, site, pageTabs, careerYear, sidebarState, legacyRedirects
│   └── f1/             F1 reference data and maths shared by features: teamColors, teamLogos, countryFlags,
│                       championshipMath, predictionMath, predictionTerms, tyres
├── types/            API response types: each file re-exports apps/api common/types/ (type-only), index.ts barrel
├── content/config.ts   Astro content collection for docs/ (globs ../../docs, minus adr/ and plans/)
└── styles/globals.css  Tailwind base + CSS custom properties
```

Rule of thumb: **domain UI lives in `features/<area>/`; `components/` is only for pieces used across
unrelated areas.** A helper used by one feature stays in that feature; promote to `lib/` only when a
second unrelated feature needs it.

## Navigation and page tabs

- **Sidebar**: `Sidebar.astro` on `md+`, `MobileNav.astro` (top bar + drawer) below; both render `NavGroups`
  from `navLinks.ts`. Two groups: **Season** (home, calendar, drivers, teams, predictions) and **Explore**
  (circuits, compare, history). Compare (`/compare/drivers`, `/compare/teams`) and History (`/history`) are their
  own sections; `activeDestination()` picks the longest owned prefix. Collapse state lives in the `sidebar` cookie (`lib/sidebarState.ts`) so the
  server renders the right width on first paint.
- **One question per page**: each page leads with one main view; everything else is a `?tab=` link tab
  (`PageTabs.astro`, `resolveTab`/`tabHref` in `lib/pageTabs.ts`). The default tab keeps the plain URL, other
  params (e.g. `year`) are preserved, and the frontmatter fetches only what the open tab needs. A tab can
  point at its own route instead (`href`: Compare's Drivers/Teams). `TabIntro.astro` opens a tab with a one-line
  lead-in and optional term definitions (racecraft, title odds, pit crews, teammate battle, …).
- **Exports**: `ExportButtons` closes race/sprint results, driver and team standings and the
  prediction table as a small `Download` footer under the table (never a gap between sections). The
  payload is the rendered rows; the client builds CSV (RFC 4180 quoting) or label-keyed JSON from it and
  downloads a stable, season/round-named file. No extra API call.
- **Race tabs** are the same idea with a faster layer on top: `RaceTabs` renders real links (`?tab=`, other params
  preserved) and the server picks the panel from the URL, so deep links and no-JS both work. With JS, a click
  swaps panels locally and pushes the URL instead of refetching; arrow keys move between tabs, and
  module state is reset on `astro:before-swap`, so no observer outlives its page.
- **Countdowns** (`lib/countdown.ts`): the server renders the current value (digits in the race hero,
  `in 3d 04h` on the home hub) so no-JS visitors see something useful; the client ticker repaints
  every second (30 s on home), stops at zero into a `Live`/`under way` state, and clears its interval
  while the tab is hidden. It returns a stop function that `astro:before-swap` calls.
- **PWA**: `BaseLayout` links the manifest, icons and theme colour; production registers `public/sw.js`
  versioned by `BUILD_ID`. The worker caches `/offline`, race-page navigations and built assets, never
  `/api/`. The offline page offers the last cached race.
- **Share**: `ShareButton` sits on race, sprint, prediction, driver and team pages and opens the global
  share dialog (`components/data/ShareButton.astro` + `ShareDialog.astro`): WhatsApp, X, email and a
  copy-link action, with the canonical URL shown once. `components/ui/Dialog.astro` is the reusable
  native `<dialog>` shell for future modals; `shareDialog.ts` builds the intents and owns the delegated
  open/copy handlers. Escape, the close button and a backdrop click all close it.
- **Compare layout**: `CompareLayout.tsx` separates choosing from comparing: one top bar where each side is
  the entity card itself (photo, number/team, nationality) and opens the search list, plus season/career
  and swap/share; the head-to-head stats sit below. `Swap` swaps the URL pair; `Share` opens the same
  global share dialog. Circuits use `CircuitCompareTool` with the same card-selector, cards
  and stats shape, no season/career toggle. `SearchSelect` is the shared picker: the entity card is a
  button with `aria-haspopup`/`aria-controls`, and the search field inside is a combobox
  (`aria-expanded`, `aria-activedescendant`) with arrow/Home/End/Enter/Escape handling; the selected
  option is announced and focus returns to the card on Escape or selection.
- **All-time history pages**: `/history/drivers/[f1dbId]` and `/history/constructors/[f1dbId]` open
  any F1DB career, including pre-1980 drivers and defunct constructors. The driver page shows totals,
  firsts, seasons/teams (1980+) and a round-trip link to the current driver page; the constructor page
  shows totals, chassis/engine by season, its lineage (both directions) and the current team link.
  Records, milestones, chases and lineage timelines link into these pages instead of only core rows;
  a driver's Career tab and a team's History tab link out to the full all-time page.
- **Cancelled races**: `races.status = 'cancelled'` is resolved, not pending: the worker/title odds skip it, and the home page, calendar, title contention and circuit forecast never treat it as the next round. It is shown as a `CANCELLED` badge in the calendar plus a destructive status banner on the race page; no results table is rendered.
- **Season picker**: `YearSelect` in `PageHeader`'s `aside` slot, `?year=` in the URL. The menu opens
  with Enter/Space/ArrowDown onto its first year, arrows/Home/End move between years, Escape closes and
  returns focus to the button, and moving focus away closes it. Without it, pages use
  `activeSeasonYear()` (`lib/activeSeason.ts`): the current year once it has a completed race, otherwise the
  latest completed season. January therefore keeps showing the previous finale instead of an empty calendar.
  A malformed or out-of-range `?year=` falls back to the same resolver. The dashboard takes its year from
  `/api/home` instead (the API applies the same rule).
  Tabbed pages pass `hrefFor` built with `seasonTabHref`, so switching season keeps the open tab and the default
  tab keeps the plain URL.
- **Retired URLs**: `/prediction/recap[/year]` 301s to the Predictions Scorecard tab; `/compare`, `/drivers/compare`,
  `/teams/compare` and `/records` 301 to their new pages, query string kept (`src/middleware.ts` + `lib/legacyRedirects.ts`).

## Routes

| Route | Data source (per `?tab=` where the page has tabs) |
|---|---|
| `/` | `home`: one composed read (season, races, next/last race, prediction, pre-quali, standings, title odds, history, last-race recap/detail): season progress strip, next race, last race, championship top 5. After the final round the next-race block is replaced by `SeasonCompleteBlock`: champions, final round and the next-season calendar if it exists. When a later season's opener becomes the next race, the next-race block shows it with a `YYYY season` badge while the home is still the completed season; the home switches fully once that race completes. The next-race block adds a Fri–Sun Open-Meteo forecast (`features/hub/loadNextRaceForecast.ts`), only within the feed's 16-day horizon and labelled by `sessionLabelsForRace`; a failed feed renders nothing |
| `/prediction` | Upcoming tab: `predictions/upcoming` + `sprint/upcoming` + `predictions/standings` · Scorecard tab: `predictions/history?year=` + `predictions/accuracy` + `predictions/accuracy/breakdowns?year=`. Assembled by `features/predictions/loadPredictionHubData.ts`; the panels are one `PredictionPanel` shape. The Scorecard shows circuit / pick-team / pick-grid-slot breakdowns, hiding rates under five races while keeping the sample size, warns when live Brier/log loss drifts more than 20% past that season's backtest baseline after 10 scored GPs, and labels `weighted-legacy-v1` rows as the reduced-feature era |
| `/prediction/[id]` | `predictions/race/:id` |
| `/prediction/sprint/[id]` | `sprint/race/:id` |
| `/races` · `/races/[id]` · `/races/[id]/sprint` | `races?year=` · `races/:id/page?session=race` · `races/:id/page?session=sprint`: results, qualifying, laps, prediction, long runs, the four event feeds (each tab shown only when it has data) and the circuit's recent seasons. The hero carries a weekend schedule strip (stored sessions only: SQ/Sprint/Quali/Race) in the visitor's timezone, marking done and next. `?tab=` picks the open panel server-side; query params are preserved in tab links |
| `/races/[id]/race-story` | `races/:id/race-story` (`?session=sprint` for the sprint) |
| `/races/[id]/telemetry` | `races/:id/telemetry?session=&a=&b=`: drivers picked with a plain GET form |
| `/circuits` · `/circuits/[key]` | `races/circuits` · `races/circuit/:key` (Overview / Winners / Dominance tabs) + `races/circuit/:key/telemetry` (Telemetry tab). Cards carry a track-type badge and the grid filters by type (street / high speed / high downforce / balanced); Overview repeats the type |
| `/drivers` | Standings / Title fight / Racecraft tabs: `drivers/standings` · `predictions/title-odds` · `drivers/racecraft` |
| `/drivers/[id]` | Season: `drivers/:id?year=` · Teammate: `drivers/:id/teammate-battle` · Career: `drivers/:id/career` + `drivers/:id/history` · Model: `predictions/history` |
| `/teams` | Standings / Title odds / Pit crews tabs: `teams/standings` · `predictions/title-odds` + `teams/standings` + `races` (clinch sentence) · `teams/pit-stops` |
| `/teams/[id]` | Season: `teams/:id?year=` · Pit crew: `teams/pit-stops` + `teams/:id/pit-stops` · History: `teams/:id/career` + `teams/:id/history` |
| `/compare/drivers` · `/compare/teams` | `seasons` + `drivers?year=` / `teams?year=` + `search` in frontmatter; the compare island then fetches `:id?year=` / `:id/career` client-side. Career rows include win/podium rates and points per entry, which compare across eras |
| `/compare/circuits` | `races/circuits` in frontmatter; the island fetches `races/circuit/:key` for the selected pair. `?a=monza&b=spa` holds the pair, with swap and copy-link; stats, winners, overtake and safety-car rates |
| `/history` | Records: `history/records` · Milestones: `history/milestones` · On this day: `history/on-this-day?date=MM-DD` (`?date=` param, nearest-day fallback) · Lineage: `history/lineages` |
| `/docs` · `/docs/[slug]` | Astro content collection (`prerender = true`). Docs search reads the prerendered `/docs-index.json` (headings), and code blocks get a Copy button; the sidebar and On-this-page rail expose `aria-current` |
| `/health-quality` | `quality?year=`: dev-only, 404-guarded outside `import.meta.env.DEV` |
| `/offline` | Static fallback cached by the service worker; links the last visited race from the `/__last-race` cache entry. `noindex`, standalone styling, no app shell |
| `/status` | `status`: public coverage/freshness per season (races, results, qualifying, predictions, scorecard), last completed race and known gaps. Server-rendered, `noindex`, linked from the sidebar utilities; 503 with a fallback when the API is down |
| `/status` | `status`: public coverage/freshness per season (races, results, qualifying, predictions, scorecard), last completed race and known gaps. Server-rendered, `noindex`, linked from the sidebar utilities; 503 with a fallback when the API is down |
| `/404` · `/500` | No data: one interactive race-control `ErrorState` hero (purple car, pointer steering, click-to-rev on 500; click-to-spin and cycle DNF lines on 404) plus the shared "pit lane" quick links; `noindex`. Astro serves them for unmatched routes and thrown renders, so no visitor sees the bare Astro default |
| `/error-probe` | No data: throws in dev so e2e proves the 500 path; 404 outside `import.meta.env.DEV` |
| `/boxbox` · `/undercut` · `/drs` | Hidden easter-egg radio corners: static copy rendered by `HiddenCorner.astro`, a team-radio toast on arrival with a replay button, and a way back to the grid. `noindex`, left out of both sitemaps, linked only from the palette's easter-egg searches |
| `/calendar.ics` | `races?year=` for this season and the next: every Sprint Qualifying, Sprint, Qualifying and Race start as an RFC 5545 feed (`lib/icalendar.ts`), linked from `/races` as `webcal://` and Google Calendar. No practice sessions: they aren't stored. 503 rather than an empty feed if this season can't be read, so subscribers never lose their events. Edge-cached like a page |
| `/sitemap-dynamic.xml` | `GET /api/sitemap`: every season's race, sprint, story, telemetry, prediction, driver, team and circuit URLs plus the docs collection. Race-scoped entries carry the race date as `lastmod`; the build-time `@astrojs/sitemap` can't enumerate runtime ids (`customSitemaps` adds it to `sitemap-index.xml`). Edge-cached like a page |

**Prerendering:** only `/docs`, `/docs/[slug]` and `/docs-index.json` set `prerender = true`. The build emits their HTML
and Cloudflare Pages excludes `/docs/*` from the Worker (`_routes.json`), so they cost no render at all.
No data page is prerendered, for two reasons: their secondary views are query variants (`?tab=winners`)
and a static asset ignores the query string, so a prerendered tabbed page would serve the wrong tab for
every other tab's URL; and their data moves on race weekends, while a build-time copy would only refresh
on the next deploy. The edge page cache already holds them (`lib/pageHold.ts`: 10 min in a write window,
otherwise up to 24 h) and `cache-warmup.yml` warms the busiest ones after a deploy.
`tests/unit/lib/prerenderPolicy.test.ts` keeps the prerendered set to the docs.

Year-scoped pages read `?year=` from `Astro.url.searchParams`, defaulting to the current year;
`YearSelect` / `RaceYearSelect` navigate by changing that param.

## Component conventions

- **`.astro` for display, `.tsx` for interactive islands.** Prefer `.astro`.
- A `client:*` directive is added **only** when interactivity is strictly required. Current islands:
  `TitleWhatIf` (`client:idle`), `DriverCompareTool` / `TeamCompareTool` / `CircuitsGrid`
  (`client:load`). Everything else is server-rendered.
- `GlobalSearch` has no directive: `GlobalSearchLoader.astro` imports React and cmdk on the first
  open (`features/search/loadGlobalSearch.ts`), so pages without another island ship no React at all.
- **Global search** covers drivers, teams, circuits and races (`/api/search`), plus docs from the
  prerendered `/search-docs.json` and four static history views. Races/docs appear once the visitor
  types; the last five selections are kept in `localStorage` and offered as Recent. The palette is a
  modal dialog: `role="dialog"`/`aria-modal`, the page behind is `inert`, Tab wraps inside it, and
  closing (Escape, backdrop or selecting) returns focus to the trigger. A failed index renders an
  alert with Retry (not "No results") and loading gets a polite status line; cmdk keeps arrows,
  Enter and Escape working.
- React hooks correctness is linted (`react-hooks/rules-of-hooks` error, `exhaustive-deps` warn).
- **Avatars use the mirrored photos.** `components/identity/DriverAvatar.astro` renders the 64/160 px
  R2 `srcset` with explicit `width`/`height` and `decoding="async"`, keeps the driver-number tile
  underneath and drops the `<img>` on error. Cards that draw their own frame (driver hero, circuit
  winners, compare, search) add the same attributes inline.
- **Charts are images with words.** Each chart `<svg>` has `role="img"` and an `aria-label`; `LineChart`
  adds a `<desc>` with every line's last value, and dashes a line whose colour repeats (team-mates share a
  team colour), so nothing relies on colour alone. End-of-line labels name each line directly.
- **Race-story charts are interactive** (`components/data/lineChartInteractive.ts`): `LineChart` can
  render a legend whose buttons hide/show a driver (`aria-pressed`), a hover/tap tooltip with the lap's
  values, and a playhead. The race story's `RaceStoryPlayback` slider steps the playhead across both
  charts and reads out the running order, keyboard and touch included. The `<desc>` summary always lists
  every series, so hiding a line never hides it from assistive tech.
- **Team radio** pairs each clip with a labelled play button and a native range slider
  (`aria-valuetext` carries elapsed/total), so seeking works by keyboard, pointer and touch; a clip
  that fails to load keeps its row and shows `unavailable`.
- No chart libraries: charts are hand-rolled SVG (`LapChart.astro`, `CalibrationChart.astro`,
  `DriverRadarCompare.astro`). No heavy animation libraries. The radar's two drivers are labelled
  native `<select>`s, so keyboard and screen-reader selection is the platform's own; a change redraws
  the profile and the win-probability readout.
- Small co-located `<script>` blocks in `.astro` files are fine for view-local behaviour
  (tab toggles, countdowns: see `features/races/raceTabs.ts`).
- **Times go through `<LocalTime datetime format>`** (`components/data/`), never `toLocaleString()` in
  frontmatter, which formats in the Worker's zone. The server writes UTC with a "UTC" label; one script in
  `BaseLayout` rewrites every `time[data-local-time]` into the visitor's zone on each `astro:page-load`.
  A bare `YYYY-MM-DD` stays as it is: it's a calendar day, not an instant.

## Metadata

`BaseLayout` takes a page `title`, `description`, `image` and `imageAlt`. Every page passes a
description built from its own data (race winner, driver/team and season, circuit, docs frontmatter,
tab); `lib/seo.ts`'s `describe()` joins the parts and trims to 155 characters on a word boundary.
The default description is only a fallback, not a page's SEO copy. Social cards emit
`og:image:alt` and `twitter:image:alt` from the same `imageAlt`, so the share image is described too.
`metadata.spec.ts` walks the main pages and fails on a missing/generic/duplicate description or a
title past 70 characters. Canonical links always keep only the pathname (query variants are not
separate pages), `www.` and the production `*.pages.dev` alias 301 to the apex host, and the compare
pages plus `/health-quality` are `noindex` in addition to `robots.txt`.

`BaseLayout` also takes `jsonLd` (one block or a list, nulls dropped) and renders each as a
server-side `application/ld+json` script. `lib/seo.ts` builds the schema: `SportsEvent` for a race
(name, start date, event status, circuit `Place`), `Person` for a driver (names, nationality, team),
`SportsTeam` for a constructor, and `BreadcrumbList` for race, driver, team, circuit and docs pages.
Blocks carry unique `@id`s, and anything missing (a 404 race, an unloaded driver) produces no block
rather than empty markup.

## Styling

Tailwind for everything; dark is the default (`<html class="dark" data-theme="dark">`), colour tokens
are CSS custom properties in `styles/globals.css`. Visitors can switch to an opt-in light theme from the
sidebar or mobile menu: the `theme` cookie is applied by `BaseLayout`'s head script before first paint
and mirrored on `astro:before-swap`, so the edge cache still holds one cookie-free copy.
`html[data-theme='light']` overrides the tokens and maps the literal `bg-black`/`text-white`/
`border-white` utilities the dark-first components use; accent text passed as inline `rgb()`/hex is
darkened for white, and chart chrome follows `--chart-grid`/`--chart-axis` (line labels use the
foreground; stint bars get a hairline outline so light compounds stay visible). `theme.spec.ts` checks
persistence and axe on key pages in light mode. Switching themes runs a 640 ms Slipstream view
transition: the car layer in `ThemeCar.astro` leads a clipped wipe while
`lib/themeTransition.ts` drives the car and clip on the same WAAPI timeline. It falls back to the
instant switch for `prefers-reduced-motion` and browsers without View Transitions. `lib/f1/teamColors.ts` and `lib/f1/teamLogos.ts` map a
`team_key` to an official hex colour / static logo path under `public/teams/`.

Every page opens with a **Skip to content** link to `#main`: it is the first tab stop and stays
invisible until focused. Interactive elements share one `:focus-visible` ring (`--ring`, 2 px,
2 px offset); the few `focus:outline-none` overrides were removed rather than replaced one by one. `lib/routeFocus.ts` handles client-side navigation (links, back and forward):
once the router has swapped the page it focuses the new `main h1` and writes the page title into a
polite route announcer, so screen readers hear the new page. The initial load and deep links to an
in-page target keep the browser's own focus.

Text meets WCAG AA (4.5:1) on the page background in both themes, and the axe smoke test enforces it:
- Secondary text is `text-muted-foreground` at full strength (5.8:1), never `/40`–`/70`.
- Kickers (`./section` labels) use the accent at full colour, not a translucent tint.
- Text in a team colour goes through `readableOnBlack()`, which lightens dark team colours just
  enough. Lines, dots and bars keep the official colour.
- Purely decorative text (watermarks) is drawn with CSS `content`, so it isn't read or checked.

ESLint enforces accessibility in both template languages: `eslint-plugin-astro`'s
`flat/jsx-a11y-recommended` for `.astro`, and `eslint-plugin-jsx-a11y`'s recommended set for `.tsx`.
The documented exceptions are deliberate: command-palette `autoFocus` (the dialog's whole point),
image `onerror` fallbacks, the scrollable chart panel's `tabindex`, the combobox options driven by
`aria-activedescendant`, and team radio without captions. Doc code blocks use Shiki's
`github-dark-high-contrast` theme, and the rehype pass gives wide prose tables `tabindex="0"` so they
are keyboard-scrollable.

The mobile drawer is a modal: opening it marks every other body child `inert`, focus starts on the
first destination, Tab/Shift+Tab wrap (including the "focus was outside" case), and Escape restores
focus to the menu button.

Data tables have an accessible name (`aria-label`) and scoped headers: `TableHead` defaults to
`scope="col"` and `TableRowHead` marks the identifier cell with `scope="row"`.

Phones (375 px) never scroll the page sideways (`mobile.spec.ts`):
- `LineChart` keeps at least 80% of its design width and scrolls inside its panel.
- Wide tables either condense below `sm` (hide a redundant column, tighter cells) or keep their
  first column `sticky`.
- Grid columns holding charts use `minmax(0, 1fr)` / `min-w-0` so a chart can't stretch the page.

## File-size budget

`eslint.config.js` enforces a tiered `max-lines` (`error`, blank lines and comments excluded), run
via `pnpm lint`, in CI and in the pre-commit hook (`lint-staged`):

| Glob | Budget |
|---|---:|
| `src/pages/**`, `src/layouts/**` (`.astro`) | 300 |
| `src/**/components/**` (`.astro`, `.tsx`) | 250 |
| default `src/**` (`.ts`, `.tsx`, `.astro`) | 200 |
| `src/types/**`, `tests/**`, `*.config.*` | off |

When a page or component grows past its budget, extract sections into `features/<area>/components/`
rather than raising the limit. (`apps/api` has its own parallel budget: see `apps/api/README.md` and
`apps/api/eslint.config.js`.)

## Types

`src/types/` holds the API response types, one file per domain behind an `index.ts` barrel (import
from `@/types`). Each file re-exports the matching `apps/api/src/common/types/` file by relative path,
type-only (`export type * from '../../../api/src/common/types/…'`): the API owns the contract, so a
response change is made once there and `astro check` (and the e2e fixtures' `tsc`) fail wherever the web
or its fixtures disagree. No workspace or package is involved; type-only imports are erased at build.
Feature-only view models stay in that feature's `types.ts`.
The web keeps no copy of either model's weights or labels: every Prediction carries `featureInfo` (label, short
label, importance) and each driver's per-feature contributions, for the GP and sprint alike, so
`buildPredictionPageData` turns both into the same view and only the driver table's pace column differs.

## Easter eggs

All hidden interactions are client-side (no extra fetches, no cache-key changes) except the date-based
labels; SSR renders them progressively and `prefers-reduced-motion` disables the motion parts.
Bootstrapped from `lib/easterEggs/index.ts` in `BaseLayout` via `initGlobalEasterEggs()`.

| Trigger | Result |
|---|---|
| Konami code (`↑↑↓↓←→←→BA`) outside form fields | `ThemeCar` does a full-viewport lap + pit-wall radio toast |
| Devtools console on first load | Styled pit-wall hint with the Konami / `/boxbox` clue |
| Theme toggle clicked 3× within 5 s | "Virtual Safety Car deployed" amber banner for ~4 s |
| Logo clicked 7× quickly (desktop sidebar or mobile header) | 2.3 s pit-stop squash + "2.3s" tag + pit-crew toast; the 7th click doesn't navigate |
| Footer hover (or tap on touch) | Tiny timing tower (P1 you / P2 pit wall / P3 the model) |
| Footer in dev builds | "1.6 V6 turbos (allegedly)" |
| `/boxbox`, `/undercut`, `/drs` | Hidden `noindex` radio corners, radio toast on arrival, replay button; also reachable from magic palette searches |
| 404 error car click | Car spins out and the title/message cycle through DNF lines (4th click restores the original); 500 keeps click-to-rev |
| Legend driver avatar clicked 5× (`features/drivers/legendQuotes.ts`) | Avatar flips and reveals the driver's quote (quote markup is SSR hidden) |
| Palette queries (`searchEggs.ts`) | `is that glock`, `el plan`, `simply lovely`, `brawn`, `8 time`, `dotd` (confetti burst) and hidden-route shortcuts (`box box`, `undercut`, `drs`) |
| Prediction driver table | Under-1% win chance gets an "⚡ upset alert" badge |
| Title Fight What-If | A dream scenario where only the new champion was scored adds "…and Ferrari fans dare to dream." |
| Lap chart fastest bar hover (or tap on touch) | Purple glow + flashing `PURPLE` flag |
| Home / prediction labels on April 1 (UTC) | `Win %` becomes `Win % (allegedly)` |
| Footer on May 4 (UTC) | "May the downforce be with you." |
| Random per page view (client-side) | 2% rain chip ("Rain · sector 2 wet · inters advised"), 1% tiny safety car sweep; both skipped under reduced motion |

## Local development

```bash
# from the repo root
pnpm install
cd apps/web
pnpm run dev          # astro dev on :4321
pnpm run build        # production build (also the CI gate)
pnpm run typecheck    # astro check
pnpm run lint         # eslint (max-lines)
```

`pnpm dev` from the repo root runs `apps/web` and `apps/api` together. The web app expects
`PUBLIC_API_URL` pointing at a running API (`http://localhost:8787` by default).
