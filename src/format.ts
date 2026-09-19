/** Concise German text summaries — the model-readable fallback of every tool result. */

import type { Connection, DepartureEntry, Leg, StopTime } from "./types.js";
import { hm, ymd } from "./timefmt.js";

function delaySuffix(st: StopTime): string {
  return st.delayMin != null && st.delayMin !== 0 ? ` +${st.delayMin}'` : "";
}

function platformText(st: StopTime): string {
  if (!st.platform) return "";
  if (st.platformChanged && st.plannedPlatform) {
    return ` Gl. ${st.platform} (geändert, urspr. ${st.plannedPlatform})`;
  }
  return ` Gl. ${st.platform}`;
}

function legLine(leg: Leg): string {
  if (leg.mode === "walk") {
    return `Fussweg ${leg.from.name} → ${leg.to.name} (${leg.walkMin ?? leg.durationMin} min)`;
  }
  const dep = `${hm(leg.from.planned)}${delaySuffix(leg.from)} ${leg.from.name}${platformText(leg.from)}`;
  const arr = `${hm(leg.to.planned)} ${leg.to.name}${platformText(leg.to)}`;
  const ride = `${leg.line ?? "?"}${leg.direction ? ` Ri. ${leg.direction}` : ""}`;
  return `${dep} → ${arr} | ${ride}`;
}

export function formatConnections(
  fromName: string,
  toName: string,
  connections: Connection[],
): string {
  const header = `${fromName} → ${toName}`;
  if (connections.length === 0) {
    return `${header}\n\nKeine Verbindungen gefunden. Stationsnamen mit oev_search_stations prüfen.`;
  }
  const blocks = connections.map((c, i) => {
    const summary =
      `${i + 1}. ${ymd(c.from.planned)} ${hm(c.from.planned)}${delaySuffix(c.from)}` +
      ` → ${hm(c.to.planned)} | ${c.durationMin} min | ${c.transfers} Umstieg(e)`;
    const legs = c.legs.map((l) => `   ${legLine(l)}`).join("\n");
    return `${summary}\n${legs}`;
  });
  return `${header}\n\n${blocks.join("\n")}`;
}

export function formatDepartures(
  station: string,
  type: "departure" | "arrival",
  entries: DepartureEntry[],
): string {
  const header = `${station} — ${type === "arrival" ? "Ankünfte" : "Abfahrten"}`;
  if (entries.length === 0) {
    return `${header}\n\nKeine Einträge gefunden. Stationsname mit oev_search_stations prüfen.`;
  }
  const lines = entries.map((e) => {
    const t = `${hm(e.time.planned)}${delaySuffix(e.time)}`;
    const gl = e.time.platform ? ` Gl. ${e.time.platform}` : "";
    return `${t} ${e.line} → ${e.direction}${gl}`;
  });
  return `${header}\n\n${lines.join("\n")}`;
}

export function formatStations(query: string, stations: { id: string | null; name: string | null }[]): string {
  if (stations.length === 0) {
    return `Keine Stationen für "${query}" gefunden.`;
  }
  return stations
    .filter((s) => s.name)
    .map((s) => `${s.name}${s.id ? ` (${s.id})` : ""}`)
    .join("\n");
}
