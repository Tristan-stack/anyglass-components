"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Glass, GlassContent, useGlassMode, useGlassTheme, type GlassTint } from "@anyglass/react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/anyglass/tooltip";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

export type ToolbarItem<V extends string = string> = {
  value: V;
  /** Accessible name, also shown in the tooltip. */
  label: string;
  /** 18 px with `strokeWidth={1.75}` fits best. */
  icon: ReactNode;
};

type FloatingToolbarProps<V extends string> = {
  items: Array<ToolbarItem<V>>;
  value?: V;
  /** Defaults to the first item. */
  defaultValue?: V;
  onValueChange?: (value: V) => void;
  /** Defaults to `vertical`. */
  orientation?: "vertical" | "horizontal";
  /** Accessible name of the toolbar. Defaults to "Tools". */
  label?: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 12. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer. Defaults to 0 (in the page). For a fixed toolbar, use `layer={10}` inside a `z-40` container. */
  layer?: number;
  className?: string;
};

/** px, must match `size-10`, `gap-1` and `p-1.5` */
const TOOL = 40;
const GAP = 4;
const INSET = 6;
/** px. A wider rim would distort an 18 px icon. */
const LENS_RIM = 5;

/**
 * A vertical or horizontal glass toolbar with a lens on the active tool and a tooltip on each one.
 *
 * @example
 * <FloatingToolbar
 *   items={[
 *     { value: "home", label: "Home", icon: <House size={18} strokeWidth={1.75} /> },
 *     { value: "recents", label: "Recents", icon: <Clock size={18} strokeWidth={1.75} /> },
 *   ]}
 *   onValueChange={setTool}
 * />
 */
export function FloatingToolbar<V extends string>({
  items,
  value,
  defaultValue,
  onValueChange,
  orientation = "vertical",
  label = "Tools",
  tint,
  frost = 12,
  lens,
  layer = 0,
  className,
}: FloatingToolbarProps<V>) {
  const mode = useGlassMode();
  // Used as a `key`: `GlassContent` copies the text color, so it has to remount when the theme changes.
  const theme = useGlassTheme();
  const tools = useRef<Array<HTMLButtonElement | null>>([]);
  const [internal, setInternal] = useState<V | undefined>(defaultValue ?? items[0]?.value);
  const [hovered, setHovered] = useState<number | null>(null);
  const current = value ?? internal;
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.value === current),
  );
  const vertical = orientation === "vertical";
  const length = INSET * 2 + items.length * TOOL + Math.max(items.length - 1, 0) * GAP;
  const offset = INSET + (hovered ?? activeIndex) * (TOOL + GAP);

  const select = (next: V) => {
    setInternal(next);
    onValueChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const forward = vertical ? "ArrowDown" : "ArrowRight";
    const backward = vertical ? "ArrowUp" : "ArrowLeft";
    const from = tools.current.findIndex((tool) => tool === document.activeElement);
    if (from < 0) return;
    const to =
      event.key === forward ? (from + 1) % items.length : event.key === backward ? (from - 1 + items.length) % items.length : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault();
    tools.current[to]?.focus();
  };

  return (
    <TooltipProvider>
      <div
        role="toolbar"
        aria-label={label}
        aria-orientation={orientation}
        onKeyDown={onKeyDown}
        onMouseLeave={() => setHovered(null)}
        className={cn("relative shrink-0", className)}
        style={vertical ? { width: TOOL + INSET * 2, height: length } : { width: length, height: TOOL + INSET * 2 }}
      >
        <Glass tint={tint} frost={frost} lens={lens} layer={layer} aria-hidden="true" className="absolute inset-0 rounded-full" />
        {/* No CSS background or shadow in WebGL: they would not follow the shape of the glass. */}
        <Glass
          lens
          bezel={LENS_RIM}
          liquid
          tint="light"
          layer={layer + 1}
          aria-hidden="true"
          className={cn(
            "absolute top-0 left-0 size-10 rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            mode === "gl" ? "shadow-none" : "bg-white/16",
          )}
          style={{ transform: vertical ? `translate(${INSET}px, ${offset}px)` : `translate(${offset}px, ${INSET}px)` }}
        />
        <div className={cn("relative flex gap-1 p-1.5", vertical ? "flex-col" : "flex-row")}>
          {items.map((item, index) => {
            const active = index === activeIndex;
            return (
              <Tooltip key={item.value}>
                <TooltipTrigger {...asChild}>
                  <button
                    ref={(node) => {
                      tools.current[index] = node;
                    }}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => select(item.value)}
                    onMouseEnter={() => setHovered(index)}
                    onFocus={() => setHovered(index)}
                    onBlur={() => setHovered(null)}
                    className="grid size-10 place-items-center rounded-full outline-none focus-visible:ring-1 focus-visible:ring-white/50 light:focus-visible:ring-ink/30"
                  >
                    <GlassContent
                      key={theme}
                      layer={layer}
                      className={cn("grid place-items-center transition-colors", active ? "text-white light:text-ink" : "text-white/65 light:text-ink/60")}
                    >
                      {item.icon}
                    </GlassContent>
                  </button>
                </TooltipTrigger>
                <TooltipContent side={vertical ? "right" : "top"} sideOffset={12}>
                  {item.label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </TooltipProvider>
  );
}
