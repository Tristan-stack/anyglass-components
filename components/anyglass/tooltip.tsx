"use client";

import type { ComponentProps } from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { Glass } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** Shares the delays of the tooltips inside it. Wrap your app or a toolbar once. */
export function TooltipProvider({ delayDuration = 300, ...props }: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />;
}

export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

type TooltipContentProps = ComponentProps<typeof TooltipPrimitive.Content> & {
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
};

/** A short label in smoked glass, displayed on hover or focus. */
export function TooltipContent({ className, sideOffset = 8, frost, lens, children, ...props }: TooltipContentProps) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content {...asChild} sideOffset={sideOffset} {...props}>
        <Glass
          tint="dark"
          frost={frost}
          lens={lens}
          layer={20}
          className={cn(
            "z-50 flex h-8 origin-(--radix-tooltip-content-transform-origin) items-center rounded-full px-3.5 text-[12px] text-white data-[state=closed]:animate-pop-out data-[state=delayed-open]:animate-pop-in data-[state=instant-open]:animate-pop-in",
            // Keeps white text readable over a light page.
            "bg-ink/62 in-data-[glass-mode=gl]:bg-ink/30",
            className,
          )}
        >
          {children}
        </Glass>
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}
