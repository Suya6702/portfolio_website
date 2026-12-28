import type { GithubActivityResult, GithubRepoSummary } from "../../shared/types";
import { getCachedValue, setCachedValue, type CacheEnv } from "./cache";

interface GithubApiRepo {
  name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  updated_at: string;
  html_url: string;
  fork: boolean;
}

const SNAPSHOT_REPOS: GithubRepoSummary[] = [
  {
    name: "matchsense-ai",
    description:
      "Four-stage hybrid retrieval pipeline (BM25 + MiniLM + RRF + cross-encoder) benchmarked across 8,200 job postings.",
    language: "Python",
    stars: 12,
    updatedAt: "2026-12-27",
    url: "https://github.com/suyashghunake",
  },
  {
    name: "gym-ai-chat-coach",
    description:
      "Domain-specific LangChain RAG chatbot with multi-turn memory and live MySQL member context.",
    language: "Python",
    stars: 8,
    updatedAt: "2026-10-14",
    url: "https://github.com/suyashghunake",
  },
  {
    name: "emotion-detection-ai",
    description:
      "Two-stage facial detection + transfer-learned CNN classifying 7 emotions via FastAPI.",
    language: "Python",
    stars: 6,
    updatedAt: "2025-12-08",
    url: "https://github.com/suyashghunake",
  },
];

export async function fetchGithubActivity(
  env: CacheEnv & { GITHUB_USERNAME?: string; GITHUB_TOKEN?: string }
): Promise<GithubActivityResult> {
  const username = env.GITHUB_USERNAME || "suyashghunake";
  const cacheKey = `gh:repos:${username}`;

  const cached = await getCachedValue(env, cacheKey);
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as GithubActivityResult;
      return { ...parsed, source: "kv-cache" };
    } catch {
      // Proceed to refetch
    }
  }

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "suyashghunake-portfolio-worker",
    };
    if (env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
    }

    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=6`,
      { headers }
    );

    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    const data = (await res.json()) as GithubApiRepo[];
    const filtered = data
      .filter((r) => !r.fork)
      .slice(0, 4)
      .map((r) => ({
        name: r.name,
        description: r.description || "Public engineering repository.",
        language: r.language || "Code",
        stars: r.stargazers_count,
        updatedAt: r.updated_at.slice(0, 10),
        url: r.html_url,
      }));

    if (filtered.length > 0) {
      const result: GithubActivityResult = {
        username,
        source: "live-api",
        totalPublicRepos: filtered.length,
        repos: filtered,
        recentHighlight: `Most recently updated: ${filtered[0].name} (${filtered[0].updatedAt})`,
      };
      await setCachedValue(env, cacheKey, JSON.stringify(result), 3600); // 1h TTL
      return result;
    }
  } catch {
    // Graceful fallback when handle is not yet published or GitHub rate limits
  }

  return {
    username,
    source: "curated-snapshot",
    totalPublicRepos: SNAPSHOT_REPOS.length,
    repos: SNAPSHOT_REPOS,
    recentHighlight: "Showing curated portfolio snapshot (connect GitHub handle/token for live commits).",
  };
}
