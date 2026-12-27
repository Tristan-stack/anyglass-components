"use client";

import type { ComponentProps } from "react";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** Radix dialog root, with `open`, `onOpenChange` and `defaultOpen`. */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

type DialogContentProps = ComponentProps<typeof DialogPrimitive.Content> & {
  /** Displays the close button in the top right corner. Defaults to `true`. */
  showClose?: boolean;
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. Use `frost={0}` for a clear lens. */
  lens?: boolean | number;
};

/** A modal window in frosted glass over a dimmed page. Built on Radix Dialog. */
export function DialogContent({ className, children, showClose = true, frost = 16, tint, lens, ...props }: DialogContentProps) {
  const light = useGlassTheme() === "light";
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-45 bg-ink/50 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in light:bg-ink/20" />
      <DialogPrimitive.Content {...asChild} {...props}>
        <Glass
          tint={tint ?? (light ? "light" : "dark")}
          frost={frost}
          lens={lens}
          layer={20}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex w-[min(92vw,440px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-[36px] p-6 text-white outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in light:text-ink",
            className,
          )}
        >
          {children}
          {showClose ? (
            <DialogPrimitive.Close {...asChild}>
              <Glass as="button" type="button" aria-label="Close" className="absolute top-4 right-4 grid size-9 place-items-center rounded-full">
                <X size={16} strokeWidth={1.75} />
              </Glass>
            </DialogPrimitive.Close>
          ) : null}
        </Glass>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1.5 pr-10", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-wrap justify-end gap-2", className)} {...props} />;
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("type-title", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("type-label light:text-ink/65", className)} {...props} />;
}
