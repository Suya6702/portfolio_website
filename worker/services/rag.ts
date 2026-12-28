import localChunks from "../../knowledge/.chunks.json";
import type { Citation } from "../../shared/types";

export interface RagEnv {
  AI?: Ai;
  VECTORIZE?: VectorizeIndex;
}

interface StoredChunk {
  id: string;
  source: string;
  section: string;
  content: string;
}

const CHUNKS = localChunks as StoredChunk[];

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "this",
  "from",
  "what",
  "your",
  "about",
  "have",
  "will",
  "into",
  "does",
  "are",
  "was",
  "were",
  "can",
  "you",
  "how",
  "who",
  "why",
  "where",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function localLexicalSearch(query: string, topK: number): Citation[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return [];

  const scored = CHUNKS.map((chunk) => {
    const haystack = `${chunk.source} ${chunk.section} ${chunk.content}`.toLowerCase();
    let hits = 0;
    for (const token of qTokens) {
      if (haystack.includes(token)) hits += 1;
      if (chunk.section.toLowerCase().includes(token)) hits += 0.6;
    }
    const rawScore = hits / Math.max(2.2, qTokens.length * 0.9);
    const score = Math.min(0.96, Math.round(rawScore * 100) / 100);
    return {
      source: chunk.source,
      section: chunk.section,
      score,
      snippet: chunk.content.replace(/\s+/g, " ").slice(0, 170),
    };
  })
    .filter((item) => item.score >= 0.22)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

export async function searchKnowledgeBase(
  query: string,
  env: RagEnv,
  topK = 4
): Promise<{ citations: Citation[]; mode: "vectorize" | "local-chunks" }> {
  // Use Cloudflare Vectorize when bound in production
  if (env.VECTORIZE && env.AI) {
    try {
      const embed = (await env.AI.run("@cf/baai/bge-base-en-v1.5", {
        text: [query],
      })) as { data?: number[][] };
      const vector = embed.data?.[0];
      if (vector) {
        const res = await env.VECTORIZE.query(vector, {
          topK,
          returnMetadata: "all",
        });
        const citations: Citation[] = (res.matches ?? [])
          .filter((m) => (m.score ?? 0) >= 0.3)
          .map((m) => ({
            source: String(m.metadata?.source ?? "knowledge.md"),
            section: String(m.metadata?.section ?? "Overview"),
            score: Math.round((m.score ?? 0) * 100) / 100,
            snippet: String(m.metadata?.content ?? "").slice(0, 170),
          }));
        if (citations.length > 0) {
          return { citations, mode: "vectorize" };
        }
      }
    } catch {
      // Gracefully fall back to bundled Markdown chunk search
    }
  }

  return {
    citations: localLexicalSearch(query, topK),
    mode: "local-chunks",
  };
}
