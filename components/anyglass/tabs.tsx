"use client";

import { useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** Radix Tabs root: `value`, `onValueChange`, `defaultValue`. */
export const Tabs = TabsPrimitive.Root;

type TabsListProps = ComponentProps<typeof TabsPrimitive.List> & {
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends what is behind the list. `true` or a strength. */
  lens?: boolean | number;
};

/** A glass tab list with a lens that slides to the active tab. */
export function TabsList({ className, children, tint, frost, lens: capsuleLens, ...props }: TabsListProps) {
  const list = useRef<HTMLDivElement>(null);
  const [lens, setLens] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const place = () => {
      const active = el.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      setLens(active ? { width: active.offsetWidth, transform: `translateX(${active.offsetLeft}px)` } : null);
    };
    const changes = new MutationObserver(place);
    changes.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-state"] });
    // Also fires on observe, which sets the first position.
    const size = new ResizeObserver(place);
    size.observe(el);
    return () => {
      changes.disconnect();
      size.disconnect();
    };
  }, []);

  return (
    <TabsPrimitive.List ref={list} {...asChild} {...props}>
      <Glass tint={tint} frost={frost} lens={capsuleLens} className={cn("relative inline-flex h-10 items-center rounded-full p-1", className)}>
        <Glass
          as="span"
          tint="light"
          liquid
          aria-hidden="true"
          className={cn(
            "absolute top-1 bottom-1 left-0 rounded-full transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            !lens && "opacity-0",
          )}
          style={lens ?? undefined}
        />
        {children}
      </Glass>
    </TabsPrimitive.List>
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative h-8 rounded-full px-4 text-[13px] whitespace-nowrap text-white/78 transition-colors outline-none hover:text-white focus-visible:ring-1 focus-visible:ring-white/50 data-[state=active]:text-white light:text-ink/78 light:focus-visible:ring-ink/35 light:hover:text-ink light:data-[state=active]:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("rounded-[16px] outline-none focus-visible:ring-1 focus-visible:ring-white/40 focus-visible:ring-offset-0 data-[state=active]:animate-fade-in light:focus-visible:ring-ink/25", className)} {...props} />;
}
