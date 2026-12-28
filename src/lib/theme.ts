export type Theme = "dark" | "light";

const THEME_STORAGE_KEY = "suyash-theme";

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors in private browsing contexts
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", theme === "dark" ? "#18090D" : "#FBF8F3");
  }
}

export function initializeTheme(): Theme {
  try {
    const persisted = localStorage.getItem(THEME_STORAGE_KEY) as Theme | null;
    if (persisted === "dark" || persisted === "light") {
      applyTheme(persisted);
      return persisted;
    }
  } catch {
    // Ignore storage errors
  }
  const attr = document.documentElement.dataset.theme;
  const initialTheme: Theme = attr === "light" ? "light" : "dark";
  applyTheme(initialTheme);
  return initialTheme;
}

export function toggleTheme(): Theme {
  const current: Theme =
    (document.documentElement.dataset.theme as Theme) === "light"
      ? "light"
      : "dark";
  const next: Theme = current === "dark" ? "light" : "dark";
  applyTheme(next);
  return next;
}
