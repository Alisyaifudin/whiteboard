import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { type ComponentPropsWithoutRef, forwardRef } from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn-style Popover wrappers over Base UI Popover primitives.
 * Composition: <Popover><PopoverTrigger asChild/><PopoverContent>…</PopoverContent></Popover>
 */

export const Popover = PopoverPrimitive.Root;

export const PopoverTrigger = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<typeof PopoverPrimitive.Trigger>>(
  ({ className, ...props }, ref) => (
    <PopoverPrimitive.Trigger ref={ref} className={cn("outline-none", className)} {...props} />
  ),
);
PopoverTrigger.displayName = "PopoverTrigger";

export const PopoverContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof PopoverPrimitive.Popup> & {
    /** Which side of the trigger to anchor to. */
    side?: "top" | "bottom" | "left" | "right" | "inline-end" | "inline-start";
    sideOffset?: number;
    align?: "start" | "center" | "end";
  }
>(
  ({ className, sideOffset = 6, side, align, ...props }, ref) => (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner sideOffset={sideOffset} side={side} align={align}>
        <PopoverPrimitive.Popup
          ref={ref}
          className={cn(
            "z-50 w-72 rounded-md border border-[var(--border)] bg-[var(--popover)] p-4 text-[var(--popover-foreground)] shadow-md outline-none",
            "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 transition-opacity duration-150",
            className,
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  ),
);
PopoverContent.displayName = "PopoverContent";

export const PopoverTitle = PopoverPrimitive.Title;
export const PopoverDescription = PopoverPrimitive.Description;