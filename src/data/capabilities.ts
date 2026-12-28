export interface CapabilityPillar {
  index: string;
  title: string;
  summary: string;
  tools: string[];
  outcome: string;
}

export interface TimelineEntry {
  period: string;
  role: string;
  organization: string;
  type: "Experience" | "Engineering" | "Education";
  summary: string;
  highlights: string[];
}

export interface LabExperiment {
  title: string;
  tag: string;
  description: string;
  href: string;
}

export const capabilityPillars: CapabilityPillar[] = [
  {
    index: "01",
    title: "End-to-End Web Products",
    summary:
      "Design systems, responsive React 19 interfaces, optimistic state architecture, and tactile micro-interactions shipped with sub-second paint targets and near-zero layout shift.",
    tools: ["React 19", "TypeScript", "Next.js / Vite", "Tailwind CSS v4", "Framer Motion"],
    outcome: "Production UX that earns trust in 3 seconds.",
  },
  {
    index: "02",
    title: "Practical AI & ML Systems",
    summary:
      "Grounded RAG pipelines, schema-validated tool-calling agents, voice STT/TTS orchestration, client-side ML loops, and evaluation telemetry that keep outputs verifiable.",
    tools: ["Vercel AI SDK", "Gemini API", "Vectorize / pgvector", "Zod", "Workers AI"],
    outcome: "Reliable AI engineered for production, not demos.",
  },
  {
    index: "03",
    title: "Backend & Edge Architecture",
    summary:
      "Typed REST & SSE streaming APIs, relational modeling, KV caching strategies, rate limiting, and resilient fallback layers that stay fast under traffic spikes and tight budgets.",
    tools: ["Node.js", "Python (FastAPI)", "Hono", "Cloudflare Workers", "PostgreSQL", "Docker"],
    outcome: "Observable APIs with disciplined unit economics.",
  },
];

export const experienceTimeline: TimelineEntry[] = [
  {
    period: "2024 — Present",
    role: "Full-Stack & AI/ML Software Engineer",
    organization: "Independent Builder & Product Consulting",
    type: "Experience",
    summary:
      "Designing and shipping complete web applications, agentic RAG co-pilots, and backend APIs for founders, product teams, and applied R&D.",
    highlights: [
      "Architected edge-deployed AI assistants with Zod-validated tool calling, source citation pills, and Inspect Trace telemetry.",
      "Reduced inference cost and tail latency through KV edge caching, tiered model routing, and heading-aware retrieval chunking.",
      "Delivered voice-enabled interfaces with automatic browser/cloud STT & TTS fallbacks and strict zero-hallucination guardrails.",
    ],
  },
  {
    period: "2022 — 2024",
    role: "Software Engineering Builds & Open Source",
    organization: "Full-Stack Systems & Applied ML",
    type: "Engineering",
    summary:
      "Built typed TypeScript and Python systems across real-time synchronization, document ingestion pipelines, and interactive HTML5 Canvas graphics.",
    highlights: [
      "Shipped REST/SSE backends, idempotent webhook dispatchers, and PostgreSQL data models with clean migrations.",
      "Authored reusable vector ingestion scripts, Markov/heuristic browser AI experiments, and accessible UI primitives.",
    ],
  },
  {
    period: "B.E. / B.Tech",
    role: "Computer Science & Engineering",
    organization: "Update with University Name & Graduation Year",
    type: "Education",
    summary:
      "Strong foundation in core systems, algorithmic thinking, database internals, and practical machine learning.",
    highlights: [
      "Core coursework: Data Structures & Algorithms, DBMS, Operating Systems, Computer Networks, Machine Learning.",
    ],
  },
];

export const labExperiments: LabExperiment[] = [
  {
    title: "Robo Bug Defence",
    tag: "Canvas 2D",
    description:
      "60fps browser defence game with 4 bug classes, orbital lasers, and zero backend calls.",
    href: "#play",
  },
  {
    title: "Fluid Ribbon Particle Engine",
    tag: "Canvas 2D",
    description:
      "Dual-mode additive/multiply physics core with gravity wells, shockwaves & audio reactivity.",
    href: "#home",
  },
  {
    title: "Heading-Aware RAG Chunker",
    tag: "Vectorize",
    description:
      "TypeScript ingestion CLI that slices Markdown by heading and preserves source citation anchors.",
    href: "https://github.com/suyashghunake",
  },
  {
    title: "Edge Guardrails & KV Limiter",
    tag: "Hono",
    description:
      "Reusable sliding-window IP limiter and FAQ cache middleware for Cloudflare Workers.",
    href: "https://github.com/suyashghunake",
  },
];
