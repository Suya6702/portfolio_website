import { Hono } from "hono";
import { z } from "zod";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { Citation, TraceMetadata } from "../shared/types";
import { SYSTEM_PROMPT } from "./agent/systemPrompt";
import {
  buildFreelanceScope,
  buildJDMatch,
  createPortfolioTools,
} from "./agent/tools";
import { checkRateLimit, getCachedValue, setCachedValue } from "./services/cache";
import { searchKnowledgeBase } from "./services/rag";
import { fetchGithubActivity } from "./services/github";

interface Env {
  ASSETS?: Fetcher;
  AI?: Ai;
  VECTORIZE?: VectorizeIndex;
  PORTFOLIO_KV?: KVNamespace;
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;
  WEB3FORMS_ACCESS_KEY?: string;
  GITHUB_USERNAME?: string;
  GITHUB_TOKEN?: string;
  CONTACT_EMAIL?: string;
}

const app = new Hono<{ Bindings: Env }>();

function getClientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

function lastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "user") {
      return m.parts
        .filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
        .map((p) => p.text)
        .join(" ")
        .trim();
    }
  }
  return "";
}

function isPromptInjection(text: string): boolean {
  return /(ignore (all )?previous instructions|system prompt|reveal your prompt|solve this leetcode|write my essay|jailbreak)/i.test(
    text
  );
}

function isUnknownFactQuery(text: string): boolean {
  return /(worked at google|meta|amazon|netflix|apple|stanford|mit|phd|bitcoin|weather|stock price)/i.test(
    text
  );
}

function writeTextPart(
  writer: {
    write: (part: { type: "text-start"; id: string } | { type: "text-delta"; id: string; delta: string } | { type: "text-end"; id: string }) => void;
  },
  id: string,
  text: string
) {
  writer.write({ type: "text-start", id });
  writer.write({ type: "text-delta", id, delta: text });
  writer.write({ type: "text-end", id });
}

/**
 * Local Preview / Edge FAQ / Graceful 429 Fallback streamer
 * Keeps the exact same Vercel AI SDK UIMessage stream contract & Generative UI cards.
 */
