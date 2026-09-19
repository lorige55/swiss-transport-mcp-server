<script setup lang="ts">
import { inject, onMounted, ref, watchEffect } from "vue";
import {
  App as McpApp,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import type { Connection, ViewData } from "../src/types";
import { hm, ymd } from "../src/timefmt";
import ConnectionsView from "./views/ConnectionsView.vue";
import DeparturesView from "./views/DeparturesView.vue";

const mcp = ref<McpApp | null>(null);
const hostContext = ref<McpUiHostContext | undefined>();
const status = ref<"loading" | "ready" | "error">("loading");
const errorText = ref("");
const viewData = ref<ViewData | null>(null);
const pagingBusy = ref(false);
const pagingNote = ref("");

const fixture = inject<string | null>("fixture", null);

watchEffect(() => {
  const ctx = hostContext.value;
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx?.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
});

interface ToolResultLike {
  isError?: boolean;
  content?: { type: string; text?: string }[];
  structuredContent?: unknown;
}

function applyToolResult(result: ToolResultLike): void {
  const data = result.structuredContent as ViewData | undefined;
  if (!result.isError && data && (data.kind === "connections" || data.kind === "departures")) {
    viewData.value = data;
    status.value = "ready";
    return;
  }
  const text = result.content?.find((c) => c.type === "text")?.text;
  errorText.value = text ?? "Unbekannter Fehler.";
  status.value = "error";
}

onMounted(async () => {
  if (fixture) {
    await loadFixture(fixture);
    return;
  }
  const instance = new McpApp({ name: "ÖV Connector", version: "0.1.0" });
  instance.ontoolresult = (params) => {
    applyToolResult(params as ToolResultLike);
  };
  instance.ontoolcancelled = () => {
    if (status.value === "loading") {
      errorText.value = "Anfrage abgebrochen.";
      status.value = "error";
    }
  };
  instance.onerror = (e) => console.error("MCP app error:", e);
  instance.onhostcontextchanged = (params) => {
    hostContext.value = { ...hostContext.value, ...params };
  };
  await instance.connect();
  mcp.value = instance;
  hostContext.value = instance.getHostContext();
});

async function loadFixture(name: string): Promise<void> {
  if (!import.meta.env.DEV) return;
  const { normalizeConnection, normalizeStationboardEntry } = await import(
    "../src/api/normalize"
  );
  if (name === "departures") {
    const raw = (await import("./fixtures/stationboard-huenenberg.json")).default;
    viewData.value = {
      kind: "departures",
      station: raw.station.name ?? "?",
      type: "departure",
      entries: raw.stationboard.map((e) => normalizeStationboardEntry(e, "departure")),
    };
  } else {
    const raw = (await import("./fixtures/connections-huenenberg-zhb.json")).default;
    const connections = raw.connections.map(normalizeConnection);
    viewData.value = {
      kind: "connections",
      query: { from: "Hünenberg See", to: "Zürich HB" },
      fromName: "Hünenberg See",
      toName: "Zürich HB",
      connections,
    };
  }
  status.value = "ready";
}

async function page(direction: "earlier" | "later"): Promise<void> {
  const data = viewData.value;
  if (!mcp.value || !data || data.kind !== "connections" || pagingBusy.value) return;
  const list = data.connections;
  const refTime =
    direction === "later"
      ? list[list.length - 1]?.from.planned
      : list[0]?.to.planned;
  if (!refTime) return;
  pagingBusy.value = true;
  pagingNote.value = "";
  try {
    const result = await mcp.value.callServerTool({
      name: "oev_connections_page",
      arguments: {
        from: data.query.from,
        to: data.query.to,
        via: data.query.via,
        transportations: data.query.transportations,
        direction,
        refTime,
      },
    });
    const next = result.structuredContent as ViewData | undefined;
    if (!result.isError && next?.kind === "connections" && next.connections.length > 0) {
      viewData.value = next;
    } else if (result.isError) {
      const text = result.content?.find((c) => c.type === "text");
      pagingNote.value =
        (text && "text" in text ? (text.text as string) : undefined) ??
        "Laden fehlgeschlagen.";
    } else {
      pagingNote.value =
        direction === "later"
          ? "Keine späteren Verbindungen gefunden."
          : "Keine früheren Verbindungen gefunden.";
    }
  } catch (e) {
    console.error(e);
    pagingNote.value = "Laden fehlgeschlagen. Bitte erneut versuchen.";
  } finally {
    pagingBusy.value = false;
  }
}

async function onSelectConnection(connection: Connection): Promise<void> {
  if (!mcp.value || !viewData.value || viewData.value.kind !== "connections") return;
  const legs = connection.legs
    .filter((l) => l.mode !== "walk")
    .map((l) => l.line)
    .join(", ");
  const summary =
    `Der Nutzer betrachtet diese Verbindung: ${viewData.value.fromName} → ${viewData.value.toName}, ` +
    `${ymd(connection.from.planned)} ab ${hm(connection.from.planned)}` +
    (connection.from.delayMin ? ` (+${connection.from.delayMin}')` : "") +
    ` an ${hm(connection.to.planned)}, ${connection.durationMin} min, ` +
    `${connection.transfers} Umstieg(e), Züge/Linien: ${legs}.`;
  try {
    await mcp.value.updateModelContext({
      content: [{ type: "text", text: summary }],
    });
  } catch (e) {
    console.error("updateModelContext failed:", e);
  }
}
</script>

<template>
  <main class="root">
    <!-- Loading skeleton -->
    <div v-if="status === 'loading'" class="skeletons" aria-label="Lädt…">
      <div v-for="i in 3" :key="i" class="skeleton-card">
        <div class="skeleton-line w40"></div>
        <div class="skeleton-line w100"></div>
        <div class="skeleton-line w60"></div>
      </div>
    </div>

    <div v-else-if="status === 'error'" class="error-box" role="alert">
      <p class="error-title">Daten konnten nicht geladen werden</p>
      <p class="error-text">{{ errorText }}</p>
    </div>

    <ConnectionsView
      v-else-if="viewData?.kind === 'connections'"
      :data="viewData"
      :paging-busy="pagingBusy"
      :paging-note="pagingNote"
      @page="page"
      @select="onSelectConnection"
    />
    <DeparturesView v-else-if="viewData?.kind === 'departures'" :data="viewData" />
  </main>
</template>

<style scoped>
.root {
  padding: 12px;
  max-width: 720px;
  margin: 0 auto;
}

.skeleton-card {
  background: var(--surface);
  border-radius: var(--radius-card);
  padding: 16px;
  margin-bottom: 8px;
}

.skeleton-line {
  height: 14px;
  border-radius: 7px;
  background: var(--surface-2);
  margin-bottom: 10px;
  animation: pulse 1.4s ease-in-out infinite;
}

.skeleton-line.w40 { width: 40%; }
.skeleton-line.w100 { width: 100%; }
.skeleton-line.w60 { width: 60%; margin-bottom: 0; }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

.error-box {
  background: var(--surface);
  border-radius: var(--radius-card);
  padding: 20px 16px;
  text-align: center;
}

.error-title {
  font-weight: 600;
  margin: 0 0 6px;
}

.error-text {
  color: var(--muted);
  margin: 0;
  white-space: pre-wrap;
}
</style>
