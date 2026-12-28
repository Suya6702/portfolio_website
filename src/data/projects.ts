export interface ArchitectureBlock {
  step: string;
  title: string;
  detail: string;
  tag: string;
}

export interface ProjectItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  category: string;
  year: string;
  status: string;
  problem: string;
  outcome: string;
  metrics: { label: string; value: string }[];
  stack: string[];
  architecture: ArchitectureBlock[];
  bottleneck: string;
  tradeOff: string;
  liveUrl: string;
  repoUrl: string;
  previewHighlights: string[];
}

/**
 * Selected AI Projects — Suyash Sunil Ghunake
 */
export const projects: ProjectItem[] = [
  {
    id: "matchsense-ai",
    index: "01",
    title: "MatchSense AI",
    subtitle: "Hybrid Retrieval & Explainable Candidate Matching",
    category: "Applied AI · Retrieval Systems",
    year: "2026",
    status: "Flagship Build",
    problem:
      "Keyword-only hiring filters miss qualified candidates with differently phrased experience, while naive dense-vector search struggles with exact skill terms and provides opaque scores recruiters cannot trust.",
    outcome:
      "Four-stage hybrid retrieval pipeline (BM25 + MiniLM dense vectors + Reciprocal Rank Fusion + cross-encoder reranking) benchmarked across 8,200 job postings, delivering explainable structured JSON match reports via FastAPI to a recruiter dashboard.",
    metrics: [
      { label: "Recall@5", value: "0.94" },
      { label: "MRR", value: "0.91" },
      { label: "P95 Fast / Deep", value: "15 / 131ms" },
    ],
    stack: [
      "Python",
      "FastAPI",
      "BM25",
      "MiniLM",
      "Reciprocal Rank Fusion",
      "Cross-Encoder",
      "Structured JSON",
    ],
    architecture: [
      {
        step: "01",
        title: "BM25 Sparse Retrieval",
        detail: "Exact lexical matching over skills and titles; powers 15ms P95 autocomplete path.",
        tag: "15ms P95",
      },
      {
        step: "02",
        title: "MiniLM Dense Search",
        detail: "Semantic vector retrieval capturing conceptual fit beyond exact keyword overlap.",
        tag: "Vectors",
      },
      {
        step: "03",
        title: "RRF + Cross-Encoder",
        detail: "Fuses sparse/dense ranks via Reciprocal Rank Fusion, then reranks top candidates.",
        tag: "131ms P95",
      },
      {
        step: "04",
        title: "FastAPI Explain Layer",
        detail: "Serves structured JSON (matched skills, gaps, confidence score) to recruiter UI.",
        tag: "JSON API",
      },
    ],
    bottleneck:
      "Balancing retrieval accuracy against real-time recruiter latency across 8,200 job postings without running heavy cross-encoder reranking on every keystroke.",
    tradeOff:
      "Implemented a tiered latency strategy—15ms P95 BM25-only for instant autocomplete vs. 131ms P95 hybrid + cross-encoder reranking for deep candidate screening (nDCG@10: 0.88, Precision@10: 0.81).",
    liveUrl: "https://suyashghunake.com/#work",
    repoUrl: "https://github.com/suyashghunake",
    previewHighlights: [
      "Benchmarked on 8,200 job postings (nDCG@10: 0.88, Precision@10: 0.81)",
      "Tiered latency: 15ms P95 autocomplete vs. 131ms P95 deep screening",
      "Returns matched skills, missing gaps & calibrated confidence score",
    ],
  },
  {
    id: "gym-ai-chat-coach",
    index: "02",
    title: "Gym AI Chat Coach",
    subtitle: "Domain-Specific RAG Chatbot with Member Context",
    category: "RAG · Full-Stack AI",
    year: "2026",
    status: "Flagship Build",
    problem:
      "Generic fitness chatbots give repetitive, one-size-fits-all advice and lose track of a member's actual workout history, recovery status, and membership plan across turns.",
    outcome:
      "LangChain RAG pipeline ingesting structured gym domain knowledge (exercise library, nutrition plans, recovery protocols) into a vector store, enriched with live MySQL member data and multi-turn conversation buffer memory.",
    metrics: [
      { label: "Grounding", value: "RAG + SQL" },
      { label: "Memory", value: "Multi-Turn" },
      { label: "Prompt Control", value: "Few-Shot" },
    ],
    stack: [
      "Python",
      "LangChain",
      "Vector Store",
      "MySQL",
      "Conversation Buffers",
      "Prompt Engineering",
    ],
    architecture: [
      {
        step: "01",
        title: "Domain Knowledge Index",
        detail: "Ingests structured exercise library, nutrition plans & recovery protocols.",
        tag: "Vector DB",
      },
      {
        step: "02",
        title: "MySQL Member Context",
        detail: "Injects live workout history, progress metrics & membership tier per query.",
        tag: "MySQL",
      },
      {
        step: "03",
        title: "LangChain RAG & Memory",
        detail: "Combines retrieved docs with multi-turn session state via conversation buffers.",
        tag: "LangChain",
      },
      {
        step: "04",
        title: "Constrained Response",
        detail: "Applies system role prompts, few-shot Q&A examples & strict format rules.",
        tag: "Guardrails",
      },
    ],
    bottleneck:
      "Blending unstructured vector retrieval (exercises/nutrition/recovery) cleanly with relational member records while maintaining coherent multi-turn coaching context.",
    tradeOff:
      "Enforced system role prompts, few-shot Q&A exemplars, and output format constraints alongside conversation buffers—trading slightly tighter prompt structure for consistent, personalized coaching replies.",
    liveUrl: "https://suyashghunake.com/#work",
    repoUrl: "https://github.com/suyashghunake",
    previewHighlights: [
      "Multi-turn session continuity powered by conversation buffers",
      "Live MySQL injection for workout history, progress & tier",
      "System role prompts + few-shot Q&A + format constraints",
    ],
  },
  {
    id: "emotion-detection-ai",
    index: "03",
    title: "Emotion Detection AI",
    subtitle: "Multi-Class Facial Expression Classifier",
    category: "Computer Vision · Deep Learning",
    year: "2025",
    status: "Flagship Build",
    problem:
      "Single-pass image classifiers degrade badly on real-world photos and video streams where faces appear at varied scales, angles, and lighting conditions.",
    outcome:
      "Two-stage vision pipeline pairing face detection with a transfer-learned CNN classifying 7 facial emotion categories from static images and video frames, served via FastAPI with per-face labels and confidence scores.",
    metrics: [
      { label: "Classes", value: "7 Emotions" },
      { label: "Pipeline", value: "2-Stage CV" },
      { label: "Input Modes", value: "Img + Video" },
    ],
    stack: [
      "Python",
      "Transfer Learning",
      "CNN",
      "Computer Vision",
      "Data Augmentation",
      "FastAPI",
    ],
    architecture: [
      {
        step: "01",
        title: "Frame / Image Ingestion",
        detail: "Accepts static images and video frames normalized for real-time inference.",
        tag: "Input",
      },
      {
        step: "02",
        title: "Facial Detection Stage",
        detail: "Localizes and crops each face region to remove noisy background context.",
        tag: "Stage 1",
      },
      {
        step: "03",
        title: "Transfer-Learned CNN",
        detail: "Classifies 7 emotions; trained with flip, rotation & brightness jitter augs.",
        tag: "Stage 2",
      },
      {
        step: "04",
        title: "FastAPI Scoring API",
        detail: "Returns structured per-face emotion labels and prediction confidence scores.",
        tag: "FastAPI",
      },
    ],
    bottleneck:
      "Generalizing across uneven lighting, head tilt, and video frame variations across 7 closely related facial expression classes.",
    tradeOff:
      "Decoupled inference into a two-stage detector → CNN classifier instead of end-to-end classification, accepting slight extra per-frame detection work for cleaner face crops and higher prediction reliability.",
    liveUrl: "https://suyashghunake.com/#work",
    repoUrl: "https://github.com/suyashghunake",
    previewHighlights: [
      "Trained with horizontal flip, random rotation & brightness jitter",
      "Supports both static images and multi-frame video inputs",
      "Returns per-face bounding emotion label & confidence via FastAPI",
    ],
  },
];
