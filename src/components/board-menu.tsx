import { Menu as MenuIcon, Check } from "lucide-react";
import { Menu, MenuTrigger, MenuContent, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { Button } from "@/components/ui/button";

/** Left-aligned board menu (dummy options for now). */
const MENU_ITEMS = ["New board", "Open…", "Export as PNG", "Export as JSON", "Print"] as const;

export function BoardMenu() {
  return (
    <Menu>
      <MenuTrigger render={<Button variant="ghost" size="icon" aria-label="Menu" />}>
        <MenuIcon className="h-5 w-5" />
      </MenuTrigger>
      <MenuContent>
        {MENU_ITEMS.map((item, i) => (
          <MenuItem key={item}>
            {i === 2 && <Check className="h-4 w-4 opacity-60" />}
            {item}
          </MenuItem>
        ))}
        <MenuSeparator />
        <MenuItem className="text-[var(--destructive)]">Delete board</MenuItem>
      </MenuContent>
    </Menu>
  );
}