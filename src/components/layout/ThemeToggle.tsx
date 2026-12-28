import { Moon, Sun } from "lucide-react";
import { usePortfolio } from "../../context/PortfolioContext";

export function ThemeToggle() {
  const { theme, toggleTheme } = usePortfolio();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to Silk Ivory light theme" : "Switch to Oxblood Velvet dark theme"}
      title={isDark ? "04 Light — Silk Ivory & Venetian Ruby" : "01 Dark — Oxblood Velvet & Champagne Gold"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/70 text-[var(--text-primary)] transition-all duration-200 hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)] cursor-pointer"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
