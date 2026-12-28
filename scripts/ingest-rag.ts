/**
 * Chunks knowledge/*.md by heading and writes:
 *  1. knowledge/.chunks.json  (bundled for zero-latency local preview RAG)
 *  2. Optionally prints / posts embeddings to Cloudflare Vectorize when
 *     CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN & VECTORIZE_INDEX are set.
 *
 * Run with: npm run ingest
 */
import fs from "node:fs";
import path from "node:path";

interface ChunkRecord {
  id: string;
  source: string;
  section: string;
  content: string;
}

const KNOWLEDGE_DIR = path.resolve(process.cwd(), "knowledge");
const OUT_FILE = path.join(KNOWLEDGE_DIR, ".chunks.json");
const SOURCE_FILES = ["bio.md", "experience.md", "projects.md", "freelance-process.md"];

function chunkMarkdown(filename: string, raw: string): ChunkRecord[] {
  const base = filename.replace(/\.md$/, "");
  const sections = raw.split(/\n(?=##\s+)/g);
  const records: ChunkRecord[] = [];
  let idx = 0;

  for (const block of sections) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    const lines = trimmed.split("\n");
    const headingLine = lines[0];
    if (headingLine.startsWith("# ")) {
      // Skip top-level file title if there are no body lines under it
      const rest = lines.slice(1).join("\n").trim();
      if (!rest) continue;
      idx += 1;
      records.push({
        id: `${base}-${idx}`,
        source: filename,
        section: headingLine.replace(/^#\s+/, "").trim(),
        content: rest,
      });
      continue;
    }

    const section = headingLine.startsWith("## ")
      ? headingLine.replace(/^##\s+/, "").trim()
      : "Overview";
    const content = headingLine.startsWith("## ")
      ? lines.slice(1).join("\n").trim()
      : trimmed;

    if (!content) continue;
    idx += 1;
    records.push({
      id: `${base}-${idx}`,
      source: filename,
      section,
      content,
    });
  }

  return records;
}

async function main() {
  const allChunks: ChunkRecord[] = [];

  for (const file of SOURCE_FILES) {
    const fullPath = path.join(KNOWLEDGE_DIR, file);
    if (!fs.existsSync(fullPath)) {
      console.warn(`Skipping missing file: ${file}`);
      continue;
    }
    const raw = fs.readFileSync(fullPath, "utf8");
    allChunks.push(...chunkMarkdown(file, raw));
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(allChunks, null, 2) + "\n", "utf8");
  console.log(`Generated ${allChunks.length} RAG chunks -> knowledge/.chunks.json`);

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const indexName = process.env.VECTORIZE_INDEX ?? "suyash-portfolio-rag";

  if (!accountId || !apiToken) {
    console.log(
      "Vectorize upload skipped (set CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN to embed & upsert to Cloudflare Vectorize)."
    );
    return;
  }

  console.log(`Embedding ${allChunks.length} chunks with @cf/baai/bge-base-en-v1.5...`);
  const embedRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/baai/bge-base-en-v1.5`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: allChunks.map((c) => `${c.source} — ${c.section}\n${c.content}`),
      }),
    }
  );
  if (!embedRes.ok) {
    throw new Error(`Workers AI embedding failed: ${embedRes.status}`);
  }
  const embedJson = (await embedRes.json()) as {
    result?: { data?: number[][] };
  };
  const vectors = embedJson.result?.data ?? [];

  const ndjson = allChunks
    .map((chunk, i) =>
      JSON.stringify({
        id: chunk.id,
        values: vectors[i],
        metadata: {
          source: chunk.source,
          section: chunk.section,
          content: chunk.content.slice(0, 600),
        },
      })
    )
    .join("\n");

  const upsertRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/vectorize/v2/indexes/${indexName}/upsert`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/x-ndjson",
      },
      body: ndjson,
    }
  );

  if (!upsertRes.ok) {
    throw new Error(`Vectorize upsert failed: ${upsertRes.status}`);
  }
  console.log(`Upserted ${allChunks.length} vectors into index "${indexName}".`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
