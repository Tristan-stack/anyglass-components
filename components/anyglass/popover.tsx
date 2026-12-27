"use client";

import type { ComponentProps } from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** Radix Popover root: `open`, `onOpenChange`. */
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverClose = PopoverPrimitive.Close;
export const PopoverAnchor = PopoverPrimitive.Anchor;

type PopoverContentProps = ComponentProps<typeof PopoverPrimitive.Content> & {
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
};

/** A floating glass panel next to its trigger. Its glass is on layer 20, with `z-50`. */
export function PopoverContent({ className, children, sideOffset = 10, frost = 16, lens, tint, ...props }: PopoverContentProps) {
  const light = useGlassTheme() === "light";
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content {...asChild} sideOffset={sideOffset} {...props}>
        <Glass
          tint={tint ?? (light ? "light" : "dark")}
          frost={frost}
          lens={lens}
          layer={20}
          className={cn(
            "z-50 flex w-72 origin-(--radix-popover-content-transform-origin) flex-col gap-3 rounded-[28px] p-5 text-white outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in light:text-ink",
            className,
          )}
        >
          {children}
        </Glass>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}
