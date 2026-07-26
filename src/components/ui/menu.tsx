import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { type ComponentPropsWithoutRef, forwardRef } from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn-style Menu wrappers over Base UI Menu primitives.
 * Composition: <Menu><MenuTrigger/><MenuContent><MenuItem/></MenuContent></Menu>
 */

export const Menu = MenuPrimitive.Root;

export const MenuTrigger = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<typeof MenuPrimitive.Trigger>>(
  ({ className, ...props }, ref) => (
    <MenuPrimitive.Trigger ref={ref} className={cn("outline-none", className)} {...props} />
  ),
);
MenuTrigger.displayName = "MenuTrigger";

export const MenuContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof MenuPrimitive.Popup> & {
    sideOffset?: number;
    align?: "start" | "center" | "end";
  }
>(
  ({ className, sideOffset = 4, align = "start", ...props }, ref) => (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner sideOffset={sideOffset} align={align}>
        <MenuPrimitive.Popup
          ref={ref}
          className={cn(
            "z-50 min-w-[180px] overflow-hidden rounded-md border border-[var(--border)] bg-[var(--popover)] p-1 text-[var(--popover-foreground)] shadow-md",
            // Base UI animation hooks
            "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 transition-opacity duration-150",
            className,
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  ),
);
MenuContent.displayName = "MenuContent";

export const MenuItem = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<typeof MenuPrimitive.Item>>(
  ({ className, ...props }, ref) => (
    <MenuPrimitive.Item
      ref={ref}
      className={cn(
        "relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors",
        "focus-visible:bg-[var(--accent)] focus-visible:text-[var(--accent-foreground)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
MenuItem.displayName = "MenuItem";

export const MenuSeparator = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<typeof MenuPrimitive.Separator>>(
  ({ className, ...props }, ref) => (
    <MenuPrimitive.Separator ref={ref} className={cn("-mx-1 my-1 h-px bg-[var(--border)]", className)} {...props} />
  ),
);
MenuSeparator.displayName = "MenuSeparator";