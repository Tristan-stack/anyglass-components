"use client";

import type { ComponentProps } from "react";
import { Check } from "lucide-react";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** Radix menu root, with `open` and `onOpenChange`. */
export const DropdownMenu = MenuPrimitive.Root;
export const DropdownMenuTrigger = MenuPrimitive.Trigger;
export const DropdownMenuGroup = MenuPrimitive.Group;

type DropdownMenuContentProps = ComponentProps<typeof MenuPrimitive.Content> & {
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. Use `frost={0}` for a clear lens. */
  lens?: boolean | number;
};

/** A menu in frosted glass, placed next to its trigger. Built on Radix Dropdown Menu. */
export function DropdownMenuContent({ className, children, sideOffset = 8, frost = 16, tint, lens, ...props }: DropdownMenuContentProps) {
  const light = useGlassTheme() === "light";
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content {...asChild} sideOffset={sideOffset} {...props}>
        <Glass
          tint={tint ?? (light ? "light" : "dark")}
          frost={frost}
          lens={lens}
          layer={20}
          className={cn(
            "z-50 flex min-w-[208px] origin-(--radix-dropdown-menu-content-transform-origin) flex-col rounded-[22px] p-1.5 text-white outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in light:text-ink",
            className,
          )}
        >
          {children}
        </Glass>
      </MenuPrimitive.Content>
    </MenuPrimitive.Portal>
  );
}

const ITEM =
  "relative flex h-9 cursor-default items-center gap-2.5 rounded-[15px] px-3 text-[13px] outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-white/12 light:data-[highlighted]:bg-ink/7 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:opacity-70";

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof MenuPrimitive.Item>) {
  return <MenuPrimitive.Item className={cn(ITEM, className)} {...props} />;
}

export function DropdownMenuCheckboxItem({ className, children, ...props }: ComponentProps<typeof MenuPrimitive.CheckboxItem>) {
  return (
    <MenuPrimitive.CheckboxItem className={cn(ITEM, "pl-9", className)} {...props}>
      <span className="absolute left-3 flex size-4 items-center justify-center">
        <MenuPrimitive.ItemIndicator>
          <Check strokeWidth={2} />
        </MenuPrimitive.ItemIndicator>
      </span>
      {children}
    </MenuPrimitive.CheckboxItem>
  );
}

export function DropdownMenuLabel({ className, ...props }: ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn("type-meta px-3 pt-2 pb-1 light:text-ink/60", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }: ComponentProps<typeof MenuPrimitive.Separator>) {
  return <MenuPrimitive.Separator className={cn("mx-2 my-1 h-px bg-white/12 light:bg-ink/10", className)} {...props} />;
}

/** Keyboard shortcut at the end of an item, for example `⌘K`. */
export function DropdownMenuShortcut({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("ml-auto font-mono text-[11px] text-white/50 light:text-ink/60", className)} {...props} />;
}
