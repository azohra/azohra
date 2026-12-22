import { describe, expect, it } from "vitest";
import { renderProfileCardSvg, type CardData } from "../src/render.js";
import { formatShortDate, parseParaglidingExport } from "../src/sources/paragliding.js";
import { normalizeReleaseTag, parseLatestAtomRelease } from "../src/sources/releases.js";
import { degreesToCompass, selectStationWind } from "../src/sources/wind.js";
import { handleRequest } from "../src/worker.js";

const SAMPLE_DATA: CardData = {
  wind: {
    station: "Mt. Dundee",
    elevationM: 1476,
    speedKmh: 14,
    directionLabel: "SW",
    observedAt: "2026-12-22T22:00:00Z",
    live: true,
  },
  paragliding: {
    logbook: { flights: 243, hours: 270 },
    latestFlight: {
      date: "2026-12-19",
      dateShort: "DEC 19",
      takeoff: "El Peñón",
      distanceKm: "40.4",
    },
  },
  release: {
    repo: "yaml.sh",
    version: "v1.19.3",
    updatedAt: "2026-12-22T21:52:46Z",
  },
};

describe("wind selection and compass formatting", () => {
  it("converts degrees to 16-point compass labels", () => {
    expect(degreesToCompass(0)).toBe("N");
    expect(degreesToCompass(225)).toBe("SW");
    expect(degreesToCompass(316.6)).toBe("NW");
    expect(degreesToCompass(359.5)).toBe("N");
    expect(degreesToCompass(null)).toBeNull();
  });

  it("falls through unavailable launch stations to the first live station", () => {
    const picked = selectStationWind([
      { name: "Mt. Dundee", elevationM: 1476, status: "unavailable", reading: null },
      { name: "Mt. Erie", elevationM: 1246, status: "unavailable", reading: null },
      {
        name: "Top of Granite",
        elevationM: 2075,
        status: "ok",
        reading: { observedAt: "2026-12-22T23:00:00Z", windAvgMps: 3.9, windDirectionDeg: 315 },
      },
    ]);
    expect(picked).toMatchObject({
      station: "Top of Granite",
      elevationM: 2075,
      speedKmh: 14,
      directionLabel: "NW",
      live: true,
    });
  });

  it("degrades cleanly to offline when no station reports", () => {
    const picked = selectStationWind([
      { name: "Mt. Dundee", elevationM: 1476, status: "unavailable", reading: null },
    ]);
    expect(picked).toMatchObject({
      station: "Mt. Dundee",
      elevationM: 1476,
      speedKmh: null,
      live: false,
    });
  });
});

describe("paragliding export parser", () => {
  it("extracts logbook totals and latest takeoff from justin.azohra.com export format", () => {
    const sample = `
## The ledger

The logbook records 243 flights, 270.0 hours, and 3,452 kilometres across 6 seasons.

### Flight log

| Date       | Route                                | Distance | Airtime | Wing       |
| ---------- | ------------------------------------ | -------: | ------: | ---------- |
| 2026-12-19 | El Peñón → San Agustín               |  40.4 km |  2h 07m | BGD Base 3 |
`;
    expect(parseParaglidingExport(sample)).toEqual({
      logbook: { flights: 243, hours: 270 },
      latestFlight: {
        date: "2026-12-19",
        dateShort: "DEC 19",
        takeoff: "El Peñón",
        distanceKm: "40.4",
      },
    });
    expect(formatShortDate("2026-07-06")).toBe("JUL 6");
  });

  it("returns null on malformed content so callers fall back cleanly", () => {
    expect(parseParaglidingExport("unrelated page")).toBeNull();
  });
});

describe("releases Atom parser", () => {
  it("normalizes plain tags and scoped monorepo package tags", () => {
    expect(normalizeReleaseTag("yaml.sh", "v1.19.3")).toEqual({
      repo: "yaml.sh",
      version: "v1.19.3",
    });
    expect(normalizeReleaseTag("meteo", "@azohra/meteo.forecast@0.9.0")).toEqual({
      repo: "meteo",
      version: "v0.9.0",
    });
  });

  it("reads the latest entry from GitHub Atom XML", () => {
    const xml = `<feed><entry>
      <id>tag:github.com,2008:Repository/1332817586/@azohra/meteo.forecast@0.9.0</id>
      <updated>2026-12-22T14:09:59Z</updated>
      <title>@azohra/meteo.forecast@0.9.0</title>
    </entry></feed>`;
    expect(parseLatestAtomRelease("meteo", xml)).toEqual({
      repo: "meteo",
      version: "v0.9.0",
      updatedAt: "2026-12-22T14:09:59Z",
    });
  });
});

describe("SVG renderer", () => {
  it("renders valid theme-aware SVG with escaped dynamic values and no NaN", () => {
    const dark = renderProfileCardSvg(SAMPLE_DATA, "dark");
    const light = renderProfileCardSvg(SAMPLE_DATA, "light");

    expect(dark).toContain('fill="#111715"');
    expect(light).toContain('fill="#f4f1e8"');
    expect(dark).not.toContain("NaN");
    expect(dark).not.toContain("undefined");
    expect(dark).toContain("pulse-az-dark");

    const unsafe = renderProfileCardSvg(
      {
        ...SAMPLE_DATA,
        wind: { ...SAMPLE_DATA.wind, live: false, speedKmh: null, directionLabel: null },
        paragliding: {
          ...SAMPLE_DATA.paragliding,
          latestFlight: {
            ...SAMPLE_DATA.paragliding.latestFlight,
            takeoff: 'A & <B> "Long Launch Name"',
          },
        },
      },
      "dark",
    );
    expect(unsafe).toContain("offline");
    expect(unsafe).not.toContain('<circle class="pulse-');
    expect(unsafe).not.toContain("<B>");
    expect(unsafe).toContain("&amp;");
  });
});

describe("Worker HTTP contract", () => {
  const deps = { loadData: async () => SAMPLE_DATA };

  it("serves theme-switched SVG with Camo-friendly caching headers", async () => {
    const res = await handleRequest(new Request("https://card.azohra.com/profile.svg?theme=light"), deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/svg+xml; charset=utf-8");
    expect(res.headers.get("Cache-Control")).toContain("max-age=300");
    expect(await res.text()).toContain('fill="#f4f1e8"');
  });

  it("serves health JSON, redirects root to GitHub, and 404s unknown paths", async () => {
    const health = await handleRequest(new Request("https://card.azohra.com/health"), deps);
    expect(health.status).toBe(200);
    expect(health.headers.get("Cache-Control")).toBe("no-store");
    expect(await health.json()).toMatchObject({ ok: true, release: { repo: "yaml.sh" } });

    const root = await handleRequest(new Request("https://card.azohra.com/"), deps);
    expect(root.status).toBe(302);
    expect(root.headers.get("Location")).toBe("https://github.com/azohra");

    const missing = await handleRequest(new Request("https://card.azohra.com/nope"), deps);
    expect(missing.status).toBe(404);
  });
});
