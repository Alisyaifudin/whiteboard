import { useState } from "react";
import { Settings, Download, Sparkles, Palette, CircleHelp, Info, Sun, Moon } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { SettingRow, SettingSwitch } from "@/components/settings-row";
import { usePersistence, runSync } from "@/services/runtime";

/**
 * Board settings dropdown, mirroring MS Whiteboard's settings list:
 *  - Export
 *  - Enhance inked shapes   (switch)
 *  - Format background
 *  - Help
 *  - About whiteboard
 * No behavior wired yet — UI skeleton only.
 */
export function BoardSettings() {
  const persistence = usePersistence();
  // Hydrate from persisted prefs; persist back on change.
  const [enhanceInk, setEnhanceInkState] = useState(
    () => runSync(persistence.loadPrefs).enhanceInk,
  );
  const setEnhanceInk = (next: boolean) => {
    setEnhanceInkState(next);
    runSync(persistence.savePrefs({ enhanceInk: next }));
  };

  // Theme: stored as "light" | "dark". The switch is on for dark mode so it
  // reads as "dark on/off". Persisted only; not applied to the DOM yet.
  const [theme, setThemeState] = useState(
    () => runSync(persistence.loadPrefs).theme,
  );
  const setTheme = (next: "light" | "dark") => {
    setThemeState(next);
    runSync(persistence.savePrefs({ theme: next }));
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
                <SettingSwitch
                  checked={theme === "dark"}
                  onChange={(on) => setTheme(on ? "dark" : "light")}
                />
              </span>
            }
          />
          <SettingRow icon={<Download className="h-4 w-4" />} label="Export" />
          <SettingRow
            icon={<Sparkles className="h-4 w-4" />}
            label="Enhance inked shapes"
            control={<SettingSwitch checked={enhanceInk} onChange={setEnhanceInk} />}
          />
          <SettingRow icon={<Palette className="h-4 w-4" />} label="Format background" />
          <SettingRow icon={<CircleHelp className="h-4 w-4" />} label="Help" />
          <SettingRow icon={<Info className="h-4 w-4" />} label="About whiteboard" />
        </div>
      </PopoverContent>
    </Popover>
  );
}