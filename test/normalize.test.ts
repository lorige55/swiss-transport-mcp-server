import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  lineLabel,
  modeFromCategory,
  normalizeConnection,
  normalizeStationboardEntry,
} from "../src/api/normalize.js";
import { hm, parseDurationMin, shiftLocal, ymd } from "../src/timefmt.js";
import { formatConnections, formatDepartures } from "../src/format.js";
import type {
  RawConnection,
  RawConnectionsResponse,
  RawStationboardResponse,
} from "../src/api/raw.js";

function fixture<T>(name: string): T {
  const p = path.join(import.meta.dirname, "..", "ui", "fixtures", name);
  return JSON.parse(readFileSync(p, "utf8")) as T;
}

const zugZhb = fixture<RawConnectionsResponse>("connections-zug-zhb.json");
const huenenbergZhb = fixture<RawConnectionsResponse>("connections-huenenberg-zhb.json");
const board = fixture<RawStationboardResponse>("stationboard-huenenberg.json");

describe("timefmt", () => {
  it("formats HH:MM by slicing, ignoring runtime time zone", () => {
    expect(hm("2026-09-19T14:05:00+0200")).toBe("14:05");
    expect(ymd("2026-09-19T14:05:00+0200")).toBe("2026-09-19");
    expect(hm(null)).toBe("–");
  });

  it("parses API durations", () => {
    expect(parseDurationMin("00d00:25:00")).toBe(25);
    expect(parseDurationMin("01d02:03:00")).toBe(1563);
    expect(parseDurationMin(null)).toBe(0);
  });

  it("shifts local wall-clock time without time zone conversion", () => {
    expect(shiftLocal("2026-09-19T14:29:00+0200", 1)).toEqual({
      date: "2026-09-19",
      time: "14:30",
    });
    expect(shiftLocal("2026-09-19T00:00:00+0200", -1)).toEqual({
      date: "2026-09-18",
      time: "23:59",
    });
  });
});

describe("mode and line mapping", () => {
  it("maps categories to modes", () => {
    expect(modeFromCategory("IR")).toBe("train");
    expect(modeFromCategory("S")).toBe("train");
    expect(modeFromCategory("B")).toBe("bus");
    expect(modeFromCategory("NFB")).toBe("bus");
    expect(modeFromCategory("T")).toBe("tram");
    expect(modeFromCategory("BAT")).toBe("ship");
    expect(modeFromCategory("FUN")).toBe("cableway");
    expect(modeFromCategory(null)).toBe("train");
  });

  it("builds line labels", () => {
    expect(lineLabel("IR", "70")).toBe("IR 70");
    expect(lineLabel("S", "1")).toBe("S1");
    expect(lineLabel("B", "648")).toBe("Bus 648");
    expect(lineLabel("T", 4)).toBe("Tram 4");
  });
});

describe("normalizeConnection", () => {
  it("normalizes a direct connection with delay", () => {
    const first = zugZhb.connections[0]!;
    const c = normalizeConnection(first, 0);
    expect(c.from.name).toBe("Zug");
    expect(c.to.name).toBe("Zürich HB");
    expect(c.durationMin).toBe(21);
    expect(c.transfers).toBe(0);
    expect(c.legs).toHaveLength(1);
    expect(c.legs[0]!.mode).toBe("train");
    expect(c.legs[0]!.line).toBe("IR 70");
    // Fixture captured with a 1' delay and a prognosis departure.
    expect(c.from.delayMin).toBe(1);
    expect(c.from.expected).not.toBeNull();
  });

  it("normalizes walk legs with minutes from seconds", () => {
    const withWalk = huenenbergZhb.connections[0]!;
    const c = normalizeConnection(withWalk, 0);
    const walk = c.legs.find((l) => l.mode === "walk");
    expect(walk).toBeDefined();
    expect(walk!.walkMin).toBe(3); // fixture: 180 s
    expect(walk!.line).toBeNull();
  });

  it("extracts intermediate stops only with times", () => {
    const first = zugZhb.connections[0]!;
    const c = normalizeConnection(first, 0);
    const stops = c.legs[0]!.stops ?? [];
    // Zimmerberg-Basistunnel has no planned time and must be dropped.
    expect(stops.every((s) => s.planned !== null)).toBe(true);
  });

  it("handles missing prognosis", () => {
    const raw: RawConnection = JSON.parse(JSON.stringify(zugZhb.connections[0]));
    raw.from.prognosis = null;
    raw.from.delay = null;
    const c = normalizeConnection(raw, 0);
    expect(c.from.delayMin).toBeNull();
    expect(c.from.expected).toBeNull();
  });

  it("flags platform changes", () => {
    const raw: RawConnection = JSON.parse(JSON.stringify(zugZhb.connections[0]));
    raw.from.platform = "4";
    raw.from.prognosis = { ...raw.from.prognosis!, platform: "5" };
    const c = normalizeConnection(raw, 0);
    expect(c.from.platform).toBe("5");
    expect(c.from.platformChanged).toBe(true);
    expect(c.from.plannedPlatform).toBe("4");
  });
});

describe("normalizeStationboardEntry", () => {
  it("normalizes bus departures", () => {
    const e = normalizeStationboardEntry(board.stationboard[0]!, "departure");
    expect(e.mode).toBe("bus");
    expect(e.line).toBe("Bus 648");
    expect(e.direction).toBe("Knonau, Bahnhof");
    expect(e.time.planned).not.toBeNull();
  });
});

describe("format", () => {
  it("renders the connections text summary", () => {
    const c = normalizeConnection(zugZhb.connections[0]!, 0);
    const text = formatConnections("Zug", "Zürich HB", [c]);
    expect(text).toContain("Zug → Zürich HB");
    expect(text).toContain("| 21 min | 0 Umstieg(e)");
    expect(text).toContain("IR 70 Ri. Zürich HB");
  });

  it("renders walk legs in text", () => {
    const c = normalizeConnection(huenenbergZhb.connections[0]!, 0);
    const text = formatConnections("Hünenberg See", "Zürich HB", [c]);
    expect(text).toMatch(/Fussweg .* → .* \(\d+ min\)/);
  });

  it("renders the departures text summary", () => {
    const entries = board.stationboard
      .slice(0, 3)
      .map((e) => normalizeStationboardEntry(e, "departure"));
    const text = formatDepartures("Hünenberg, Seeblick", "departure", entries);
    expect(text).toContain("Hünenberg, Seeblick — Abfahrten");
    expect(text).toContain("Bus 648 → Knonau, Bahnhof");
  });
});
