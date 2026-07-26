import { useEffect, useState } from "react";
import { runSync, usePersistence } from "@/services/runtime";

/**
 * useTheme — owns the `light`/`dark` preference end-to-end.
 *
 *  - hydrates from persisted `Prefs.theme` on first render
 *  - applies the theme to the document (adds/removes `.dark` on <html>, which
 *    the `@custom-variant dark` rule in index.css turns into dark: variants)
 *  - re-applies whenever it changes
 *  - persists the new value on toggle
 *
 * Returns the current theme and a setter. Mount this once near the app root
 * (after <PersistenceProvider>); components that need to read or toggle the
 * theme can call it again — state is per-hook, but the DOM + persisted value
 * stay consistent because localStorage is the shared source of truth.
 */
export type Theme = "light" | "dark";

function applyTheme(theme: Theme) {
  const el = document.documentElement;
  el.classList.toggle("dark", theme === "dark");
  el.setAttribute("data-theme", theme);
}

export function useTheme() {
  const persistence = usePersistence();
  const [theme, setThemeState] = useState<Theme>(() => {
    const t = runSync(persistence.loadPrefs).theme;
    applyTheme(t);
    return t;
  });

  // Keep the DOM in sync whenever theme changes (incl. the initial mount, which
  // the lazy initializer already handled — this covers subsequent toggles).
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = (next: Theme) => {
    setThemeState(next);
    runSync(persistence.savePrefs({ theme: next }));
  };

  return { theme, setTheme } as const;
}