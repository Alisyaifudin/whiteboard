import { useState, type ReactNode } from "react";
import { Settings, Download, Sparkles, Palette, CircleHelp, Info, Sun, Moon, ChevronRight } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { SettingRow, SettingSwitch } from "@/components/settings-row";
import { FormatBackground } from "@/components/format-background";
import { usePersistence, runSync } from "@/services/runtime";
import { useTheme } from "@/services/use-theme";
import { cn } from "@/lib/utils";
import type { BoardMeta } from "@/services/persistence";

type BoardMetaPatch = Partial<Omit<BoardMeta, "id" | "createdAt">>;

/**
 * Board settings dropdown, mirroring MS Whiteboard's settings list:
 *  - Theme              (switch)
 *  - Export
 *  - Enhance inked shapes (switch)
 *  - Format background  → nested popover (color + grid pattern)
 *  - Help
 *  - About whiteboard
 */

/** A SettingRow variant rendered as a real <button> so it can host a nested
 *  Popover trigger (Base UI needs an interactive trigger). */
function SettingRowButton({
  icon,
  label,
  trailing,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  trailing?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors",
        "hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] focus-visible:bg-[var(--accent)]",
      )}
    >
      <span className="shrink-0 text-[var(--muted-foreground)]">{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {trailing}
    </button>
  );
}

export function BoardSettings({
  boardId,
  onBoardMetaChange,
}: {
  boardId: string | null;
  onBoardMetaChange: (patch: BoardMetaPatch) => void;
}) {
  const persistence = usePersistence();
  const { theme, setTheme } = useTheme();
  const [enhanceInk, setEnhanceInkState] = useState(
    () => runSync(persistence.loadPrefs).enhanceInk,
  );
  const setEnhanceInk = (next: boolean) => {
    setEnhanceInkState(next);
    runSync(persistence.savePrefs({ enhanceInk: next }));
  };

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="icon" aria-label="Settings" />}>
        <Settings className="h-5 w-5" />
      </PopoverTrigger>
      <PopoverContent className="w-72" align="end">
        <div role="menu" className="flex flex-col gap-1">
          <SettingRow
            icon={theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            label="Theme"
            control={
              <span className="flex items-center gap-2">
                <span className="font-mono text-xs text-[var(--muted-foreground)]">{theme}</span>
                <SettingSwitch checked={theme === "dark"} onChange={(on) => setTheme(on ? "dark" : "light")} />
              </span>
            }
          />
          <SettingRow icon={<Download className="h-4 w-4" />} label="Export" />
          <SettingRow
            icon={<Sparkles className="h-4 w-4" />}
            label="Enhance inked shapes"
            control={<SettingSwitch checked={enhanceInk} onChange={setEnhanceInk} />}
          />

          {/* Format background — nested popover with color + grid pickers.
              Only enabled when there's an active board to patch. */}
          {boardId && (
            <Popover>
              <PopoverTrigger
                render={
                  <SettingRowButton
                    icon={<Palette className="h-4 w-4" />}
                    label="Format background"
                    trailing={<ChevronRight className="h-4 w-4 text-[var(--muted-foreground)]" />}
                  />
                }
              />
              <PopoverContent
                className="w-72 border bg-[var(--popover)] p-4 shadow-lg"
                side="right"
                align="start"
                sideOffset={8}
              >
                <FormatBackground boardId={boardId} onBoardMetaChange={onBoardMetaChange} />
              </PopoverContent>
            </Popover>
          )}

          <SettingRow icon={<CircleHelp className="h-4 w-4" />} label="Help" />
          <SettingRow icon={<Info className="h-4 w-4" />} label="About whiteboard" />
        </div>
      </PopoverContent>
    </Popover>
  );
}