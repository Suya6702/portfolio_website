import { Download, ExternalLink, Printer, X } from "lucide-react";
import { siteConfig } from "../../data/siteConfig";
import { projects } from "../../data/projects";
import { capabilityPillars, experienceTimeline } from "../../data/capabilities";
import { usePortfolio } from "../../context/PortfolioContext";

export function ResumeModal() {
  const { resumeOpen, setResumeOpen } = usePortfolio();

  if (!resumeOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Resume Preview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) setResumeOpen(false);
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[16px] border border-[var(--border-hover)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
        {/* Top Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <div>
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-[var(--accent-primary)]">
              Resume Preview
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {siteConfig.fullName} · Printable ATS-friendly layout
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={siteConfig.resumePath}
              target="_blank"
              rel="noreferrer"
              className="btn-outline px-3.5 py-1.5 text-[0.68rem]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open PDF
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-outline px-3.5 py-1.5 text-[0.68rem]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <a
              href={siteConfig.resumePath}
              download="Suyash-Ghunake-Resume.pdf"
              className="btn-primary px-3.5 py-1.5 text-[0.68rem]"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </a>
            <button
              type="button"
              aria-label="Close resume modal"
              onClick={() => setResumeOpen(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="overflow-y-auto p-6 sm:p-10 space-y-6">
          <div className="border-b border-[var(--border-subtle)] pb-5">
            <h2 className="font-[var(--font-serif)] text-4xl font-medium text-[var(--text-primary)]">
              {siteConfig.fullName}
            </h2>
            <p className="mt-1 text-sm font-medium text-[var(--accent-primary)]">
              {siteConfig.role}
            </p>
            <p className="mt-2 font-mono text-[0.72rem] text-[var(--text-secondary)]">
              suyashghunake.com · {siteConfig.email} · {siteConfig.location}
            </p>
          </div>

          <div>
            <p className="type-micro text-[var(--accent-primary)]">Core Capabilities</p>
            <div className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              {capabilityPillars.map((p) => (
                <p key={p.index}>
                  <strong className="text-[var(--text-primary)]">{p.title}:</strong>{" "}
                  {p.tools.join(", ")}
                </p>
              ))}
            </div>
          </div>

          <div>
            <p className="type-micro text-[var(--accent-primary)]">Flagship Builds</p>
            <div className="mt-3 space-y-4">
              {projects.map((p) => (
                <div key={p.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-[var(--text-primary)]">{p.title}</h3>
                    <span className="font-mono text-[0.7rem] text-[var(--text-muted)]">
                      {p.category} · {p.year}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {p.outcome}
                  </p>
                  <p className="mt-1 font-mono text-[0.68rem] text-[var(--text-muted)]">
                    Stack: {p.stack.join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="type-micro text-[var(--accent-primary)]">Experience &amp; Education</p>
            <div className="mt-3 space-y-4">
              {experienceTimeline.map((e) => (
                <div key={e.role}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-[var(--text-primary)]">{e.role}</h3>
                    <span className="font-mono text-[0.7rem] text-[var(--text-muted)]">
                      {e.period}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--accent-primary)]">{e.organization}</p>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                    {e.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
