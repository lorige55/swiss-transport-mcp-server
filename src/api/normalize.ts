import type {
  Connection,
  DepartureEntry,
  Leg,
  Mode,
  Occupancy,
  StopTime,
} from "../types.js";
import { diffMin, parseDurationMin } from "../timefmt.js";
import type {
  RawCheckpoint,
  RawConnection,
  RawSection,
  RawStationboardEntry,
} from "./raw.js";

const TRAM_CATEGORIES = new Set(["T", "TRAM", "NTR", "M"]);
const BUS_CATEGORIES = new Set(["B", "BUS", "NFB", "NFO", "EXB", "KB", "EV", "RUB", "TX", "NB"]);
const SHIP_CATEGORIES = new Set(["BAT", "BAV", "FAE"]);
const CABLEWAY_CATEGORIES = new Set(["GB", "LB", "PB", "FUN", "SL", "CC"]);

export function modeFromCategory(category: string | null): Mode {
  const c = (category ?? "").toUpperCase();
  if (TRAM_CATEGORIES.has(c)) return "tram";
  if (BUS_CATEGORIES.has(c)) return "bus";
  if (SHIP_CATEGORIES.has(c)) return "ship";
  if (CABLEWAY_CATEGORIES.has(c)) return "cableway";
  return "train";
}

/** "S"/"1" → "S1"; "B"/"648" → "Bus 648"; "IR"/"70" → "IR 70". */
export function lineLabel(category: string | null, num: string | number | null): string {
  const cat = (category ?? "").trim();
  const n = num === null || num === undefined ? "" : String(num).trim();
  const mode = modeFromCategory(cat);
  if (mode === "bus") return n ? `Bus ${n}` : "Bus";
  if (mode === "tram") return n ? `Tram ${n}` : "Tram";
  if (mode === "ship") return n ? `Schiff ${n}` : "Schiff";
  const upper = cat.toUpperCase();
  if ((upper === "S" || upper === "SN") && n) return `${upper}${n}`;
  // Avoid "IR 2626 2626"-style duplication when number is already in the category.
  if (!n) return cat;
  return `${cat} ${n}`.trim();
}

function occupancy(value: number | string | null | undefined): Occupancy {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  const clamped = Math.min(3, Math.max(0, Math.round(n)));
  return clamped as Occupancy;
}

function checkpointToStopTime(cp: RawCheckpoint, role: "departure" | "arrival"): StopTime {
  const planned = role === "departure" ? cp.departure : cp.arrival;
  const prognosisTime =
    role === "departure" ? cp.prognosis?.departure ?? null : cp.prognosis?.arrival ?? null;
  let delayMin: number | null = typeof cp.delay === "number" ? cp.delay : null;
  if (delayMin === null && planned && prognosisTime) {
    delayMin = diffMin(planned, prognosisTime);
  }
  const plannedPlatform = cp.platform && cp.platform !== "" ? cp.platform : null;
  const prognosisPlatform =
    cp.prognosis?.platform && cp.prognosis.platform !== "" ? cp.prognosis.platform : null;
  const platformChanged =
    prognosisPlatform !== null && plannedPlatform !== null && prognosisPlatform !== plannedPlatform;
  return {
    name: cp.station?.name ?? "?",
    id: cp.station?.id ?? null,
    planned: planned ?? null,
    expected: prognosisTime,
    delayMin,
    platform: prognosisPlatform ?? plannedPlatform,
    platformChanged,
    plannedPlatform,
  };
}

/** Intermediate stops of a journey section: passList without first/last, only timed stops. */
function intermediateStops(section: RawSection): StopTime[] {
  const passList = section.journey?.passList;
  if (!passList || passList.length <= 2) return [];
  return passList
    .slice(1, -1)
    .filter((cp) => cp.arrival !== null || cp.departure !== null)
    .map((cp) => checkpointToStopTime(cp, cp.departure !== null ? "departure" : "arrival"));
}

function sectionToLeg(section: RawSection): Leg {
  const from = checkpointToStopTime(section.departure, "departure");
  const to = checkpointToStopTime(section.arrival, "arrival");
  const durationMin =
    from.planned && to.planned ? Math.max(0, diffMin(from.planned, to.planned)) : 0;

  if (!section.journey) {
    const walkMin =
      section.walk?.duration != null
        ? Math.max(1, Math.round(section.walk.duration / 60))
        : Math.max(1, durationMin);
    return {
      mode: "walk",
      line: null,
      category: null,
      direction: null,
      operator: null,
      from,
      to,
      durationMin: durationMin > 0 ? durationMin : walkMin,
      walkMin,
    };
  }

  const j = section.journey;
  return {
    mode: modeFromCategory(j.category),
    line: lineLabel(j.category, j.number),
    category: j.category,
    direction: j.to,
    operator: j.operator,
    from,
    to,
    durationMin,
    stops: intermediateStops(section),
  };
}

export function normalizeConnection(raw: RawConnection, index: number): Connection {
  const from = checkpointToStopTime(raw.from, "departure");
  const to = checkpointToStopTime(raw.to, "arrival");
  return {
    id: `${from.planned ?? index}#${raw.products.join(",")}`,
    from,
    to,
    durationMin: parseDurationMin(raw.duration),
    transfers: raw.transfers,
    legs: raw.sections.map(sectionToLeg),
    occupancy1st: occupancy(raw.capacity1st),
    occupancy2nd: occupancy(raw.capacity2nd),
  };
}

export function normalizeStationboardEntry(raw: RawStationboardEntry, type: "departure" | "arrival"): DepartureEntry {
  return {
    time: checkpointToStopTime(raw.stop, type),
    mode: modeFromCategory(raw.category),
    line: lineLabel(raw.category, raw.number),
    direction: raw.to ?? "?",
    operator: raw.operator,
  };
}
