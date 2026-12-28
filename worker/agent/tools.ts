import { tool } from "ai";
import { z } from "zod";
import type {
  Citation,
  JDMatchResult,
  ProjectScopeResult,
} from "../../shared/types";
import { searchKnowledgeBase, type RagEnv } from "../services/rag";
import { fetchGithubActivity } from "../services/github";
import type { CacheEnv } from "../services/cache";

export interface ToolRuntimeEnv extends RagEnv, CacheEnv {
  GITHUB_USERNAME?: string;
  GITHUB_TOKEN?: string;
}

export function buildJDMatch(jobDescription: string): JDMatchResult {
  const lower = jobDescription.toLowerCase();
  const strongMatches: JDMatchResult["strongMatches"] = [];
  const partialOrGaps: JDMatchResult["partialOrGaps"] = [];

  if (/(react|typescript|frontend|next|tailwind|vite|ui)/.test(lower)) {
    strongMatches.push({
      skill: "Recruiter & Product Dashboards",
      proof: "Served structured JSON match outputs from FastAPI to recruiter-facing dashboards and React 19 / TypeScript frontends.",
      projectId: "matchsense-ai",
    });
  }
  if (/(ai|llm|rag|agent|vector|retrieval|bm25|rerank|langchain|ml|nlp|cnn|vision)/.test(lower)) {
    strongMatches.push({
      skill: "Hybrid Retrieval, RAG & Applied ML",
      proof: "Built MatchSense AI (Recall@5: 0.94, MRR: 0.91 across 8,200 job postings), Gym AI Chat Coach (LangChain RAG + MySQL), and Emotion Detection AI (7-class CNN).",
      projectId: "matchsense-ai",
    });
  }
  if (/(node|python|fastapi|api|backend|mysql|postgres|sql|redis|worker|cloudflare|docker)/.test(lower)) {
    strongMatches.push({
      skill: "FastAPI & Data-Backed AI Services",
      proof: "Exposed tiered-latency retrieval APIs (15ms/131ms P95), two-stage CV inference via FastAPI, and MySQL-grounded RAG pipelines.",
      projectId: "gym-ai-chat-coach",
    });
  }

  if (strongMatches.length === 0) {
    strongMatches.push(
      {
        skill: "Hybrid Retrieval & Ranking",
        proof: "Four-stage BM25 + MiniLM + RRF + cross-encoder pipeline benchmarked on 8,200 job postings (nDCG@10: 0.88).",
        projectId: "matchsense-ai",
      },
      {
        skill: "RAG & Computer Vision APIs",
        proof: "Shipped LangChain RAG with MySQL member context and a two-stage 7-class CNN emotion classifier via FastAPI.",
        projectId: "emotion-detection-ai",
      }
    );
  }

  if (/(kubernetes|k8s|terraform|aws|gcp|azure)/.test(lower)) {
    partialOrGaps.push({
      skill: "Enterprise Cloud / K8s",
      note: "Portfolio builds focus on serverless edge (Cloudflare Workers) & Docker rather than large-scale Kubernetes/Terraform clusters.",
    });
  }
  if (/(rust|go|golang|java|c\+\+|scala|spark|kafka)/.test(lower)) {
    partialOrGaps.push({
      skill: "JVM / Systems / Big Data",
      note: "Primary verified stack is TypeScript, React, Node.js, Hono, and Python (FastAPI)—not documented in production Java/Rust/Kafka roles.",
    });
  }
  if (partialOrGaps.length === 0) {
    partialOrGaps.push({
      skill: "Domain-Specific Years / Scale",
      note: "Verify exact production team size and domain tenure directly with Suyash via resume or quick intro call.",
    });
  }

  return {
    roleSummary:
      "Compared your pasted job description against Suyash's indexed portfolio builds (projects.md, bio.md, experience.md).",
    overallFit: strongMatches.length >= 2 ? "Strong Fit" : "Good Fit",
    strongMatches,
    partialOrGaps,
    recommendedNextStep:
      "Review the Under the Hood diagrams linked above, or preview the printable Resume PDF to verify role alignment.",
  };
}