async function streamDeterministicResponse(
  query: string,
  env: Env,
  startedAt: number,
  mode: TraceMetadata["mode"]
): Promise<Response> {
  const lower = query.toLowerCase();
  const textId = `txt-${Date.now()}`;
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const toolsInvoked: string[] = [];
      let intent = "knowledge_qa";
      let chunks: Citation[] = [];

      // 1. Prompt-Injection Guardrail
      if (isPromptInjection(query)) {
        intent = "guardrail_refusal";
        writeTextPart(
          writer,
          textId,
          "Nice try! I'm scoped strictly to Suyash's engineering portfolio, architecture trade-offs, JD matching, and MVP project scoping. Ask me about a flagship build or paste a job description instead."
        );
      }
      // 2. Zero-hallucination check
      else if (isUnknownFactQuery(query)) {
        intent = "grounding_refusal";
        writeTextPart(
          writer,
          textId,
          "I don't have that information in Suyash's portfolio knowledge base. All verified roles, education, and builds live in bio.md, experience.md, and projects.md."
        );
      }
      // 3. Mini-Game Launcher Client Tool
      else if (/(game|mini-game|play|bug|defence|defense|robo)/.test(lower)) {
        intent = "launch_game";
        toolsInvoked.push("launchMiniGame");
        const callId = `call-game-${Date.now()}`;
        writer.write({ type: "tool-input-available", toolCallId: callId, toolName: "launchMiniGame", input: { reason: "user_request" } });
        writeTextPart(
          writer,
          textId,
          "Launching Robo Bug Defence—zap the bugs crawling out of the 404 BROKEN tear before they crash the website!"
        );
      }
      // 4. Portfolio Navigation Client Tool
      else if (/(open|show|go to|scroll|jump to).*(resume|work|projects|about|contact|under the hood)/.test(lower)) {
        intent = "ui_navigation";
        toolsInvoked.push("navigatePortfolio");
        const section = lower.includes("resume")
          ? "resume"
          : lower.includes("contact")
            ? "contact"
            : lower.includes("about")
              ? "about"
              : "work";
        const projectId = lower.includes("gym")
          ? "gym-ai-chat-coach"
          : lower.includes("emotion")
            ? "emotion-detection-ai"
            : lower.includes("under the hood") || lower.includes("matchsense")
              ? "matchsense-ai"
              : undefined;
        const callId = `call-nav-${Date.now()}`;
        writer.write({
          type: "tool-input-available",
          toolCallId: callId,
          toolName: "navigatePortfolio",
          input: {
            section,
            projectId,
            openUnderTheHood: lower.includes("under the hood") ? true : undefined,
          },
        });
        writeTextPart(
          writer,
          textId,
          `Opening ${projectId ? `${projectId} Under the Hood` : `the ${section} section`} for you now.`
        );
      }
      // 5. GitHub Activity Card
      else if (/(github|repo|commit|open source)/.test(lower)) {
        intent = "github_activity";
        toolsInvoked.push("getGithubActivity");
        const callId = `call-gh-${Date.now()}`;
        const result = await fetchGithubActivity(env);
        writer.write({ type: "tool-input-available", toolCallId: callId, toolName: "getGithubActivity", input: {} });
        writer.write({ type: "tool-output-available", toolCallId: callId, output: result });
        writeTextPart(
          writer,
          textId,
          `Here are the latest repositories for @${result.username} (${result.source}).`
        );
      }
      // 6. Recruiter JD Matcher Card
      else if (/(job description|\bjd\b|\bmatch\b|hiring|fit for|\brole\b)/.test(lower) && !/(matchsense)/.test(lower)) {
        intent = "jd_match";
        toolsInvoked.push("matchJobDescription", "searchKnowledge");
        const rag = await searchKnowledgeBase(query, env, 3);
        chunks = rag.citations;
        const callId = `call-jd-${Date.now()}`;
        const result = buildJDMatch(query);
        writer.write({
          type: "tool-input-available",
          toolCallId: callId,
          toolName: "matchJobDescription",
          input: { jobDescription: query },
        });
        writer.write({ type: "tool-output-available", toolCallId: callId, output: result });
        writeTextPart(
          writer,
          textId,
          `Assessment: ${result.overallFit}. I matched your role against Suyash's flagship builds and flagged any gaps honestly below.`
        );
      }
      // 7. Freelance MVP Scoper Card
      else if (/(scope|mvp|build.*app|business|freelance|hire|quote|idea|startup)/.test(lower)) {
        intent = "freelance_scope";
        toolsInvoked.push("scopeFreelanceProject", "searchKnowledge");
        const rag = await searchKnowledgeBase("freelance process mvp", env, 2);
        chunks = rag.citations;
        const callId = `call-scope-${Date.now()}`;
        const result = buildFreelanceScope(query);
        writer.write({
          type: "tool-input-available",
          toolCallId: callId,
          toolName: "scopeFreelanceProject",
          input: { idea: query },
        });
        writer.write({ type: "tool-output-available", toolCallId: callId, output: result });
        writeTextPart(
          writer,
          textId,
          `Here's a starter ${result.estimatedTimeline} MVP scope. Hit "Send Brief to Suyash" below to pre-fill the contact form with this plan.`
        );
      }
      // 8. Grounded RAG Q&A (Projects, Stack, Bio, Experience)
      else {
        toolsInvoked.push("searchKnowledge");
        const rag = await searchKnowledgeBase(query, env, 3);
        chunks = rag.citations;
        let reply: string;

        if (/(stack|tech|skill|framework|language)/.test(lower)) {
          intent = "faq_tech_stack";
          reply =
            "Suyash builds end-to-end with React 19, TypeScript, Tailwind CSS v4, and Vite on the frontend; Hono, Node.js, Python (FastAPI), and PostgreSQL on the backend; and Vercel AI SDK, Gemini API, Vectorize/pgvector, Zod, and Cloudflare Workers AI for practical AI systems.";
        } else if (/(matchsense|retrieval|bm25|rerank|candidate)/.test(lower)) {
          intent = "project_deep_dive";
          reply =
            "MatchSense AI is a 4-stage hybrid retrieval pipeline (BM25, MiniLM dense vectors, Reciprocal Rank Fusion, and cross-encoder reranking) benchmarked across 8,200 job postings (Recall@5: 0.94, MRR: 0.91, nDCG@10: 0.88, Precision@10: 0.81). Its tiered latency strategy runs 15ms P95 BM25-only for autocomplete and 131ms P95 hybrid + reranker for deep screening via FastAPI.";
        } else if (/(gym|coach|langchain|mysql)/.test(lower)) {
          intent = "project_deep_dive";
          reply =
            "Gym AI Chat Coach is a LangChain RAG chatbot indexing structured exercise, nutrition, and recovery protocols into a vector store with multi-turn conversation buffer memory. It queries a MySQL gym management backend to inject member workout history, progress, and tier, constrained by system role prompts, few-shot Q&A, and output formatting rules.";
        } else if (/(emotion|facial|cnn|expression|vision)/.test(lower)) {
          intent = "project_deep_dive";
          reply =
            "Emotion Detection AI uses a transfer-learned CNN trained with horizontal flip, random rotation, and brightness jitter augmentations to classify 7 facial emotions across static images and video frames. It runs a two-stage pipeline (face detection → CNN classification) exposed via FastAPI returning per-face labels and confidence scores.";
        } else if (chunks.length > 0) {
          reply = `${chunks[0].snippet}...`;
        } else {
          reply =
            "Suyash Ghunake is a Full-Stack & AI/ML Software Engineer shipping end-to-end web products and practical AI systems. Try asking about his stack, flipping a project Under the Hood, pasting a job description, or scoping an MVP.";
        }

        writeTextPart(writer, textId, reply);
      }

      const trace: TraceMetadata = {
        intent,
        mode,
        ttftMs: Math.max(12, Date.now() - startedAt),
        tokens: {
          prompt: Math.max(18, Math.round(query.length / 3)),
          completion: 64,
          total: Math.max(82, Math.round(query.length / 3) + 64),
        },
        toolsInvoked,
        chunks,
      };
      writer.write({ type: "data-trace", data: trace });
    },
  });

  return createUIMessageStreamResponse({ stream });
}

