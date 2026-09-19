# ÖV Connector — Swiss Public Transport MCP App

An [MCP App](https://github.com/modelcontextprotocol/ext-apps) for Swiss public transport:
tool results render as an interactive, mobile-app-style timetable UI directly inside Claude
chat (web + mobile + desktop). Runs on Cloudflare Workers. Data:
[transport.opendata.ch](https://transport.opendata.ch) (public, no API key).

## Architecture

```
src/
  server.ts          createServer(): MCP tools + UI resource (stateless factory)
  worker.ts          Worker entry: POST /mcp → createMcpHandler(createServer), GET / → health
  api/client.ts      transport.opendata.ch fetch wrapper (10 s timeout, 429/5xx mapping,
                     30 s edge caching via cf fetch options)
  api/raw.ts         raw API response types
  api/normalize.ts   raw API → normalized types (modes, delays, platforms, walk legs, stops)
  format.ts          concise German text summaries (model-readable fallback)
  timefmt.ts         ISO-string time helpers (slice-based, never runtime time zone)
  types.ts           shared types (server AND ui)
  generated/         view-html.ts — UI bundle embedded at build time (generated)
ui/
  App.vue            host connection, theme, state, paging, updateModelContext
  views/             ConnectionsView, DeparturesView
  components/        ConnectionCard, JourneyBar, LineBadge, StopTimeline, DelayTag, OccupancyIcon
  styles.css         design tokens (light/dark via host data-theme + prefers-color-scheme)
  fixtures/          captured real API responses (used by unit tests and dev fixture mode)
```

- **UI stack**: Vue 3 + Vite + `vite-plugin-singlefile` → one self-contained HTML string,
  embedded into the Worker bundle by `scripts/embed-html.mjs` (Workers have no filesystem).
- **Stateless**: `createServer()` is called per request by `createMcpHandler` from the
  Cloudflare `agents` SDK (`agents/mcp/server`). No Durable Objects, no `McpAgent`
  (deprecated).
- **One UI resource** `ui://oev/view.html` serves both views; the view picks the layout from
  `structuredContent.kind`.

### SDK compatibility (checked before coding)

`@modelcontextprotocol/ext-apps@2.0.0` requires the split MCP SDK v2 packages
(`@modelcontextprotocol/server@^2.0.0`); `agents@0.24.0` peer-pins exactly
`@modelcontextprotocol/server@2.0.0`. Therefore this project uses the **v2 stateless path**:
`createMcpHandler(createServer)`. All three packages are pinned exact in `package.json`.

## Tools

| Tool | Visible to | UI | Purpose |
|---|---|---|---|
| `oev_search_connections` | model | yes | A → B connections |
| `oev_get_departures` | model | yes | Departure/arrival board |
| `oev_search_stations` | model | no | Resolve ambiguous names |
| `oev_connections_page` | app only | – | "Früher"/"Später" paging from the UI |

Every UI tool returns both `content` (concise German text, fallback for non-UI hosts) and
`structuredContent` (normalized `ViewData` for the UI).

Paging: "Später" re-queries with time = last shown departure + 1 min; "Früher" uses
`isArrivalTime=1` with time = first shown arrival − 1 min; results are filtered against the
boundary so no shown connection repeats.

## Local development

```bash
npm install
npm run build        # UI build + embed + vue-tsc + tsc + test typecheck
npm test             # vitest unit tests for normalize/format/timefmt against fixtures
npm run dev          # UI build + wrangler dev → http://localhost:8787/mcp
```

UI-only dev with fixture data (no host needed):

```bash
npx vite             # then open http://localhost:5173/ui/?fixture=connections
                     #            or  .../ui/?fixture=departures
```

Interactive testing against a real MCP Apps host: clone
[ext-apps](https://github.com/modelcontextprotocol/ext-apps), build+run
`examples/basic-host` with `SERVERS='["http://localhost:8787/mcp"]'`, open
http://localhost:8080.

## Deploy

```bash
npx wrangler login   # once
npm run deploy       # build + wrangler deploy
```

Then in claude.ai → Settings → Connectors → Add custom connector →
`https://swiss-transport-mcp-server.<account>.workers.dev/mcp`.

No authentication: the upstream API is public and the server holds no secrets or state.
`createMcpHandler` validates browser `Origin` headers by default but accepts server-to-server
requests without an Origin header (Claude's connector calls).

## Known limitations / deviations from the build plan

- **`oev_journey_stops` was not implemented as a tool**: the `/connections` response already
  contains `sections[].journey.passList`, so intermediate stops ship inline in
  `structuredContent` and the "Zwischenhalte anzeigen" toggle is purely client-side. The plan
  itself scoped that tool as "(if not already in the connection payload)".
- `StopTime` gained a `plannedPlatform` field beyond the planned type, needed to render
  "Gl. 5 (geändert, urspr. 4)".
- Cancelled connections/legs: transport.opendata.ch does not expose a reliable cancellation
  flag on the fields we read; cancelled-leg styling is not implemented in v1.
- Ticket prices/booking and OJP 2.0 are out of scope (v1); `src/api/` is isolated so the
  backend can be swapped later.
- TypeScript is pinned to 5.x because `vue-tsc` is not yet compatible with TypeScript 7.
