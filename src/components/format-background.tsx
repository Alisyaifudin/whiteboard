import { Palette, Grid3x3, Dot, Plus, Ban } from "lucide-react";
import type { ReactNode } from "react";
import { usePersistence, runSync } from "@/services/runtime";
import { type GridPattern, type BoardMeta, DEFAULT_BOARD_COLOR, DEFAULT_GRID_PATTERN } from "@/services/persistence";
import { cn } from "@/lib/utils";

type BoardMetaPatch = Partial<Omit<BoardMeta, "id" | "createdAt">>;

/**
 * Format background panel — launched from the "Format background" row in the
 * settings dropdown. Two stacked sections separated by a divider:
 *
 *   <ColorGridPicker>   4 preset board colors, single-select
 *   ────────────────
 *   <GridPatternPicker> Dots · Lines · Cross · None, single-select
 *
 * Both write through `persistence.patchBoardMeta(boardId, …)` so the change is
 * instant and persisted. No custom color picker — 4 presets only, for now.
 */

// 4 common background colors (matches MS Whiteboard presets).
const BOARD_COLORS = [
  "#ffffff", // pure white
  "#f3f5f7", // soft light neutral (default)
  "#2e2e2e", // soft dark neutral
  "#000000", // pure black
] as const;

const GRID_PATTERNS: { value: GridPattern; icon: ReactNode; label: string }[] = [
  { value: "dots", icon: <Dot className="h-4 w-4" />, label: "Dots" },
  { value: "lines", icon: <Grid3x3 className="h-4 w-4" />, label: "Lines" },
  { value: "cross", icon: <Plus className="h-4 w-4" />, label: "Cross" },
  { value: "none", icon: <Ban className="h-4 w-4" />, label: "None" },
];

export function FormatBackground({
  boardId,
  onBoardMetaChange,
}: {
  boardId: string;
  onBoardMetaChange: (patch: BoardMetaPatch) => void;
}) {
  const persistence = usePersistence();
  // Read the current board meta once per render so the active swatch/pattern
  // highlight is correct while the popover is open.
  const meta = (() => {
    try { return runSync(persistence.loadBoardMeta(boardId)); } catch { return null; }
  })();
  const currentColor = meta?.boardColor ?? DEFAULT_BOARD_COLOR;
  const currentPattern = meta?.gridPattern ?? DEFAULT_GRID_PATTERN;

  // Persist + update App state in one step via the callback (instant canvas
  // update, no polling).
  const setColor = (hex: string) => onBoardMetaChange({ boardColor: hex });
  const setPattern = (p: GridPattern) => onBoardMetaChange({ gridPattern: p });

  return (
    <div className="flex w-64 flex-col gap-5">
      {/* Color picker */}
      <section>
        <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
          <Palette className="h-3.5 w-3.5" />
          Background color
        </div>
        {/* p-0.5 + overflow-visible so the selected swatch's inset ring/box-shadow
            has room and is never clipped by the grid cell. */}
        <div className="grid grid-cols-4 gap-3 p-0.5">
          {BOARD_COLORS.map((hex) => {
            const active = currentColor.toLowerCase() === hex.toLowerCase();
            return (
              <button
                key={hex}
                type="button"
                aria-label={`Background ${hex}`}
                aria-pressed={active}
                onClick={() => setColor(hex)}
                className={cn(
                  "h-12 rounded-md border transition-all border-black/10 dark:border-white/10",
                  active
                    ? "outline outline-2 outline-offset-[-3px] outline-[var(--ring)]"
                    : "hover:scale-105",
                )}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </section>

      <hr className="border-[var(--border)]" />

      {/* Grid pattern picker */}
      <section>
        <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
          <Grid3x3 className="h-3.5 w-3.5" />
          Grid
        </div>
        <div className="grid grid-cols-4 gap-3 p-0.5">
          {GRID_PATTERNS.map(({ value, icon, label }) => {
            const active = currentPattern === value;
            return (
              <button
                key={value}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={active}
                onClick={() => setPattern(value)}
                className={cn(
                  "flex h-12 flex-col items-center justify-center gap-1 rounded-md border-2 text-[10px] transition-colors border-black/10 dark:border-white/10",
                  active
                    ? "!border-[var(--ring)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)]",
                )}
              >
                {icon}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}