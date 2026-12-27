"use client";

import { useState, type ReactNode } from "react";
import { AppLink, Glass, GlassContent, GlassLink, useAppPathname, useGlassMode, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type TabBarItem = {
  href: string;
  label: string;
  /** 18 px icon, for example `<House size={18} strokeWidth={1.75} />`. */
  icon: ReactNode;
};

export type TabBarAction = {
  /** Name for screen readers. */
  label: string;
  /** 20 px icon. */
  icon: ReactNode;
  href?: string;
  onClick?: () => void;
  /** Displays a dot in the accent color. */
  badge?: boolean;
};

type TabBarProps = {
  /** Four tabs at most, the capsule is 280 px wide. */
  items: TabBarItem[];
  /** Button to the right of the capsule. */
  action?: TabBarAction;
  /** Active tab. By default, the one that matches the current URL. */
  activeHref?: string;
  /** `true` by default, at the bottom of the window with a fade. `false` to place the bar yourself. */
  fixed?: boolean;
  /** Glass layer of the capsule. Defaults to 10. The lens uses the next one. */
  layer?: number;
  /** Glass tint. Defaults to `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 0. */
  frost?: number;
  /** Lens strength. Defaults to 1, 0 for flat glass. */
  lens?: number;
  className?: string;
};

type BarGlass = { tint: GlassTint; frost: number; lens: number };

const CAPSULE_WIDTH = 280;
const CAPSULE_HEIGHT = 52;
const LENS_INSET = 3;
const LENS_HEIGHT = CAPSULE_HEIGHT - LENS_INSET * 2;
/** px. Thin, so the magnified icon and label stay sharp. */
const LENS_RIM = 6;

/** A bottom tab bar with a lens that slides to the hovered tab. Place it after the page content. */
export function TabBar({ items, action, activeHref, fixed = true, layer = 10, tint = "light", frost = 0, lens = 1, className }: TabBarProps) {
  const pathname = useAppPathname();
  const mode = useGlassMode();
  const [hovered, setHovered] = useState<number | null>(null);
  const active = activeHref ?? items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.href;
  // No active tab while the URL is unknown (server render without a router).
  const known = pathname !== "" || activeHref !== undefined;
  const activeIndex = known
    ? Math.max(
        0,
        items.findIndex((item) => item.href === active),
      )
    : -1;

  const nav = (
    <nav aria-label="Main navigation" className={cn("pointer-events-auto relative flex max-w-full gap-2", !fixed && className)}>
      <div className="relative min-w-0" style={{ width: CAPSULE_WIDTH, height: CAPSULE_HEIGHT }} onMouseLeave={() => setHovered(null)}>
        <Glass lens={lens} tint={tint} frost={frost} layer={layer} aria-hidden="true" className="absolute inset-0 rounded-full" />
        {/* In WebGL, a CSS background or shadow would not stretch with the lens. */}
        <Glass
          lens
          bezel={LENS_RIM}
          liquid
          layer={layer + 1}
          aria-hidden="true"
          className={cn(
            "absolute rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            mode === "gl" ? "shadow-none" : "bg-white/14",
            !known && hovered === null && "opacity-0",
          )}
          style={{
            top: LENS_INSET,
            left: LENS_INSET,
            width: `calc((100% - ${LENS_INSET * 2}px) / ${Math.max(items.length, 1)})`,
            height: LENS_HEIGHT,
            transform: `translateX(${100 * Math.max(0, hovered ?? activeIndex)}%)`,
          }}
        />
        <ul className="relative grid h-full" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, paddingInline: LENS_INSET }}>
          {items.map((item, index) => (
            <li key={item.href}>
              <AppLink
                href={item.href}
                aria-current={index === activeIndex ? "page" : undefined}
                onMouseEnter={() => setHovered(index)}
                onFocus={() => setHovered(index)}
                onBlur={() => setHovered(null)}
                className="flex h-full items-center justify-center rounded-full"
              >
                {/* Drawn by the engine, so the lens can refract them. */}
                <GlassContent
                  layer={layer}
                  className={cn(
                    "flex flex-col items-center text-[10px] leading-2.75 font-medium whitespace-nowrap",
                    index === activeIndex ? "text-[#d9d0ff] light:text-[#3a1c9c]" : "text-white/90 light:text-ink/80",
                  )}
                >
                  {item.icon}
                  {item.label}
                </GlassContent>
              </AppLink>
            </li>
          ))}
        </ul>
      </div>
      {action ? <TabBarActionButton {...action} layer={layer} tint={tint} frost={frost} lens={lens} /> : null}
    </nav>
  );

  if (!fixed) return nav;
  return (
    <>
      {/* Fades the page under the bar. Stays below the front canvas (`z-39`). */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-38 h-40 bg-(--background,#050507) mask-[linear-gradient(transparent,rgb(0_0_0/0.86)_60%,#000)] light:bg-(--background,#f5f5f7)"
      />
      <div className={cn("pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(28px+env(safe-area-inset-bottom))]", className)}>{nav}</div>
    </>
  );
}

function TabBarActionButton({ label, icon, href, onClick, badge, layer, tint, frost, lens }: TabBarAction & BarGlass & { layer: number }) {
  const className = "flex w-16 shrink-0 items-center justify-center rounded-full text-white light:text-ink";
  const style = { height: CAPSULE_HEIGHT };
  const content = (
    <>
      {icon}
      {badge ? <span aria-hidden="true" className="absolute top-[13px] right-[16px] size-[5px] rounded-full bg-glass-accent light:bg-glass-accent-deep" /> : null}
    </>
  );
  if (href) {
    return (
      <GlassLink href={href} lens={lens} tint={tint} frost={frost} layer={layer} aria-label={label} className={className} style={style}>
        {content}
      </GlassLink>
    );
  }
  return (
    <Glass as="button" type="button" onClick={onClick} lens={lens} tint={tint} frost={frost} layer={layer} aria-label={label} className={className} style={style}>
      {content}
    </Glass>
  );
}
