/**
 * Thin fetch wrapper for https://transport.opendata.ch/v1.
 * Web APIs only — runs unchanged on Cloudflare Workers.
 */

const BASE_URL = "https://transport.opendata.ch/v1";
const TIMEOUT_MS = 10_000;

export type ApiParams = Record<
  string,
  string | number | boolean | readonly (string | number)[] | undefined
>;

/** Error whose `message` is safe and useful to show to the model. */
export class TransportApiError extends Error {}

export function buildUrl(path: string, params: ApiParams): string {
  const url = new URL(BASE_URL + path);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) url.searchParams.append(`${key}[]`, String(v));
    } else {
      url.searchParams.append(key, String(value));
    }
  }
  return url.toString();
}

export async function apiGet<T>(path: string, params: ApiParams): Promise<T> {
  const url = buildUrl(path, params);
  let res: Response;
  try {
    // cf hint caches identical queries for 30 s at the edge to protect the
    // transport.opendata.ch rate limit; ignored outside Workers.
    const init: RequestInit & { cf?: Record<string, unknown> } = {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cf: { cacheTtl: 30, cacheEverything: true },
    };
    res = await fetch(url, init);
  } catch {
    throw new TransportApiError(
      "Transport API not reachable, try again shortly.",
    );
  }
  if (res.status === 429) {
    throw new TransportApiError("Rate limit reached, wait a minute and retry.");
  }
  if (!res.ok) {
    throw new TransportApiError(
      `Transport API returned HTTP ${res.status}. Verify the station names with oev_search_stations and retry.`,
    );
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new TransportApiError(
      "Transport API returned an unreadable response, try again shortly.",
    );
  }
}
