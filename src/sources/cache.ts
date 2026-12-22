// Shared Cloudflare Workers edge cache helper for upstream text fetches.
// Falls back cleanly to a direct fetch in local Node/Vitest where `caches`
// does not expose `caches.default`.

const FETCH_TIMEOUT_MS = 4_000;

function defaultCache(): Cache | null {
  if (typeof caches === "undefined") return null;
  return (caches as unknown as { default?: Cache }).default ?? null;
}

export async function cachedTextFetch(
  url: string,
  ttlSeconds: number,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const cache = defaultCache();
  const cacheKey = new Request(url, { method: "GET" });

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return await hit.text();
    } catch {
      // Cache read failure should never break upstream fetches.
    }
  }

  try {
    const response = await fetchImpl(url, {
      headers: {
        "User-Agent": "azohra-card/1.0 (+https://card.azohra.com)",
        Accept: "text/plain, text/markdown, application/atom+xml, application/xml;q=0.9",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const text = await response.text();
    if (cache) {
      const toStore = new Response(text, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": `public, max-age=${ttlSeconds}`,
        },
      });
      await cache.put(cacheKey, toStore).catch(() => {});
    }
    return text;
  } catch {
    return null;
  }
}
