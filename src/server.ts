import {
  McpServer,
  type CallToolResult,
  type ReadResourceResult,
} from "@modelcontextprotocol/server";
import {
  registerAppTool,
  registerAppResource,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { apiGet, TransportApiError } from "./api/client.js";
import {
  normalizeConnection,
  normalizeStationboardEntry,
} from "./api/normalize.js";
import type {
  RawConnectionsResponse,
  RawLocationsResponse,
  RawStationboardResponse,
} from "./api/raw.js";
import { formatConnections, formatDepartures, formatStations } from "./format.js";
import { shiftLocal } from "./timefmt.js";
import type { Connection, ConnectionQuery, ViewData } from "./types.js";
import { VIEW_HTML } from "./generated/view-html.js";

const RESOURCE_URI = "ui://oev/view.html";

const TRANSPORTATIONS = ["train", "tram", "ship", "bus", "cableway"] as const;

const connectionQueryShape = {
  from: z.string().min(1).describe("Departure station name, e.g. 'Zürich HB'"),
  to: z.string().min(1).describe("Arrival station name"),
  via: z.array(z.string().min(1)).max(5).optional().describe("Via stations"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Date YYYY-MM-DD (default: today)"),
  time: z
    .string()
    .regex(/^\d{1,2}:\d{2}$/)
    .optional()
    .describe("Time HH:MM (default: now)"),
  isArrivalTime: z
    .boolean()
    .optional()
    .describe("Interpret time as arrival time instead of departure time"),
  transportations: z
    .array(z.enum(TRANSPORTATIONS))
    .optional()
    .describe("Restrict to these transport modes"),
};

function errorResult(error: unknown): CallToolResult {
  const message =
    error instanceof TransportApiError
      ? error.message
      : "Unexpected server error, try again shortly.";
  return { content: [{ type: "text", text: message }], isError: true };
}

async function fetchConnections(
  query: ConnectionQuery,
  opts: { date?: string; time?: string; isArrivalTime?: boolean } = {},
): Promise<{ connections: Connection[]; fromName: string; toName: string }> {
  const res = await apiGet<RawConnectionsResponse>("/connections", {
    from: query.from,
    to: query.to,
    via: query.via,
    date: opts.date ?? query.date,
    time: opts.time ?? query.time,
    isArrivalTime: (opts.isArrivalTime ?? query.isArrivalTime) ? 1 : undefined,
    transportations: query.transportations,
    limit: 6,
  });
  const connections = (res.connections ?? []).map(normalizeConnection);
  const fromName = res.from?.name ?? connections[0]?.from.name ?? query.from;
  const toName = res.to?.name ?? connections[0]?.to.name ?? query.to;
  return { connections, fromName, toName };
}

function connectionsResult(
  query: ConnectionQuery,
  fromName: string,
  toName: string,
  connections: Connection[],
): CallToolResult {
  const viewData: ViewData = {
    kind: "connections",
    query,
    fromName,
    toName,
    connections,
  };
  return {
    content: [{ type: "text", text: formatConnections(fromName, toName, connections) }],
    structuredContent: viewData as unknown as Record<string, unknown>,
  };
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "ÖV Connector — Swiss Public Transport",
    version: "0.1.0",
  });

  registerAppTool(
    server,
    "oev_search_connections",
    {
      title: "Verbindungen suchen",
      description:
        "Search Swiss public transport connections from A to B (data: transport.opendata.ch). " +
        "Returns the next connections with legs, delays, platforms and occupancy, rendered as an interactive timetable.",
      inputSchema: z.object(connectionQueryShape),
      _meta: { ui: { resourceUri: RESOURCE_URI } },
    },
    async (args): Promise<CallToolResult> => {
      const query: ConnectionQuery = {
        from: args.from,
        to: args.to,
        via: args.via,
        date: args.date,
        time: args.time,
        isArrivalTime: args.isArrivalTime,
        transportations: args.transportations,
      };
      try {
        const { connections, fromName, toName } = await fetchConnections(query);
        if (connections.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `Keine Verbindungen von "${query.from}" nach "${query.to}" gefunden. Stationsnamen mit oev_search_stations prüfen.`,
              },
            ],
            isError: true,
          };
        }
        return connectionsResult(query, fromName, toName, connections);
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  registerAppTool(
    server,
    "oev_connections_page",
    {
      title: "Frühere/spätere Verbindungen",
      description:
        "Page through connections: direction 'later' returns connections departing after refTime, " +
        "'earlier' returns connections arriving before refTime. Called by the UI, not the model.",
      inputSchema: z.object({
        ...connectionQueryShape,
        direction: z.enum(["earlier", "later"]),
        refTime: z
          .string()
          .min(16)
          .describe(
            "Boundary ISO time with offset: for 'later' the departure of the last shown connection, for 'earlier' the arrival of the first shown connection",
          ),
      }),
      _meta: { ui: { resourceUri: RESOURCE_URI, visibility: ["app"] } },
    },
    async (args): Promise<CallToolResult> => {
      const query: ConnectionQuery = {
        from: args.from,
        to: args.to,
        via: args.via,
        transportations: args.transportations,
      };
      try {
        const ref = Date.parse(args.refTime);
        let result;
        if (args.direction === "later") {
          const shifted = shiftLocal(args.refTime, 1);
          result = await fetchConnections(query, { ...shifted, isArrivalTime: false });
          result.connections = result.connections.filter(
            (c) => c.from.planned !== null && Date.parse(c.from.planned) > ref,
          );
        } else {
          const shifted = shiftLocal(args.refTime, -1);
          result = await fetchConnections(query, { ...shifted, isArrivalTime: true });
          result.connections = result.connections.filter(
            (c) => c.to.planned !== null && Date.parse(c.to.planned) < ref,
          );
        }
        return connectionsResult(query, result.fromName, result.toName, result.connections);
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  registerAppTool(
    server,
    "oev_get_departures",
    {
      title: "Abfahrtstafel",
      description:
        "Departure or arrival board of a Swiss public transport station (data: transport.opendata.ch), " +
        "rendered as an interactive board.",
      inputSchema: z.object({
        station: z.string().min(1).describe("Station name, e.g. 'Luzern'"),
        type: z
          .enum(["departure", "arrival"])
          .optional()
          .describe("Board type (default: departure)"),
        limit: z.number().int().min(1).max(30).optional().describe("Number of entries (default 12)"),
        transportations: z
          .array(z.enum(TRANSPORTATIONS))
          .optional()
          .describe("Restrict to these transport modes"),
      }),
      _meta: { ui: { resourceUri: RESOURCE_URI } },
    },
    async (args): Promise<CallToolResult> => {
      const type = args.type ?? "departure";
      try {
        const res = await apiGet<RawStationboardResponse>("/stationboard", {
          station: args.station,
          type,
          limit: args.limit ?? 12,
          transportations: args.transportations,
        });
        const stationName = res.station?.name ?? args.station;
        const entries = (res.stationboard ?? []).map((e) =>
          normalizeStationboardEntry(e, type),
        );
        if (entries.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `Keine Einträge für "${args.station}" gefunden. Stationsname mit oev_search_stations prüfen.`,
              },
            ],
            isError: true,
          };
        }
        const viewData: ViewData = { kind: "departures", station: stationName, type, entries };
        return {
          content: [{ type: "text", text: formatDepartures(stationName, type, entries) }],
          structuredContent: viewData as unknown as Record<string, unknown>,
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  server.registerTool(
    "oev_search_stations",
    {
      title: "Stationen suchen",
      description:
        "Resolve ambiguous or partial Swiss station names to exact station names and IDs (transport.opendata.ch /locations).",
      inputSchema: z.object({
        query: z.string().min(1).describe("Partial or full station name"),
      }),
    },
    async (args): Promise<CallToolResult> => {
      try {
        const res = await apiGet<RawLocationsResponse>("/locations", { query: args.query });
        const stations = (res.stations ?? []).filter((s) => s.id !== null).slice(0, 10);
        return {
          content: [{ type: "text", text: formatStations(args.query, stations) }],
        };
      } catch (e) {
        return errorResult(e);
      }
    },
  );

  registerAppResource(
    server,
    "oev-view",
    RESOURCE_URI,
    { mimeType: RESOURCE_MIME_TYPE },
    async (): Promise<ReadResourceResult> => ({
      contents: [{ uri: RESOURCE_URI, mimeType: RESOURCE_MIME_TYPE, text: VIEW_HTML }],
    }),
  );

  return server;
}
