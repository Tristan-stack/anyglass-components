"use client";

import type { ComponentProps, CSSProperties } from "react";
import { X } from "lucide-react";
import { Dialog as DrawerPrimitive } from "radix-ui";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** Radix Dialog root: `open`, `onOpenChange`, `defaultOpen`. */
export const Drawer = DrawerPrimitive.Root;
export const DrawerTrigger = DrawerPrimitive.Trigger;
export const DrawerClose = DrawerPrimitive.Close;

type DrawerContentProps = ComponentProps<typeof DrawerPrimitive.Content> & {
  /** Edge of the window it is attached to. Defaults to `right`. */
  side?: "left" | "right";
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Radius of the curve where the panel meets the edge, in px. Defaults to 22. */
  liquidAngle?: number;
};

/** A glass panel attached to the side of the window. Its glass is on layer 20, with `z-50`. */
export function DrawerContent({ className, children, side = "right", frost = 16, tint, lens, liquidAngle = 22, style, ...props }: DrawerContentProps) {
  const light = useGlassTheme() === "light";
  const right = side === "right";
  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Overlay className="fixed inset-0 z-45 bg-ink/50 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in light:bg-ink/20" />
      <DrawerPrimitive.Content {...asChild} {...props}>
        <Glass
          tint={tint ?? (light ? "light" : "dark")}
          frost={frost}
          lens={lens}
          layer={20}
          attach={side}
          liquidAngle={liquidAngle}
          style={{ "--drawer-from": right ? "32px" : "-32px", ...style } as CSSProperties}
          className={cn(
            "fixed top-3 bottom-3 z-50 flex w-[min(88vw,380px)] flex-col gap-5 p-6 text-white outline-none data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in light:text-ink",
            right ? "right-0 rounded-l-[36px]" : "left-0 rounded-r-[36px]",
            className,
          )}
        >
          {children}
          <DrawerPrimitive.Close {...asChild}>
            <Glass as="button" type="button" aria-label="Close" className="absolute top-5 right-5 grid size-9 place-items-center rounded-full">
              <X size={16} strokeWidth={1.75} />
            </Glass>
          </DrawerPrimitive.Close>
        </Glass>
      </DrawerPrimitive.Content>
    </DrawerPrimitive.Portal>
  );
}

export function DrawerHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1.5 pr-12", className)} {...props} />;
}

export function DrawerFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mt-auto flex flex-col gap-2", className)} {...props} />;
}

export function DrawerTitle({ className, ...props }: ComponentProps<typeof DrawerPrimitive.Title>) {
  return <DrawerPrimitive.Title className={cn("type-title", className)} {...props} />;
}

export function DrawerDescription({ className, ...props }: ComponentProps<typeof DrawerPrimitive.Description>) {
  return <DrawerPrimitive.Description className={cn("type-label light:text-ink/65", className)} {...props} />;
}
