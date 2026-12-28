import { Download, ExternalLink, X } from "lucide-react";
import { siteConfig } from "../../data/siteConfig";
import { usePortfolio } from "../../context/PortfolioContext";

export function ResumeModal() {
  const { resumeOpen, setResumeOpen } = usePortfolio();

  if (!resumeOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Resume Preview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) setResumeOpen(false);
      }}
    >
      <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[16px] border border-[var(--border-hover)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
        {/* Top Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3">
          <div>
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-[var(--accent-primary)]">
              Resume Preview
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {siteConfig.fullName} · Official PDF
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

        {/* Exact Embedded PDF Preview */}
        <div className="relative flex-1 bg-[var(--bg-subtle)]">
          <object
            data={`${siteConfig.resumePath}#view=FitH`}
            type="application/pdf"
            aria-label={`${siteConfig.fullName} Resume PDF`}
            className="h-full w-full"
          >
            <iframe
              src={`${siteConfig.resumePath}#view=FitH`}
              title={`${siteConfig.fullName} Resume PDF`}
              className="h-full w-full border-0"
            />
            <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                Inline PDF preview isn&apos;t supported in this browser.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <a
                  href={siteConfig.resumePath}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open PDF
                </a>
                <a
                  href={siteConfig.resumePath}
                  download="Suyash-Ghunake-Resume.pdf"
                  className="btn-primary"
                >
                  <Download className="h-4 w-4" />
                  Download PDF
                </a>
              </div>
            </div>
          </object>
        </div>
      </div>
    </div>
  );
}
