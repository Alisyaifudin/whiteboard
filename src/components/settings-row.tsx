import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A single settings row: leading icon + label (left-aligned), with an
 *  optional trailing control (e.g. a switch) pinned to the right edge.
 *  Decorative-only for now. */
export function SettingRow({
  icon,
  label,
  control,
}: {
  icon: ReactNode;
  label: string;
  control?: ReactNode;
}) {
  return (
    <div
      role="menuitem"
      className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] focus-visible:bg-[var(--accent)]"
    >
      <span className="shrink-0 text-[var(--muted-foreground)]">{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {control}
    </div>
  );
}

/** A tiny labeled switch. Decorative for now. */
export function SettingSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-5 w-9 shrink-0 rounded-full transition-colors",
        checked ? "bg-[var(--primary)]" : "bg-[var(--input)]",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
          checked && "translate-x-4",
        )}
      />
    </button>
  );
}