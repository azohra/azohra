import { cachedTextFetch } from "./cache.js";

export interface ParaglidingSnapshot {
  logbook: {
    flights: number;
    hours: number;
  };
  latestFlight: {
    date: string;
    dateShort: string;
    takeoff: string;
    distanceKm: string;
  };
}

const PARAGLIDING_EXPORT_URL = "https://justin.azohra.com/api/exports/paragliding.md";
const CACHE_TTL_SECONDS = 3600;

export const FALLBACK_PARAGLIDING: ParaglidingSnapshot = {
  logbook: { flights: 243, hours: 270 },
  latestFlight: {
    date: "2026-12-19",
    dateShort: "DEC 19",
    takeoff: "El Peñón",
    distanceKm: "40.4",
  },
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function formatShortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate.trim().toUpperCase();
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTHS[monthIdx];
  return month && Number.isFinite(day) ? `${month} ${day}` : isoDate.trim().toUpperCase();
}

export function parseParaglidingExport(markdown: string): ParaglidingSnapshot | null {
  const ledgerMatch =
    /The logbook records\s+([\d,]+)\s+flights,\s+([\d,.]+)\s+hours/i.exec(markdown);
  const flightLogIdx = markdown.indexOf("### Flight log");
  if (!ledgerMatch || flightLogIdx === -1) return null;

  const flights = Number(ledgerMatch[1]?.replace(/,/g, ""));
  const hours = Math.round(Number(ledgerMatch[2]?.replace(/,/g, "")));
  if (!Number.isFinite(flights) || !Number.isFinite(hours)) return null;

  const afterHeader = markdown.slice(flightLogIdx);
  const rowMatch =
    /\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*([^|]+?)\s*\|\s*([\d,.]+)\s*km\s*\|/m.exec(afterHeader);
  if (!rowMatch) return null;

  const date = rowMatch[1]?.trim() ?? "";
  const route = rowMatch[2]?.trim() ?? "";
  const distanceKm = rowMatch[3]?.trim() ?? "";
  if (!date || !route || !distanceKm) return null;

  // Strip "Takeoff → Landing" down to the takeoff name so it fits the instrument rail.
  const takeoff = route.split(/\s*[→\->]+\s*/)[0]?.trim() || route;

  return {
    logbook: { flights, hours },
    latestFlight: {
      date,
      dateShort: formatShortDate(date),
      takeoff,
      distanceKm,
    },
  };
}

export async function fetchParaglidingSnapshot(
  fetchImpl: typeof fetch = fetch,
): Promise<ParaglidingSnapshot> {
  const text = await cachedTextFetch(PARAGLIDING_EXPORT_URL, CACHE_TTL_SECONDS, fetchImpl);
  if (!text) return FALLBACK_PARAGLIDING;
  return parseParaglidingExport(text) ?? FALLBACK_PARAGLIDING;
}
