import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Gamepad2,
  Github,
  Send,
  ShieldAlert,
  Star,
} from "lucide-react";
import type {
  GithubActivityResult,
  JDMatchResult,
  ProjectScopeResult,
} from "../../../shared/types";
import { usePortfolio } from "../../context/PortfolioContext";

export function ToolSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 animate-pulse">
      <p className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[var(--accent-primary)]">
        {label}
      </p>
      <div className="mt-2 h-2.5 w-3/4 rounded bg-[var(--border-subtle)]" />
      <div className="mt-1.5 h-2.5 w-1/2 rounded bg-[var(--border-subtle)]" />
    </div>
  );
}

export function JDMatchCard({ data }: { data: JDMatchResult }) {
  const { navigateToSection, toggleProjectView } = usePortfolio();

  return (
    <div className="mt-2.5 rounded-[12px] border border-[var(--border-hover)] bg-[var(--bg-subtle)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-micro text-[var(--accent-primary)]">JD Fit Breakdown</span>
        <span className="rounded-full border border-[var(--status-ok)]/40 bg-[var(--status-ok)]/10 px-2.5 py-0.5 font-mono text-[0.65rem] text-[var(--status-ok)]">
          {data.overallFit}
        </span>
      </div>
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{data.roleSummary}</p>

      <div>
        <p className="font-mono text-[0.64rem] uppercase tracking-[0.1em] text-[var(--status-ok)]">
          Strong Matches
        </p>
        <ul className="mt-1.5 space-y-1.5">
          {data.strongMatches.map((m) => (
            <li key={m.skill} className="flex items-start gap-2 text-xs text-[var(--text-primary)]">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-ok)]" />
              <span>
                <strong>{m.skill}:</strong>{" "}
                <span className="text-[var(--text-secondary)]">{m.proof}</span>
                {m.projectId && (
                  <button
                    type="button"
                    onClick={() => {
                      toggleProjectView(m.projectId!, true);
                      navigateToSection(`project-${m.projectId}`);
                    }}
                    className="ml-1.5 font-mono text-[0.64rem] text-[var(--accent-primary)] underline cursor-pointer"
                  >
                    Inspect
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {data.partialOrGaps.length > 0 && (
        <div>
          <p className="font-mono text-[0.64rem] uppercase tracking-[0.1em] text-[var(--status-warn)]">
            Honest Partial / Gaps
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {data.partialOrGaps.map((g) => (
              <li key={g.skill} className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-warn)]" />
                <span>
                  <strong className="text-[var(--text-primary)]">{g.skill}:</strong> {g.note}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ProjectScopeCard({ data }: { data: ProjectScopeResult }) {
  const { setContactPrefill, navigateToSection, setCopilotOpen } = usePortfolio();

  const handleSendToSuyash = () => {
    const brief = [
      `Project: ${data.projectTitle}`,
      `Summary: ${data.summary}`,
      `Estimated Timeline: ${data.estimatedTimeline}`,
      `Suggested Stack: ${data.suggestedStack.join(", ")}`,
      `Phases: ${data.mvpPhases.map((p) => `${p.phase} (${p.duration})`).join(" → ")}`,
    ].join("\n");
    setContactPrefill(brief);
    setCopilotOpen(false);
    navigateToSection("contact");
  };

  return (
    <div className="mt-2.5 rounded-[12px] border border-[var(--border-hover)] bg-[var(--bg-subtle)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-micro text-[var(--accent-primary)]">Project Brief Card</span>
        <span className="font-mono text-[0.66rem] text-[var(--text-muted)]">
          Est. {data.estimatedTimeline}
        </span>
      </div>
      <div>
        <h4 className="text-sm font-semibold text-[var(--text-primary)]">{data.projectTitle}</h4>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{data.summary}</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {data.suggestedStack.map((tech) => (
          <span
            key={tech}
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-mono text-[0.62rem] text-[var(--text-secondary)]"
          >
            {tech}
          </span>
        ))}
      </div>

      <div className="space-y-1.5">
        {data.mvpPhases.map((p) => (
          <div
            key={p.phase}
            className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[0.66rem]">
              <span className="text-[var(--text-primary)]">{p.phase}</span>
              <span className="text-[var(--accent-primary)]">{p.duration}</span>
            </div>
            <p className="mt-0.5 text-[0.72rem] text-[var(--text-secondary)]">
              {p.deliverables.join(" · ")}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2 rounded-[8px] border border-[var(--status-warn)]/30 bg-[var(--status-warn)]/5 px-2.5 py-2 text-[0.66rem] text-[var(--text-secondary)]">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-warn)]" />
        <span>{data.privacyNotice}</span>
      </div>

      <button
        type="button"
        onClick={handleSendToSuyash}
        className="btn-primary w-full py-2 text-[0.7rem]"
      >
        <Send className="h-3.5 w-3.5" />
        Send Brief to Suyash
      </button>
    </div>
  );
}

export function GithubActivityCard({ data }: { data: GithubActivityResult }) {
  return (
    <div className="mt-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 type-micro text-[var(--accent-primary)]">
          <Github className="h-3.5 w-3.5" />@{data.username}
        </span>
        <span className="font-mono text-[0.62rem] text-[var(--text-muted)]">
          {data.source}
        </span>
      </div>
      <div className="space-y-1.5">
        {data.repos.map((r) => (
          <a
            key={r.name}
            href={r.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-start justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 transition-colors hover:border-[var(--border-hover)]"
          >
            <div className="min-w-0">
              <p className="truncate font-mono text-[0.72rem] font-medium text-[var(--text-primary)]">
                {r.name}
              </p>
              <p className="truncate text-[0.7rem] text-[var(--text-secondary)]">
                {r.description}
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-2 font-mono text-[0.64rem] text-[var(--text-muted)]">
              <span>{r.language}</span>
              <span className="inline-flex items-center gap-0.5 text-[var(--accent-primary)]">
                <Star className="h-2.5 w-2.5" />
                {r.stars}
              </span>
              <ArrowUpRight className="h-3 w-3" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

export function GameLauncherCard() {
  const { triggerGameLaunch, setCopilotOpen } = usePortfolio();
  return (
    <div className="mt-2.5 flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-hover)] bg-[var(--surface-tinted)]/70 p-3.5">
      <div className="flex items-center gap-2.5">
        <Gamepad2 className="h-4 w-4 text-[var(--accent-primary)]" />
        <div>
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Robo Bug Defence
          </p>
          <p className="text-[0.68rem] font-mono text-[var(--text-muted)]">
            2D canvas defence game · zero server calls
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          setCopilotOpen(false);
          triggerGameLaunch();
        }}
        className="btn-primary px-3.5 py-1.5 text-[0.68rem]"
      >
        Play Now
      </button>
    </div>
  );
}
