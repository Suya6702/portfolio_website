export type VoiceState = "idle" | "listening" | "thinking" | "speaking";

export type ParticleMode = "fluid" | "neural" | "ambient";

export interface Citation {
  source: string;
  section: string;
  score: number;
  snippet: string;
}

export interface TraceMetadata {
  intent: string;
  mode: "live-gemini" | "local-preview" | "kv-cache" | "fallback";
  ttftMs: number;
  totalMs?: number;
  tokens?: {
    prompt: number;
    completion: number;
    total: number;
  };
  toolsInvoked: string[];
  chunks: Citation[];
}

export interface JDMatchResult {
  roleSummary: string;
  overallFit: "Strong Fit" | "Good Fit" | "Partial Fit";
  strongMatches: { skill: string; proof: string; projectId?: string }[];
  partialOrGaps: { skill: string; note: string }[];
  recommendedNextStep: string;
}

export interface ProjectScopeResult {
  projectTitle: string;
  summary: string;
  suggestedStack: string[];
  mvpPhases: { phase: string; duration: string; deliverables: string[] }[];
  risksAndNotes: string[];
  estimatedTimeline: string;
  privacyNotice: string;
}

export interface GithubRepoSummary {
  name: string;
  description: string;
  language: string;
  stars: number;
  updatedAt: string;
  url: string;
}

export interface GithubActivityResult {
  username: string;
  source: "live-api" | "kv-cache" | "curated-snapshot";
  totalPublicRepos: number;
  repos: GithubRepoSummary[];
  recentHighlight: string;
}
