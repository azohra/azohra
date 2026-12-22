import { ERIE_BAROGRAM, ERIE_TRACK } from "./flight-geometry.js";
import type { ParaglidingSnapshot } from "./sources/paragliding.js";
import type { LatestRelease } from "./sources/releases.js";
import type { WindReading } from "./sources/wind.js";

export type CardTheme = "dark" | "light";

export interface CardData {
  wind: WindReading;
  paragliding: ParaglidingSnapshot;
  release: LatestRelease;
}

const PALETTES = {
  dark: {
    bg: "#111715",
    bgPanel: "#171f1c",
    bgRail: "#0e1412",
    border: "#2a3530",
    grid: "rgba(120, 193, 220, 0.06)",
    rule: "#26312c",
    ink: "#f2efe6",
    inkSecondary: "#c4c9c1",
    inkMuted: "#86918a",
    route: "#78c1dc",
    waypoint: "#e1b15f",
    cedar: "#82b89c",
  },
  light: {
    bg: "#f4f1e8",
    bgPanel: "#fbf9f2",
    bgRail: "#ece8dc",
    border: "#cfcbc0",
    grid: "rgba(33, 105, 135, 0.075)",
    rule: "#d5d1c6",
    ink: "#1f2421",
    inkSecondary: "#454b46",
    inkMuted: "#676f69",
    route: "#216987",
    waypoint: "#9a6118",
    cedar: "#34614f",
  },
} as const;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function clampLabel(value: string, maxChars: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars - 1).trimEnd()}…`;
}

export function renderProfileCardSvg(data: CardData, theme: CardTheme): string {
  const p = PALETTES[theme];
  const uid = `az-${theme}`;

  const stationLabel = escapeXml(clampLabel(data.wind.station.toUpperCase(), 16));
  const elevLabel = escapeXml(`${data.wind.elevationM.toLocaleString("en-US")}m`);
  const windPrimary =
    data.wind.live && data.wind.speedKmh != null
      ? `${data.wind.speedKmh} km/h`
      : "offline";
  const windDir =
    data.wind.live && data.wind.directionLabel ? ` ${escapeXml(data.wind.directionLabel)}` : "";

  const dateShort = escapeXml(clampLabel(data.paragliding.latestFlight.dateShort, 10));
  const distKm = escapeXml(clampLabel(data.paragliding.latestFlight.distanceKm, 6));
  const takeoff = escapeXml(clampLabel(data.paragliding.latestFlight.takeoff, 12));

  const flightsCount = data.paragliding.logbook.flights.toLocaleString("en-US");
  const hoursCount = data.paragliding.logbook.hours.toLocaleString("en-US");

  const relRepo = escapeXml(clampLabel(data.release.repo, 11));
  const relVer = escapeXml(clampLabel(data.release.version, 9));

  const ariaSummary = escapeXml(
    `Justin Watts — Distinguished Engineer at TELUS and competition paraglider in Nelson, BC. ` +
      `${data.wind.station}: ${data.wind.live && data.wind.speedKmh != null ? `${data.wind.speedKmh} km/h ${data.wind.directionLabel ?? ""}`.trim() : "offline"}. ` +
      `Last flight: ${data.paragliding.latestFlight.distanceKm} km from ${data.paragliding.latestFlight.takeoff}. ` +
      `Logbook: ${flightsCount} flights, ${hoursCount} hours. Latest release: ${data.release.repo} ${data.release.version}.`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 896 266" width="896" height="266" role="img" aria-label="${ariaSummary}">
  <style>
    .draw-${uid} {
      stroke-dasharray: ${ERIE_BAROGRAM.len};
      stroke-dashoffset: ${ERIE_BAROGRAM.len};
      animation: trace-${uid} 1.8s cubic-bezier(0.22, 1, 0.36, 1) 0.1s forwards;
    }
    .pulse-${uid} { animation: pulse-${uid} 2.6s ease-in-out infinite; }
    @keyframes trace-${uid} { to { stroke-dashoffset: 0; } }
    @keyframes pulse-${uid} { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) {
      .draw-${uid} { stroke-dashoffset: 0; animation: none; }
      .pulse-${uid} { animation: none; }
    }
  </style>
  <defs>
    <pattern id="grid-${uid}" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M28 0H0V28" fill="none" stroke="${p.grid}" stroke-width="1"/>
    </pattern>
    <linearGradient id="fill-${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.route}" stop-opacity="0.26"/>
      <stop offset="100%" stop-color="${p.route}" stop-opacity="0.02"/>
    </linearGradient>
    <clipPath id="clip-${uid}"><rect x="1" y="1" width="894" height="264" rx="11"/></clipPath>
  </defs>
  <rect x="0.5" y="0.5" width="895" height="265" rx="12" fill="${p.bg}" stroke="${p.border}"/>
  <g clip-path="url(#clip-${uid})">
    <rect x="0" y="0" width="896" height="196" fill="url(#grid-${uid})"/>

    <!-- Azohra route mark + identity -->
    <g transform="translate(34 30) scale(0.5313)">
      <path d="M7 49C17 25 30 17 42 27c7 6 11 1 15-13" fill="none" stroke="${p.route}" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="7" cy="49" r="4.8" fill="${p.route}"/>
      <circle cx="42" cy="27" r="3.8" fill="${p.waypoint}"/>
      <circle cx="57" cy="14" r="4.8" fill="${p.route}"/>
    </g>
    <text x="78" y="52" fill="${p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="11" font-weight="600" letter-spacing="1.6">JUSTIN.AZOHRA.COM</text>

    <text x="34" y="114" fill="${p.ink}" font-family="Georgia, 'Iowan Old Style', 'Times New Roman', serif" font-size="44" font-weight="600" letter-spacing="-0.8">Justin Watts</text>
    <text x="34" y="144" fill="${p.inkSecondary}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="15" font-weight="500">Distinguished Engineer @telus</text>
    <text x="34" y="167" fill="${p.inkMuted}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13.5">BGD Team Pilot · Nelson, BC (49.49°N, 117.29°W)</text>

    <!-- Real Mt. Erie 97.2 km barogram -->
    <text x="480" y="31" fill="${p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="10" font-weight="600" letter-spacing="1.3">BAROGRAM · MT. ERIE 97.2 KM</text>
    <line x1="480" y1="50" x2="748" y2="50" stroke="${p.rule}" stroke-dasharray="3 4"/>
    <line x1="480" y1="108" x2="748" y2="108" stroke="${p.rule}" stroke-dasharray="3 4"/>
    <line x1="480" y1="166" x2="748" y2="166" stroke="${p.rule}"/>
    <text x="472" y="54" text-anchor="end" fill="${p.inkMuted}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="9.5">4,000m</text>
    <text x="472" y="112" text-anchor="end" fill="${p.inkMuted}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="9.5">2,500m</text>
    <text x="472" y="169" text-anchor="end" fill="${p.inkMuted}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="9.5">1,000m</text>

    <path d="${ERIE_BAROGRAM.areaD}" fill="url(#fill-${uid})"/>
    <path class="draw-${uid}" d="${ERIE_BAROGRAM.lineD}" fill="none" stroke="${p.route}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${ERIE_BAROGRAM.peakX}" cy="${ERIE_BAROGRAM.peakY}" r="3.5" fill="${p.waypoint}" stroke="${p.bg}" stroke-width="1.4"/>
    <text x="${ERIE_BAROGRAM.peakX + 8}" y="${ERIE_BAROGRAM.peakY + 4}" fill="${p.waypoint}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="10" font-weight="600">${ERIE_BAROGRAM.peakAltM.toLocaleString("en-US")} m</text>

    <!-- Dedicated plan-view GPS track inset -->
    <text x="764" y="31" fill="${p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="10" font-weight="600" letter-spacing="1.2">TRACK</text>
    <rect x="764" y="42" width="98" height="124" rx="8" fill="${p.bgPanel}" stroke="${p.rule}"/>
    <path d="${ERIE_TRACK.d}" fill="none" stroke="${p.route}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${ERIE_TRACK.startX}" cy="${ERIE_TRACK.startY}" r="2.6" fill="${p.cedar}"/>
    <circle cx="${ERIE_TRACK.endX}" cy="${ERIE_TRACK.endY}" r="2.6" fill="${p.waypoint}"/>

    <!-- 4-cell live telemetry rail -->
    <rect x="0" y="196" width="896" height="70" fill="${p.bgRail}"/>
    <line x1="0" y1="196" x2="896" y2="196" stroke="${p.border}"/>
    <line x1="234" y1="208" x2="234" y2="254" stroke="${p.rule}"/>
    <line x1="464" y1="208" x2="464" y2="254" stroke="${p.rule}"/>
    <line x1="684" y1="208" x2="684" y2="254" stroke="${p.rule}"/>

    <!-- Cell 1: Live Kootenay station wind -->
    <circle${data.wind.live ? ` class="pulse-${uid}"` : ""} cx="36" cy="218" r="3.5" fill="${data.wind.live ? p.cedar : p.inkMuted}"/>
    <text x="46" y="222" fill="${p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="10" font-weight="600" letter-spacing="1">${stationLabel}</text>
    <text x="34" y="247" fill="${data.wind.live ? p.ink : p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="15" font-weight="700">${escapeXml(windPrimary)}<tspan fill="${p.route}" font-weight="600">${windDir}</tspan><tspan fill="${p.inkMuted}" font-size="11.5" font-weight="400"> · ${elevLabel}</tspan></text>

    <!-- Cell 2: Last flight -->
    <text x="254" y="222" fill="${p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="10" font-weight="600" letter-spacing="1">LAST FLIGHT · ${dateShort}</text>
    <text x="254" y="247" fill="${p.ink}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="15" font-weight="700">${distKm} km <tspan fill="${p.inkSecondary}" font-size="12.5" font-weight="400">${takeoff}</tspan></text>

    <!-- Cell 3: Logbook -->
    <text x="484" y="222" fill="${p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="10" font-weight="600" letter-spacing="1">LOGBOOK</text>
    <text x="484" y="247" fill="${p.ink}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="15" font-weight="700">${flightsCount} <tspan fill="${p.inkSecondary}" font-size="12.5" font-weight="400">flights · ${hoursCount}h</tspan></text>

    <!-- Cell 4: Latest release -->
    <text x="704" y="222" fill="${p.inkMuted}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="10" font-weight="600" letter-spacing="1">LATEST RELEASE</text>
    <text x="704" y="247" fill="${p.ink}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="15" font-weight="700">${relRepo} <tspan fill="${p.waypoint}">${relVer}</tspan></text>
  </g>
</svg>
`;
}
