import {
  loadStationFeed,
  workersCache,
  type ServerEnvironment,
  type StationConfigInput,
} from "@azohra/meteo.station/server";

export interface WindReading {
  station: string;
  elevationM: number;
  speedKmh: number | null;
  directionLabel: string | null;
  observedAt: string | null;
  live: boolean;
}

const KOOTENAY_STATIONS: readonly StationConfigInput[] = [
  {
    vendor: "windnerd",
    id: "dundee",
    name: "Mt. Dundee",
    stationKey: "dundee",
    locationId: 240,
    elevationM: 1476,
    latitude: 49.291977,
    longitude: -117.183569,
    timeZone: "America/Vancouver",
    hasTemperature: true,
    hasBattery: true,
  },
  {
    vendor: "windnerd",
    id: "erie",
    name: "Mt. Erie",
    stationKey: "erie",
    locationId: 239,
    elevationM: 1246,
    latitude: 49.204789,
    longitude: -117.406951,
    timeZone: "America/Vancouver",
    hasTemperature: true,
    hasBattery: true,
  },
  {
    vendor: "campbell",
    id: "top-of-granite",
    name: "Top of Granite",
    elevationM: 2075,
    baseUrl: "http://redresort.fortiddns.com:30001/.",
    source: "RMRWS01:Wind Station",
    pageUrl: "http://gweather.redresort.com",
    timeZone: "America/Vancouver",
  },
];

const COMPASS_POINTS = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSW",
  "SW",
  "WSW",
  "W",
  "WNW",
  "NW",
  "NNW",
] as const;

export function degreesToCompass(deg: number | null | undefined): string | null {
  if (deg == null || !Number.isFinite(deg)) return null;
  const normalized = ((deg % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return COMPASS_POINTS[index] ?? null;
}

export function selectStationWind(
  stations: ReadonlyArray<{
    name: string;
    elevationM: number | null;
    status: string;
    reading: {
      observedAt: string;
      windAvgMps: number | null;
      windDirectionDeg: number | null;
    } | null;
  }>,
): WindReading {
  for (const station of stations) {
    if (station.status !== "ok" || !station.reading) continue;
    const avgMps = station.reading.windAvgMps;
    if (avgMps == null || !Number.isFinite(avgMps)) continue;
    const speedKmh = Math.round(avgMps * 3.6);
    const directionLabel = speedKmh < 2 ? "calm" : degreesToCompass(station.reading.windDirectionDeg);
    return {
      station: station.name,
      elevationM: station.elevationM ?? 1476,
      speedKmh,
      directionLabel,
      observedAt: station.reading.observedAt,
      live: true,
    };
  }
  return {
    station: "Mt. Dundee",
    elevationM: 1476,
    speedKmh: null,
    directionLabel: null,
    observedAt: null,
    live: false,
  };
}

export async function fetchKootenayWind(environment?: ServerEnvironment): Promise<WindReading> {
  try {
    const cache = workersCache();
    const env: ServerEnvironment = environment ?? {
      ...(cache ? { cache } : {}),
      userAgent: "azohra-card/1.0 (+https://card.azohra.com)",
    };
    const feed = await loadStationFeed({
      stations: [...KOOTENAY_STATIONS],
      environment: env,
    });
    return selectStationWind(feed.stations);
  } catch {
    return {
      station: "Mt. Dundee",
      elevationM: 1476,
      speedKmh: null,
      directionLabel: null,
      observedAt: null,
      live: false,
    };
  }
}
