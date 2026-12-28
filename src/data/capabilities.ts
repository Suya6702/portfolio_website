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
    title: "LLM, RAG & Information Retrieval",
    summary:
      "Hybrid retrieval pipelines (BM25 + dense vector search + RRF + cross-encoder reranking), LangChain RAG chatbots with multi-turn memory, prompt engineering, and structured evaluation.",
    tools: ["LangChain", "OpenAI API", "Claude API", "ChromaDB", "Pinecone", "MiniLM", "BM25"],
    outcome: "Recall@5: 0.94 & nDCG@10: 0.88 across 8,200 postings.",
  },
  {
    index: "02",
    title: "Machine Learning & Computer Vision",
    summary:
      "Sentence embeddings, NLP pipelines, transfer-learned CNN classifiers (ResNet, EfficientNet), data augmentation, and two-stage face/image inference APIs.",
    tools: ["PyTorch", "Scikit-learn", "OpenCV", "Hugging Face", "ResNet", "EfficientNet"],
    outcome: "Production-oriented models served cleanly over FastAPI.",
  },
  {
    index: "03",
    title: "Backend, Databases & Full-Stack",
    summary:
      "High-throughput REST APIs, composite MySQL indexing and query tuning, ETL pipelines, Dockerized deployments, and modern React / Next.js interfaces.",
    tools: ["Python (FastAPI)", "PHP (Laravel)", "MySQL", "React.js", "Next.js", "Docker", "AWS"],
    outcome: "112 endpoints engineered & 40% P95 latency reduction.",
  },
];

export const experienceTimeline: TimelineEntry[] = [
  {
    period: "Sep 2024 — Jul 2026",
    role: "Junior Software Developer",
    organization: "Seaquid Technology Pvt. Ltd · Kolhapur",
    type: "Experience",
    summary:
      "Engineered multi-tenant analytics APIs, optimized relational database workloads, and delivered the full gym management backend integrated with the Gym AI Chat Coach.",
    highlights: [
      "Engineered 112 REST API endpoints for a multi-tenant analytics platform serving dynamic, data-driven reports to 5+ enterprise clients across industries.",
      "Reduced API response latency by 40% (2.5s → 1.5s at P95) through composite MySQL index design, query restructuring, and server-side result caching.",
      "Developed normalized relational schemas for backend data pipelines, reducing average query execution time by 35% by eliminating redundant cross-table joins.",
      "Delivered full gym management software — member lifecycle, attendance tracking, billing, and trainer assignment — integrated as the structured data backend for the Gym AI Chat Coach.",
      "Integrated third-party REST APIs (payment gateway, email service, data providers) into the platform backend using standardized adapter patterns.",
    ],
  },
  {
    period: "Feb 2024 — Apr 2024",
    role: "Software Developer Intern",
    organization: "Magna Seating Pvt. Ltd · Pune",
    type: "Experience",
    summary:
      "Automated ERP quality-control ETL pipelines and operations reporting workflows with structured logging for faster diagnostics.",
    highlights: [
      "Built a Python/SQL ETL pipeline to extract, transform, and load quality-control data from an ERP system into a reporting database for downstream analysis.",
      "Automated Excel report generation via VBA macros, reducing per-report time from 3+ hours to under 10 minutes — an estimated 25+ hours/week saved across a 30-member operations team.",
      "Introduced structured logging conventions across scripts, reducing mean time to diagnose issues during maintenance cycles.",
    ],
  },
  {
    period: "Graduated Jun 2024",
    role: "B.Tech in Computer Engineering",
    organization: "KIT's College of Engineering, Kolhapur — Shivaji University",
    type: "Education",
    summary:
      "Relevant Coursework: Data Structures & Algorithms, DBMS, Web Development, Software Engineering, System Design.",
    highlights: [
      "Hugging Face NLP Course — Transformers, tokenization, model fine-tuning pipelines.",
      "LangChain for LLM Application Development — RAG, agents, memory, retrieval chains.",
      "OpenAI API in Practice — Prompt engineering, function calling, embeddings.",
    ],
  },
];

export const labExperiments: LabExperiment[] = [
  {
    title: "Plant Disease Detection AI",
    tag: "Computer Vision",
    description:
      "EfficientNet transfer learning classifier across 15+ disease categories with a modular retraining pipeline deployed via FastAPI.",
    href: "https://github.com/Suya6702",
  },
  {
    title: "AI Document Summarizer",
    tag: "LLM / FastAPI",
    description:
      "LLM-based PDF summarization pipeline with configurable prompts and async FastAPI endpoints for concurrent requests.",
    href: "https://github.com/Suya6702",
  },
  {
    title: "AI Career Match System",
    tag: "NLP / Embeddings",
    description:
      "Sentence-Transformers embedding recommender ranking career paths by cosine similarity, served via FastAPI.",
    href: "https://github.com/Suya6702",
  },
  {
    title: "Robo Bug Defence",
    tag: "Canvas 2D",
    description:
      "60fps browser defence game with 4 bug classes, orbital lasers, and zero backend calls.",
    href: "#play",
  },
];
