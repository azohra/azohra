import { renderProfileCardSvg, type CardData, type CardTheme } from "./render.js";
import { fetchParaglidingSnapshot } from "./sources/paragliding.js";
import { fetchLatestRelease } from "./sources/releases.js";
import { fetchKootenayWind } from "./sources/wind.js";

const PROFILE_URL = "https://github.com/azohra";
const SVG_CACHE_CONTROL = "public, max-age=300, s-maxage=300";

export interface CardDependencies {
  loadData: () => Promise<CardData>;
}

async function loadLiveCardData(): Promise<CardData> {
  const [wind, paragliding, release] = await Promise.all([
    fetchKootenayWind(),
    fetchParaglidingSnapshot(),
    fetchLatestRelease(),
  ]);
  return { wind, paragliding, release };
}

function parseTheme(raw: string | null): CardTheme {
  return raw === "light" ? "light" : "dark";
}

export async function handleRequest(
  request: Request,
  deps: CardDependencies = { loadData: loadLiveCardData },
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  }

  const url = new URL(request.url);

  if (url.pathname === "/") {
    return Response.redirect(PROFILE_URL, 302);
  }

  if (url.pathname === "/profile.svg") {
    const theme = parseTheme(url.searchParams.get("theme"));
    const data = await deps.loadData();
    const svg = renderProfileCardSvg(data, theme);
    return new Response(request.method === "HEAD" ? null : svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": SVG_CACHE_CONTROL,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (url.pathname === "/health") {
    const data = await deps.loadData();
    const payload = JSON.stringify({
      ok: true,
      observedAt: new Date().toISOString(),
      ...data,
    });
    return new Response(request.method === "HEAD" ? null : payload, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return new Response("Not Found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    return handleRequest(request);
  },
} satisfies ExportedHandler;
