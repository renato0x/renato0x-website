// Server-only ISR helper — import only from Server Components or Route Handlers.
import type { ProjectName } from "@/lib/portfolio-content";

export type ProjectStatsEntry = {
  commits: number;
  commitScope: string;
  source: "live" | "snapshot";
};

export type ProjectStatsMap = Record<ProjectName, ProjectStatsEntry>;

export type GitHubStatsPayload = {
  stats: ProjectStatsMap;
  source: "live" | "snapshot" | "mixed";
  snapshotLabel: {
    pt: string;
    en: string;
  };
};

export const SNAPSHOT_STATS: ProjectStatsMap = {
  "SUB-SEEMG": {
    commits: 240,
    commitScope: "LouasDev/SistemaBiblioteca",
    source: "snapshot",
  },
  CashPad: {
    commits: 48,
    commitScope: "renato0x/CashPad",
    source: "snapshot",
  },
  Transcrypty: {
    commits: 27,
    commitScope: "renato0x/Transcrypty",
    source: "snapshot",
  },
};

const STATS_ENDPOINTS: Record<ProjectName, string> = {
  "SUB-SEEMG":
    "https://api.github.com/repos/LouasDev/SistemaBiblioteca/commits?author=renato0x&per_page=1",
  CashPad: "https://api.github.com/repos/renato0x/CashPad/commits?per_page=1",
  Transcrypty: "https://api.github.com/repos/renato0x/Transcrypty/commits?per_page=1",
};

const MAX_FALLBACK_PAGES = 10;
const REQUEST_TIMEOUT_MS = 3500;
const REVALIDATE_SECONDS = 3600;

function parseLinkUrl(header: string | null, rel: "last" | "next"): string | null {
  if (!header) return null;
  const entries = header.split(/,(?=\s*<)/);
  for (const entry of entries) {
    const urlMatch = entry.match(/<([^>]+)>/);
    if (!urlMatch) continue;
    const params = entry.slice((urlMatch.index ?? 0) + urlMatch[0].length);
    const relMatch = params.match(/;\s*rel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^;\s,]+))/i);
    if (!relMatch) continue;
    const relValue = (relMatch[1] ?? relMatch[2] ?? relMatch[3] ?? "").trim().toLowerCase();
    if (relValue.split(/\s+/).includes(rel)) {
      return urlMatch[1];
    }
  }
  return null;
}

function isGitHubApiUrl(value: string): boolean {
  try {
    return new URL(value).origin === "https://api.github.com";
  } catch {
    return false;
  }
}

function buildHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "renato0x-website",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchCommitCount(endpoint: string, headers: HeadersInit): Promise<number | null> {
  try {
    const response = await fetch(endpoint, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!response.ok) return null;

    const linkHeader = response.headers.get("link");
    const lastUrl = parseLinkUrl(linkHeader, "last");
    if (lastUrl !== null) {
      const pageParam = new URL(lastUrl).searchParams.get("page");
      if (!pageParam || !/^\d+$/.test(pageParam)) return null;
      const page = Number(pageParam);
      return Number.isSafeInteger(page) && page > 0 ? page : null;
    }

    const firstPayload: unknown = await response.json();
    if (!Array.isArray(firstPayload)) return null;

    let count = firstPayload.length;
    let nextUrl = parseLinkUrl(linkHeader, "next");
    let pagesVisited = 1;

    while (nextUrl) {
      if (pagesVisited >= MAX_FALLBACK_PAGES || !isGitHubApiUrl(nextUrl)) return null;
      const nextResponse = await fetch(nextUrl, {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        next: { revalidate: REVALIDATE_SECONDS },
      });
      if (!nextResponse.ok) return null;

      const payload: unknown = await nextResponse.json();
      if (!Array.isArray(payload)) return null;

      count += payload.length;
      pagesVisited += 1;
      nextUrl = parseLinkUrl(nextResponse.headers.get("link"), "next");
    }

    return count > 0 ? count : null;
  } catch {
    return null;
  }
}

export async function getProjectStats(): Promise<GitHubStatsPayload> {
  const headers = buildHeaders();
  const names = Object.keys(SNAPSHOT_STATS) as ProjectName[];

  const results = await Promise.all(
    names.map(async (name): Promise<[ProjectName, ProjectStatsEntry]> => {
      const fallback = SNAPSHOT_STATS[name];
      const liveCommits = await fetchCommitCount(STATS_ENDPOINTS[name], headers);
      if (liveCommits !== null) {
        return [
          name,
          {
            commits: liveCommits,
            commitScope: fallback.commitScope,
            source: "live",
          },
        ];
      }
      return [name, fallback];
    }),
  );

  const stats = Object.fromEntries(results) as ProjectStatsMap;
  const liveCount = results.filter(([, entry]) => entry.source === "live").length;
  const source: GitHubStatsPayload["source"] =
    liveCount === results.length
      ? "live"
      : liveCount === 0
        ? "snapshot"
        : "mixed";

  return {
    stats,
    source,
    snapshotLabel: {
      pt: "Contagens de referência (dez 2026).",
      en: "Snapshot counts (Dec 2026).",
    },
  };
}
