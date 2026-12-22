import { cachedTextFetch } from "./cache.js";

export interface LatestRelease {
  repo: string;
  version: string;
  updatedAt: string;
}

const MONITORED_REPOS = ["yaml.sh", "strapped.sh", "gopro-yank", "tidymac", "meteo", "xc"] as const;
const CACHE_TTL_SECONDS = 1800;

export const FALLBACK_RELEASE: LatestRelease = {
  repo: "yaml.sh",
  version: "v1.19.3",
  updatedAt: "2026-12-22T21:52:46Z",
};

export function normalizeReleaseTag(repo: string, rawTag: string): { repo: string; version: string } {
  // Scoped monorepo releases look like "@azohra/meteo.forecast@0.9.0" -> repo "meteo", version "v0.9.0".
  const scopedMatch = /@(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)$/.exec(rawTag);
  if (scopedMatch?.[1]) {
    return { repo, version: `v${scopedMatch[1]}` };
  }
  const clean = rawTag.trim();
  const version = /^\d+\.\d+/.test(clean) ? `v${clean}` : clean;
  return { repo, version };
}

export function parseLatestAtomRelease(repo: string, xml: string): LatestRelease | null {
  const entryMatch = /<entry>([\s\S]*?)<\/entry>/.exec(xml);
  if (!entryMatch?.[1]) return null;
  const entry = entryMatch[1];

  const updated = /<updated>([^<]+)<\/updated>/.exec(entry)?.[1]?.trim();
  if (!updated || Number.isNaN(Date.parse(updated))) return null;

  // Prefer the tag segment in <id> (tag:github.com,2008:Repository/<id>/<tag>)
  // because <title> often carries a prose suffix like "yaml.sh v1.19.3 — ...".
  const idText = /<id>([^<]+)<\/id>/.exec(entry)?.[1]?.trim();
  const idTag = idText ? /Repository\/\d+\/(.+)$/.exec(idText)?.[1]?.trim() : undefined;
  const titleText = /<title>([^<]+)<\/title>/.exec(entry)?.[1]?.trim();
  const rawTag = idTag || titleText;
  if (!rawTag) return null;

  const normalized = normalizeReleaseTag(repo, rawTag);
  return {
    repo: normalized.repo,
    version: normalized.version,
    updatedAt: updated,
  };
}

export async function fetchLatestRelease(
  fetchImpl: typeof fetch = fetch,
): Promise<LatestRelease> {
  const results = await Promise.all(
    MONITORED_REPOS.map(async (repo) => {
      const url = `https://github.com/azohra/${repo}/releases.atom`;
      const xml = await cachedTextFetch(url, CACHE_TTL_SECONDS, fetchImpl);
      return xml ? parseLatestAtomRelease(repo, xml) : null;
    }),
  );

  let newest: LatestRelease | null = null;
  for (const item of results) {
    if (!item) continue;
    if (!newest || Date.parse(item.updatedAt) > Date.parse(newest.updatedAt)) {
      newest = item;
    }
  }
  return newest ?? FALLBACK_RELEASE;
}