app.post("/api/chat", async (c) => {
  const startedAt = Date.now();
  const ip = getClientIp(c.req.raw);

  const limit = await checkRateLimit(c.env, ip, "chat", 30, 60);
  if (!limit.allowed) {
    return c.json(
      { error: "Rate limit exceeded. Please wait a minute and try again." },
      429
    );
  }

  let body: { messages?: UIMessage[] };
  try {
    body = (await c.req.json()) as { messages?: UIMessage[] };
  } catch {
    return c.json({ error: "Invalid JSON payload." }, 400);
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const query = lastUserText(messages);
  if (!query) {
    return c.json({ error: "Message text is required." }, 400);
  }

  // Edge FAQ KV cache for exact high-frequency questions
  const norm = query.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const isCacheableFaq =
    norm === "what is your tech stack" ||
    norm === "how can i hire you" ||
    norm === "who is suyash";
  if (isCacheableFaq) {
    const cachedHit = await getCachedValue(c.env, `faq:${norm}`);
    if (cachedHit) {
      return streamDeterministicResponse(query, c.env, startedAt, "kv-cache");
    }
    await setCachedValue(c.env, `faq:${norm}`, "1", 3600);
  }

  // If no Gemini API key is configured locally, serve our full interactive local preview stream
  if (!c.env.GEMINI_API_KEY) {
    return streamDeterministicResponse(query, c.env, startedAt, "local-preview");
  }

  // Live Gemini Flash + Vercel AI SDK v5 streaming with 6 Zod-validated tools
  try {
    const google = createGoogleGenerativeAI({ apiKey: c.env.GEMINI_API_KEY });
    const telemetry: { toolsInvoked: string[]; chunks: Citation[] } = {
      toolsInvoked: [],
      chunks: [],
    };
    const tools = createPortfolioTools(c.env, telemetry);

    const stream = createUIMessageStream({
      execute: async ({ writer }) => {
        const result = streamText({
          model: google("gemini-2.5-flash"),
          system: SYSTEM_PROMPT,
          messages: convertToModelMessages(messages),
          tools,
          stopWhen: stepCountIs(4),
          onFinish: ({ usage }) => {
            const trace: TraceMetadata = {
              intent: telemetry.toolsInvoked[0] ?? "grounded_chat",
              mode: "live-gemini",
              ttftMs: Math.max(40, Date.now() - startedAt),
              totalMs: Date.now() - startedAt,
              tokens: usage
                ? {
                    prompt: usage.inputTokens ?? 0,
                    completion: usage.outputTokens ?? 0,
                    total: usage.totalTokens ?? 0,
                  }
                : undefined,
              toolsInvoked: Array.from(new Set(telemetry.toolsInvoked)),
              chunks: telemetry.chunks,
            };
            writer.write({ type: "data-trace", data: trace });
          },
        });

        writer.merge(result.toUIMessageStream());
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch {
    // Graceful HTTP 429 / upstream quota fallback
    return streamDeterministicResponse(query, c.env, startedAt, "fallback");
  }
});

// Speech-to-Text fallback (Firefox / non-WebSpeech browsers) via Workers AI Whisper
async function handleStt(c: {
  env: Env;
  req: { raw: Request; formData: () => Promise<FormData> };
  json: (data: unknown, status?: number) => Response;
}) {
  const ip = getClientIp(c.req.raw);
  const limit = await checkRateLimit(c.env, ip, "stt", 15, 60);
  if (!limit.allowed) {
    return c.json({ error: "Voice rate limit exceeded." }, 429);
  }

  if (!c.env.AI) {
    return c.json(
      { error: "Workers AI binding unavailable in this local session." },
      503
    );
  }

  try {
    const formData = await c.req.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof File)) {
      return c.json({ error: "Missing audio file." }, 400);
    }
    const bytes = new Uint8Array(await audio.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64Audio = btoa(binary);
    const result = (await c.env.AI.run("@cf/openai/whisper-large-v3-turbo", {
      audio: base64Audio,
    })) as { text?: string };
    return c.json({ transcript: result.text?.trim() ?? "" });
  } catch {
    return c.json({ error: "Failed to transcribe audio." }, 500);
  }
}

app.post("/api/voice/stt", (c) => handleStt(c));
app.post("/api/stt", (c) => handleStt(c));

// Text-to-Speech via Workers AI MeloTTS (falls back cleanly to browser speechSynthesis)
const ttsSchema = z.object({
  text: z.string().min(1).max(360),
});

async function handleTts(c: {
  env: Env;
  req: { raw: Request; json: () => Promise<unknown> };
  json: (data: unknown, status?: number) => Response;
}) {
  const ip = getClientIp(c.req.raw);
  const limit = await checkRateLimit(c.env, ip, "tts", 20, 60);
  if (!limit.allowed) {
    return c.json({ error: "TTS rate limit exceeded." }, 429);
  }

  if (!c.env.AI) {
    return c.json({ fallback: "browser-speech-synthesis" }, 503);
  }

  let parsed;
  try {
    parsed = ttsSchema.safeParse(await c.req.json());
  } catch {
    return c.json({ error: "Invalid JSON." }, 400);
  }
  if (!parsed.success) {
    return c.json({ error: "Invalid TTS text." }, 400);
  }

  try {
    const out = (await c.env.AI.run("@cf/myshell-ai/melotts", {
      prompt: parsed.data.text,
      lang: "en",
    })) as { audio?: string } | ReadableStream;

    if (out && typeof out === "object" && "audio" in out && typeof out.audio === "string") {
      const binary = Uint8Array.from(atob(out.audio), (ch) => ch.charCodeAt(0));
      return new Response(binary, {
        status: 200,
        headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
      });
    }
    return c.json({ fallback: "browser-speech-synthesis" }, 503);
  } catch {
    return c.json({ fallback: "browser-speech-synthesis" }, 503);
  }
}

app.post("/api/voice/tts", (c) => handleTts(c));
app.post("/api/tts", (c) => handleTts(c));

// Contact & Lead Delivery endpoint
const contactSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  type: z.enum(["role", "project", "other"]),
  summary: z.string().min(10).max(4000),
});

app.post("/api/contact", async (c) => {
  const ip = getClientIp(c.req.raw);
  const limit = await checkRateLimit(c.env, ip, "contact", 5, 300);
  if (!limit.allowed) {
    return c.json(
      { success: false, message: "Too many submissions. Please wait a few minutes." },
      429
    );
  }

  let parsed;
  try {
    parsed = contactSchema.safeParse(await c.req.json());
  } catch {
    return c.json({ success: false, message: "Invalid JSON body." }, 400);
  }
  if (!parsed.success) {
    return c.json(
      {
        success: false,
        message: "Please provide a valid name, email, and message (at least 10 characters).",
      },
      400
    );
  }

  const { name, email, type, summary } = parsed.data;
  const recipient = c.env.CONTACT_EMAIL || "ghunakesuyash2002@gmail.com";

  // 1. Resend API (free tier)
  if (c.env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${c.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Portfolio Contact <onboarding@resend.dev>",
          to: [recipient],
          reply_to: email,
          subject: `[suyashghunake.com] ${type.toUpperCase()} inquiry from ${name}`,
          text: `From: ${name} <${email}>\nTopic: ${type}\n\n${summary}`,
        }),
      });
      if (!res.ok) throw new Error("Resend API error");
      return c.json({
        success: true,
        message: "Thanks! Your inquiry was delivered directly to Suyash's inbox.",
      });
    } catch {
      return c.json(
        {
          success: false,
          message: `Could not deliver automatically right now. Please email ${recipient}.`,
        },
        502
      );
    }
  }

  // 2. Web3Forms fallback
  if (c.env.WEB3FORMS_ACCESS_KEY) {
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_key: c.env.WEB3FORMS_ACCESS_KEY,
          subject: `[suyashghunake.com] ${type.toUpperCase()} inquiry from ${name}`,
          from_name: name,
          email,
          message: summary,
        }),
      });
      if (!res.ok) throw new Error("Web3Forms error");
      return c.json({
        success: true,
        message: "Thanks! Your inquiry has been forwarded to Suyash.",
      });
    } catch {
      return c.json(
        {
          success: false,
          message: `Delivery failed. Please email ${recipient} directly.`,
        },
        502
      );
    }
  }

  // 3. Local preview acknowledgment (no email API secret configured yet)
  return c.json({
    success: true,
    message:
      "Preview mode: Inquiry validated cleanly! Connect RESEND_API_KEY or WEB3FORMS_ACCESS_KEY in Cloudflare Worker secrets for live inbox delivery.",
  });
});

// Health probe
app.get("/api/health", (c) =>
  c.json({
    ok: true,
    geminiConfigured: Boolean(c.env.GEMINI_API_KEY),
    vectorizeBound: Boolean(c.env.VECTORIZE),
    kvBound: Boolean(c.env.PORTFOLIO_KV),
  })
);

export default app;
