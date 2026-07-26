import { createAtom } from "@xstate/store";

// --- Theme Atom ---

const THEME_STORAGE_KEY = "whiteboard-theme";

function getInitialTheme(): "light" | "dark" {
  // 1. Check localStorage first
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // localStorage not available
  }

  // 2. Fall back to prefers-color-scheme media query
  try {
    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  } catch {
    // matchMedia not available
  }

  // 3. Default to light
  return "light";
}

/**
 * Theme preference. Default: reads localStorage, then prefers-color-scheme, then "light".
 * Persisted to localStorage on change.
 */
export const themeAtom = createAtom<"light" | "dark">(getInitialTheme());

// Persist theme changes to localStorage and apply data-theme attribute
themeAtom.subscribe((theme) => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // localStorage not available
  }
  document.documentElement.setAttribute("data-theme", theme);
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
});

// Apply theme on initial load
const initialTheme = getInitialTheme();
document.documentElement.setAttribute("data-theme", initialTheme);
if (initialTheme === "dark") {
  document.documentElement.classList.add("dark");
}

// --- Text Size Atom ---

const TEXT_SIZE_STORAGE_KEY = "whiteboard-text-size";

function getInitialTextSize(): "small" | "medium" | "large" | "xlarge" {
  try {
    const stored = localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
    if (stored === "small" || stored === "medium" || stored === "large" || stored === "xlarge") {
      return stored;
    }
  } catch {
    // localStorage not available
  }
  return "medium";
}

/**
 * Global UI text size preference. Default: reads localStorage, then "medium".
 * Persisted to localStorage on change. Applied via data-text-size attribute on :root.
 */
export const textSizeAtom = createAtom<"small" | "medium" | "large" | "xlarge">(getInitialTextSize());

// Persist text size changes to localStorage and apply data-text-size attribute
textSizeAtom.subscribe((textSize) => {
  try {
    localStorage.setItem(TEXT_SIZE_STORAGE_KEY, textSize);
  } catch {
    // localStorage not available
  }
  document.documentElement.setAttribute("data-text-size", textSize);
});

// Apply text size on initial load
const initialTextSize = getInitialTextSize();
document.documentElement.setAttribute("data-text-size", initialTextSize);

// --- Sidebar Open Atom ---

/**
 * Toggles the tools sidebar in the board editor.
 * Default: true (sidebar visible).
 */
export const sidebarOpenAtom = createAtom(true);

// --- Focused Board ID Atom ---

/**
 * Tracks the currently focused board card ID in the gallery.
 * Used by the Delete keyboard shortcut (plan 006 wires this fully).
 */
export const focusedBoardIdAtom = createAtom<string | null>(null);

// --- Screen Reader Announcement Atom ---

/**
 * Message for screen reader announcements via aria-live region.
 * Set to a string to announce, set to null to clear.
 * The ScreenReaderAnnouncer component listens to this atom.
 */
export const announcementAtom = createAtom<string | null>(null);
