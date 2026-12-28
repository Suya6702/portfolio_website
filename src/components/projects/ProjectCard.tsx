import { ArrowUpRight, Cpu, Github, Layers, Sparkles } from "lucide-react";
import type { ProjectItem } from "../../data/projects";
import { usePortfolio } from "../../context/PortfolioContext";
import { ArchitectureDiagram } from "./ArchitectureDiagram";

export function ProjectCard({ project }: { project: ProjectItem }) {
  const { underTheHoodMap, toggleProjectView, askCopilot } = usePortfolio();
  const isUnderHood = Boolean(underTheHoodMap[project.id]);

  return (
    <article
      id={`project-${project.id}`}
      className="group rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-card)] transition-all duration-300 hover:border-[var(--border-hover)] shadow-[var(--shadow-card)] overflow-hidden"
    >
      {/* Top Meta & In-Place Toggle Header */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex items-center gap-3.5">
          <span className="font-mono text-xs tracking-[0.14em] text-[var(--accent-primary)]">
            {project.index}
          </span>
          <div>
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {project.category} · {project.year}
            </p>
            <h3 className="type-h3 mt-0.5 text-[var(--text-primary)]">{project.title}</h3>
          </div>
        </div>

        {/* Zero-CLS Two-Layer Switcher */}
        <div
          role="tablist"
          aria-label={`View mode for ${project.title}`}
          className="inline-flex self-start rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 sm:self-center"
        >
          <button
            role="tab"
            type="button"
            aria-selected={!isUnderHood}
            onClick={() => toggleProjectView(project.id, false)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[0.68rem] uppercase tracking-[0.1em] transition-all cursor-pointer ${
              !isUnderHood
                ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="h-3 w-3" />
            Product View
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={isUnderHood}
            onClick={() => toggleProjectView(project.id, true)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[0.68rem] uppercase tracking-[0.1em] transition-all cursor-pointer ${
              isUnderHood
                ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Cpu className="h-3 w-3" />
            Under the Hood
          </button>
        </div>
      </div>

      {/* Zero-CLS Stacked Grid Container — both layers share the same cell so height never jumps */}
      <div
        className={`grid transition-colors duration-300 ${
          isUnderHood ? "bg-[var(--bg-subtle)]/75" : "bg-transparent"
        }`}
      >
        {/* LAYER 1: PRODUCT VIEW */}
        <div
          aria-hidden={isUnderHood}
          className={`col-start-1 row-start-1 p-6 sm:p-7 transition-opacity duration-250 ${
            isUnderHood ? "opacity-0 pointer-events-none select-none" : "opacity-100"
          }`}
        >
          <p className="text-[0.95rem] font-medium text-[var(--accent-primary)]">
            {project.subtitle}
          </p>

          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <p className="type-micro text-[var(--text-muted)]">Problem Solved</p>
                <p className="mt-1.5 text-[0.94rem] leading-relaxed text-[var(--text-secondary)]">
                  {project.problem}
                </p>
              </div>
              <div>
                <p className="type-micro text-[var(--text-muted)]">Measurable Outcome</p>
                <p className="mt-1.5 text-[0.94rem] leading-relaxed text-[var(--text-primary)]">
                  {project.outcome}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div className="grid grid-cols-3 gap-2 border-b border-[var(--border-subtle)] pb-3">
                {project.metrics.map((m) => (
                  <div key={m.label}>
                    <p className="font-mono text-[0.62rem] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      {m.label}
                    </p>
                    <p className="mt-0.5 font-[var(--font-serif)] text-xl font-semibold text-[var(--text-primary)]">
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>
              <ul className="space-y-1.5 text-[0.8rem] text-[var(--text-secondary)]">
                {project.previewHighlights.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {project.stack.map((tech) => (
              <span
                key={tech}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/80 px-2.5 py-1 font-mono text-[0.68rem] text-[var(--text-secondary)]"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>

        {/* LAYER 2: UNDER THE HOOD */}
        <div
          aria-hidden={!isUnderHood}
          className={`col-start-1 row-start-1 p-6 sm:p-7 transition-opacity duration-250 ${
            isUnderHood ? "opacity-100" : "opacity-0 pointer-events-none select-none"
          }`}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <p className="type-micro text-[var(--accent-primary)]">
              4-Block System Architecture
            </p>
            <span className="font-mono text-[0.68rem] text-[var(--text-muted)]">
              Zero-CLS Inspection View
            </span>
          </div>

          <ArchitectureDiagram blocks={project.architecture} />

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
              <p className="type-micro text-[var(--accent-secondary)]">
                Hardest Technical Bottleneck
              </p>
              <p className="mt-2 text-[0.86rem] leading-relaxed text-[var(--text-secondary)]">
                {project.bottleneck}
              </p>
            </div>
            <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
              <p className="type-micro text-[var(--accent-primary)]">
                Key Engineering Trade-off
              </p>
              <p className="mt-2 text-[0.86rem] leading-relaxed text-[var(--text-secondary)]">
                {project.tradeOff}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-6 py-4 sm:px-7">
        <div className="flex flex-wrap items-center gap-4 text-[0.74rem] font-mono uppercase tracking-[0.1em]">
          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target={project.liveUrl.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
            >
              Live Demo <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
          {project.repoUrl && (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
            >
              <Github className="h-3.5 w-3.5" /> Source Code
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            askCopilot(
              `Give me a concise architectural walkthrough of ${project.title}, including its hardest bottleneck and trade-off.`
            )
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hover)] bg-[var(--surface-tinted)]/60 px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.08em] text-[var(--accent-primary)] transition-colors hover:bg-[var(--wash-hover)] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Ask AI About This
        </button>
      </div>
    </article>
  );
}
