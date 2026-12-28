import { useEffect, useState } from "react";
import { FileText, Sparkles } from "lucide-react";
import { siteConfig } from "../../data/siteConfig";
import { usePortfolio } from "../../context/PortfolioContext";
import { LightBulbToggle } from "./LightBulbToggle";

export function Navbar() {
  const { setResumeOpen, setCopilotOpen, scanToSection, scanState } = usePortfolio();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>("home");

  useEffect(() => {
    const syncActive = () => {
      setScrolled(window.scrollY > 24);
      const nearBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 120;
      if (nearBottom) {
        setActiveId("contact");
        return;
      }
      const ids = ["home", "work", "play", "about", "contact"];
      const offset = window.scrollY + 180;
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = document.getElementById(ids[i]);
        if (el && el.offsetTop <= offset) {
          setActiveId(ids[i]);
          break;
        }
      }
    };

    const onPopState = () => {
      const hashId = window.location.hash.replace(/^#/, "");
      const validIds = ["home", "work", "play", "about", "contact"];
      if (hashId && validIds.includes(hashId)) {
        setActiveId(hashId);
        if (hashId === "contact" && document.querySelector("[data-curtain='active']")) {
          window.scrollTo({
            top: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
            behavior: "auto",
          });
        } else {
          const el = document.getElementById(hashId);
          if (el) el.scrollIntoView({ behavior: "auto", block: "start" });
        }
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
        setActiveId("home");
      }
    };

    window.addEventListener("scroll", syncActive, { passive: true });
    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", onPopState);
    syncActive();
    return () => {
      window.removeEventListener("scroll", syncActive);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", onPopState);
    };
  }, []);

  const handleNav = (id: string) => {
    setMobileOpen(false);
    if (scanState.active) return;
    setActiveId(id);
    scanToSection(id);
  };

  return (
    <header
      className={`no-print fixed inset-x-0 top-0 z-40 transition-all duration-300 ${scrolled
        ? "border-b border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-xl py-3"
        : "bg-transparent py-5"
        }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 sm:px-8">
        {/* Editorial Serif Wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNav("home");
          }}
          className="group flex items-baseline gap-2.5 text-[var(--text-primary)]"
        >
          <span className="font-[var(--font-serif)] text-[1.45rem] font-medium tracking-[-0.015em] leading-none">
            Suyash <span className="italic text-[var(--accent-primary)]">Ghunake</span>
          </span>
        </a>

        {/* Desktop Nav — Single-page: Home, Work, About, Contact */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-right gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/55 px-2 py-1 backdrop-blur-md">
          {siteConfig.navItems.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.id);
                }}
                className={`rounded-full px-4 py-1.5 text-[0.76rem] font-medium tracking-[0.06em] uppercase transition-all duration-200 ${isActive
                  ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right Controls */}
        {/* <div className="flex items-right gap-2.5">
          <button
            type="button"
            onClick={() => setResumeOpen(true)}
            className="hidden sm:inline-flex items-right gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-2 text-[0.72rem] font-mono uppercase tracking-[0.1em] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Resume
          </button>

          <button
            type="button"
            onClick={() => setCopilotOpen(true)}
            className="hidden lg:inline-flex items-right gap-1.5 rounded-full border border-[var(--border-hover)] bg-[var(--surface-card)]/70 px-3.5 py-2 text-[0.72rem] font-mono uppercase tracking-[0.1em] text-[var(--text-primary)] transition-all hover:bg-[var(--wash-hover)] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            AI
            <kbd className="ml-0.5 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[0.65rem] text-[var(--text-muted)]">
              ⌘K
            </kbd>
          </button>

          <ThemeToggle />

          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/70 text-[var(--text-primary)] cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div> */}
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden mx-5 mt-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/95 p-4 backdrop-blur-xl shadow-[var(--shadow-card)]">
          <div className="flex flex-col gap-1">
            {siteConfig.navItems.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.id);
                }}
                className={`rounded-xl px-4 py-2.5 text-sm font-medium ${activeId === item.id
                  ? "bg-[var(--surface-tinted)] text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)]"
                  }`}
              >
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setResumeOpen(true);
                }}
                className="btn-outline flex-1 py-2.5 text-xs"
              >
                <FileText className="h-3.5 w-3.5" /> Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setCopilotOpen(true);
                }}
                className="btn-primary flex-1 py-2.5 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" /> Ask AI
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hanging Pull-Cord Edison Light Bulb (controls Dark <-> Light Mode) */}
      <LightBulbToggle />
    </header>
  );
}
