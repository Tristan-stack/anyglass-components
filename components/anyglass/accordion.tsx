"use client";

import type { ComponentProps } from "react";
import { Plus } from "lucide-react";
import { Accordion as AccordionPrimitive } from "radix-ui";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** Accordion root. Takes the Radix props: `type="single"` (with `collapsible`) or `type="multiple"`. */
export const Accordion = AccordionPrimitive.Root;

type AccordionItemProps = ComponentProps<typeof AccordionPrimitive.Item> & {
  tint?: GlassTint;
  /** Magnifies and bends what is behind each card. `true` or a strength. */
  lens?: boolean | number;
  frost?: number;
};

/** A glass card holding one trigger and its content. */
export function AccordionItem({ className, children, tint, lens, frost, ...props }: AccordionItemProps) {
  return (
    <AccordionPrimitive.Item {...asChild} {...props}>
      <Glass tint={tint} lens={lens} frost={frost} className={cn("rounded-[28px]", className)}>
        {children}
      </Glass>
    </AccordionPrimitive.Item>
  );
}

export function AccordionTrigger({ className, children, ...props }: ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header {...asChild}>
      <h3>
        <AccordionPrimitive.Trigger
          className={cn(
            "group flex w-full cursor-pointer items-center justify-between gap-6 rounded-[28px] px-6 py-5 text-left text-[16px] font-light tracking-[-0.01em] outline-none focus-visible:ring-1 focus-visible:ring-white/50 focus-visible:ring-inset light:focus-visible:ring-ink/35",
            className,
          )}
          {...props}
        >
          {children}
          <Plus
            aria-hidden="true"
            size={18}
            strokeWidth={1.5}
            className="shrink-0 opacity-50 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=open]:rotate-45 motion-reduce:transition-none"
          />
        </AccordionPrimitive.Trigger>
      </h3>
    </AccordionPrimitive.Header>
  );
}

/** Collapsible content of an item, animated to its own height. */
export function AccordionContent({ className, children, ...props }: ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down motion-reduce:animate-none" {...props}>
      <div className={cn("px-6 pb-5 text-[15px] leading-[1.6] text-white/70 light:text-ink/70", className)}>{children}</div>
    </AccordionPrimitive.Content>
  );
}