export function buildFreelanceScope(idea: string): ProjectScopeResult {
  const lower = idea.toLowerCase();
  const isAi = /(ai|bot|agent|rag|chat|pdf|voice|ml|automate|llm|smart)/.test(lower);
  const title = isAi
    ? "Grounded AI Workflow / MVP Build"
    : "Full-Stack Web Product MVP";

  return {
    projectTitle: title,
    summary: `Initial architectural scope based on: "${idea.slice(0, 120)}${idea.length > 120 ? "…" : ""}"`,
    suggestedStack: isAi
      ? ["React 19", "TypeScript", "Tailwind v4", "Hono / FastAPI", "Vector DB", "Gemini / LLM API", "Zod"]
      : ["React 19", "TypeScript", "Tailwind v4", "Node.js / Hono", "PostgreSQL", "Cloudflare"],
    mvpPhases: [
      {
        phase: "Phase 1 — Scope & Foundation",
        duration: "Week 1",
        deliverables: ["Core user flow spec", "Schema & API contracts", "Clickable vertical slice"],
      },
      {
        phase: "Phase 2 — Core Build & AI",
        duration: isAi ? "Weeks 2–3" : "Weeks 2–4",
        deliverables: isAi
          ? ["RAG / tool pipeline with Zod guards", "Streaming UI + citation checks", "Rate limiting & fallbacks"]
          : ["Database migrations & auth", "Responsive product UI", "Analytics & error tracking"],
      },
      {
        phase: "Phase 3 — Harden & Launch",
        duration: "Final Week",
        deliverables: ["Red-team / QA pass", "Documentation & repo handover", "Production deployment"],
      },
    ],
    risksAndNotes: [
      "Final timeline depends on third-party integrations, auth complexity, and data readiness.",
      "To confirm scope, clarify target users, must-have v1 outcome, and rough launch date.",
    ],
    estimatedTimeline: isAi ? "3–4 weeks" : "4–6 weeks",
    privacyNotice:
      "Free-tier AI notice: Please do not paste confidential NDA documents, credentials, or private customer data here. Email ghunakesuyash2002@gmail.com for sensitive briefs.",
  };
}

export function createPortfolioTools(
  env: ToolRuntimeEnv,
  telemetry: {
    toolsInvoked: string[];
    chunks: Citation[];
  }
) {
  return {
    // 1. Server Tool: RAG Knowledge Search
    searchKnowledge: tool({
      description:
        "Query Suyash's indexed Markdown knowledge base (bio.md, experience.md, projects.md, freelance-process.md) for verified facts and source citations.",
      inputSchema: z.object({
        query: z.string().min(2).max(400),
      }),
      execute: async ({ query }) => {
        telemetry.toolsInvoked.push("searchKnowledge");
        const { citations, mode } = await searchKnowledgeBase(query, env, 4);
        for (const c of citations) {
          if (!telemetry.chunks.some((x) => x.source === c.source && x.section === c.section)) {
            telemetry.chunks.push(c);
          }
        }
        return {
          mode,
          results: citations,
          found: citations.length > 0,
        };
      },
    }),

    // 2. Server Tool: Cached Live GitHub Activity
    getGithubActivity: tool({
      description:
        "Fetch recent public repositories and activity for Suyash's GitHub profile (cached in Cloudflare KV for 1 hour).",
      inputSchema: z.object({
        reason: z.string().optional(),
      }),
      execute: async () => {
        telemetry.toolsInvoked.push("getGithubActivity");
        return await fetchGithubActivity(env);
      },
    }),

    // 3. Server Tool: Recruiter JD Matcher
    matchJobDescription: tool({
      description:
        "Compare a pasted job description against Suyash's verified skills and flagship projects, returning an honest Fit Breakdown Card.",
      inputSchema: z.object({
        jobDescription: z.string().min(5).max(6000),
      }),
      execute: async ({ jobDescription }) => {
        telemetry.toolsInvoked.push("matchJobDescription");
        const { citations } = await searchKnowledgeBase(jobDescription, env, 3);
        for (const c of citations) {
          if (!telemetry.chunks.some((x) => x.source === c.source && x.section === c.section)) {
            telemetry.chunks.push(c);
          }
        }
        return buildJDMatch(jobDescription);
      },
    }),

    // 4. Server Tool: Client Freelance Project Scoper
    scopeFreelanceProject: tool({
      description:
        "Convert a client's rough app or AI idea into a suggested tech stack, MVP phases, and interactive Project Brief Card.",
      inputSchema: z.object({
        idea: z.string().min(4).max(3000),
      }),
      execute: async ({ idea }) => {
        telemetry.toolsInvoked.push("scopeFreelanceProject");
        const { citations } = await searchKnowledgeBase("freelance process mvp scope", env, 2);
        for (const c of citations) {
          if (!telemetry.chunks.some((x) => x.source === c.source && x.section === c.section)) {
            telemetry.chunks.push(c);
          }
        }
        return buildFreelanceScope(idea);
      },
    }),

    // 5. Client Tool (no execute): UI Navigation & Under the Hood flip
    navigatePortfolio: tool({
      description:
        "Scroll the portfolio to a section (home, work, about, contact, or resume modal) and optionally flip a project card to Under the Hood.",
      inputSchema: z.object({
        section: z
          .enum(["home", "work", "about", "contact", "resume", "play"])
          .optional(),
        projectId: z
          .enum(["matchsense-ai", "gym-ai-chat-coach", "emotion-detection-ai"])
          .optional(),
        openUnderTheHood: z.boolean().optional(),
      }),
    }),

    // 6. Client Tool (no execute): Mini-Game Launcher
    launchMiniGame: tool({
      description:
        "Scroll to and highlight the 2D browser game (Robo Bug Defence).",
      inputSchema: z.object({
        reason: z.string().optional(),
      }),
    }),
  };
}
