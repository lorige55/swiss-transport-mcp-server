/**
 * Time helpers that operate purely on ISO strings with offset
 * ("2026-09-19T14:05:00+0200"). Swiss local time is always the
 * first 16 characters; the runtime time zone is never consulted.
 */

/** "2026-09-19T14:05:00+0200" → "14:05" */
export function hm(iso: string | null): string {
  if (!iso || iso.length < 16) return "–";
  return iso.slice(11, 16);
}

/** "2026-09-19T14:05:00+0200" → "2026-09-19" */
export function ymd(iso: string | null): string {
  if (!iso || iso.length < 10) return "";
  return iso.slice(0, 10);
}

/** "00d00:25:00" → 25 */
export function parseDurationMin(duration: string | null | undefined): number {
  if (!duration) return 0;
  const m = /^(\d+)d(\d+):(\d+):(\d+)$/.exec(duration);
  if (!m) return 0;
  return Number(m[1]) * 1440 + Number(m[2]) * 60 + Number(m[3]);
}

/** Minutes between two ISO-with-offset instants (absolute difference of instants). */
export function diffMin(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60_000);
}

/**
 * Shift the local wall-clock part of an ISO-with-offset string by `delta`
 * minutes, returning { date: "YYYY-MM-DD", time: "HH:MM" } in Swiss local
 * time. The offset is irrelevant: the local components are treated as UTC
 * internally so no runtime time zone leaks in.
 */
export function shiftLocal(iso: string, deltaMin: number): { date: string; time: string } {
  const y = Number(iso.slice(0, 4));
  const mo = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  const h = Number(iso.slice(11, 13));
  const mi = Number(iso.slice(14, 16));
  const t = Date.UTC(y, mo - 1, d, h, mi + deltaMin);
  const dt = new Date(t);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`,
    time: `${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`,
  };
}
