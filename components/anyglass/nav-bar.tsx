"use client";

import { useState } from "react";
import { AppLink, Glass, GlassContent, useAppPathname, useGlassMode, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type NavBarItem = { href: string; label: string };

type NavBarProps = {
  /** Three to five short links. */
  items: NavBarItem[];
  /** Name for screen readers. Defaults to `Main`. Must be unique on the page. */
  label?: string;
  /** Active link. By default, the one that matches the current URL. Anchors never match. */
  activeHref?: string;
  /** Glass layer. Defaults to 10. The lens uses the next one. */
  layer?: number;
  /** Glass tint. Defaults to `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 0. */
  frost?: number;
  /** Lens strength. Defaults to 1, 0 for flat glass. */
  lens?: number;
  className?: string;
};

const HEIGHT = 48;
const ITEM_WIDTH = 108;
const LENS_INSET = 3;
/** px. Thin, so the magnified label stays sharp. */
const LENS_RIM = 6;

/**
 * A navigation bar for wide screens, with a lens that slides to the hovered link. Place it in a
 * container at `z-40` or higher.
 *
 * @example
 * <header className="fixed inset-x-0 top-4 z-40 flex justify-center">
 *   <NavBar items={[{ href: "/", label: "Home" }, { href: "/docs", label: "Docs" }]} />
 * </header>
 */
export function NavBar({ items, label = "Main", activeHref, layer = 10, tint = "light", frost = 0, lens = 1, className }: NavBarProps) {
  const pathname = useAppPathname();
  const mode = useGlassMode();
  const [hovered, setHovered] = useState<number | null>(null);
  const active =
    activeHref ?? items.find((item) => !item.href.includes("#") && (pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`))))?.href;
  const activeIndex = items.findIndex((item) => item.href === active);
  const index = hovered ?? (activeIndex >= 0 ? activeIndex : null);

  return (
    <nav
      aria-label={label}
      className={cn("relative max-w-full shrink-0", className)}
      style={{ width: ITEM_WIDTH * items.length + LENS_INSET * 2, height: HEIGHT }}
      onMouseLeave={() => setHovered(null)}
    >
      <Glass lens={lens} tint={tint} frost={frost} layer={layer} aria-hidden="true" className="absolute inset-0 rounded-full" />
      {/* In WebGL, a CSS background or shadow would not stretch with the lens. */}
      <Glass
        lens
        bezel={LENS_RIM}
        liquid
        layer={layer + 1}
        aria-hidden="true"
        className={cn(
          "absolute rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          mode === "gl" ? "shadow-none" : "bg-white/14",
          index === null && "opacity-0",
        )}
        style={{
          top: LENS_INSET,
          left: LENS_INSET,
          width: `calc((100% - ${LENS_INSET * 2}px) / ${Math.max(items.length, 1)})`,
          height: HEIGHT - LENS_INSET * 2,
          transform: `translateX(${100 * (index ?? 0)}%)`,
        }}
      />
      <ul className="relative grid h-full" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, paddingInline: LENS_INSET }}>
        {items.map((item, i) => (
          <li key={item.href}>
            <AppLink
              href={item.href}
              aria-current={i === activeIndex ? "page" : undefined}
              onMouseEnter={() => setHovered(i)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
              className="flex h-full items-center justify-center rounded-full"
            >
              {/* Drawn by the engine, so the lens can refract it. */}
              <GlassContent
                layer={layer}
                className={cn(
                  "text-[13px] font-medium whitespace-nowrap",
                  i === activeIndex ? "text-white light:text-ink" : "text-white/70 light:text-ink/72",
                )}
              >
                {item.label}
              </GlassContent>
            </AppLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
