/**
 * Shared types between the MCP server and the UI.
 * Times are ISO 8601 strings with a fixed Swiss offset (e.g. "2026-09-19T14:05:00+0200").
 * They must always be formatted by string slicing, never via the runtime time zone.
 */

export type Mode = "train" | "tram" | "bus" | "ship" | "cableway" | "walk";

export interface StopTime {
  name: string;
  id: string | null;
  /** Planned time, ISO with offset. */
  planned: string | null;
  /** Real-time expected time, ISO with offset. */
  expected: string | null;
  delayMin: number | null;
  /** Effective platform (real-time if changed). */
  platform: string | null;
  platformChanged: boolean;
  /** Original planned platform when a change was announced. */
  plannedPlatform: string | null;
}

export interface Leg {
  mode: Mode;
  /** Display label, e.g. "IR 70", "S1", "Bus 648". Null for walk legs. */
  line: string | null;
  category: string | null;
  direction: string | null;
  operator: string | null;
  from: StopTime;
  to: StopTime;
  durationMin: number;
  /** Intermediate stops (without origin/destination of the leg). */
  stops?: StopTime[];
  walkMin?: number;
}

export type Occupancy = 0 | 1 | 2 | 3 | null;

export interface Connection {
  id: string;
  from: StopTime;
  to: StopTime;
  durationMin: number;
  transfers: number;
  legs: Leg[];
  occupancy1st: Occupancy;
  occupancy2nd: Occupancy;
}

export interface ConnectionQuery {
  from: string;
  to: string;
  via?: string[];
  /** YYYY-MM-DD */
  date?: string;
  /** HH:MM */
  time?: string;
  isArrivalTime?: boolean;
  transportations?: string[];
}

export interface DepartureEntry {
  time: StopTime;
  mode: Mode;
  line: string;
  direction: string;
  operator: string | null;
}

export type ViewData =
  | {
      kind: "connections";
      query: ConnectionQuery;
      fromName: string;
      toName: string;
      connections: Connection[];
    }
  | {
      kind: "departures";
      station: string;
      type: "departure" | "arrival";
      entries: DepartureEntry[];
    };
