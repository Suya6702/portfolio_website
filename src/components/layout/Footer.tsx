import { Github, Linkedin, Mail, ArrowUpRight } from "lucide-react";
import { siteConfig } from "../../data/siteConfig";
import { usePortfolio } from "../../context/PortfolioContext";

export function Footer() {
  const { navigateToSection, setResumeOpen, theme } = usePortfolio();

  return (
    <footer className="no-print border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-[var(--font-serif)] text-2xl font-medium text-[var(--text-primary)]">
              Suyash <span className="italic text-[var(--accent-primary)]">Ghunake</span>
            </p>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              {siteConfig.role} · Built on React 19, Hono &amp; Cloudflare Edge
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-mono uppercase tracking-[0.12em] text-[var(--text-secondary)]">
            {siteConfig.navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToSection(item.id)}
                className="hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className="inline-flex items-center gap-1 hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
            >
              Resume <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {siteConfig.social.github && (
              <a
                href={siteConfig.social.github}
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)]"
              >
                <Github className="h-4 w-4" />
              </a>
            )}
            {siteConfig.social.linkedin && (
              <a
                href={siteConfig.social.linkedin}
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)]"
              >
                <Linkedin className="h-4 w-4" />
              </a>
            )}
            {siteConfig.email && (
              <a
                href={`mailto:${siteConfig.email}`}
                aria-label="Email Suyash"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)]"
              >
                <Mail className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-6 sm:flex-row sm:items-center sm:justify-between text-[0.72rem] font-mono text-[var(--text-muted)]">
          <p>© {new Date().getFullYear()} {siteConfig.fullName}. All rights reserved.</p>
          <p>
            Active palette:{" "}
            <span className="text-[var(--accent-primary)]">
              {theme === "dark"
                ? "01 Dark · Oxblood Velvet & Champagne Gold"
                : "04 Light · Silk Ivory & Venetian Ruby"}
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
