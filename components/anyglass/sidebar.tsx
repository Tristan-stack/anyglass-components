"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AppLink, Glass, useAppPathname, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type SidebarItem = { href: string; label: string; icon?: ReactNode };
export type SidebarGroup = { label?: string; items: SidebarItem[] };

type SidebarProps = {
  groups: SidebarGroup[];
  /** Defaults to the link that matches the current URL. */
  activeHref?: string;
  /** Above the links. */
  header?: ReactNode;
  /** Below the links. */
  footer?: ReactNode;
  tint?: GlassTint;
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** For a fixed sidebar, use `layer={10}` inside a `z-40` container, or the glass lags behind on scroll. */
  layer?: number;
  className?: string;
};

/**
 * A glass navigation panel with groups of links and a lens on the active one. The panel does not scroll, so
 * keep the list short.
 */
export function Sidebar({ groups, activeHref, header, footer, tint = "clear", frost = 16, lens: panelLens, layer, className }: SidebarProps) {
  const pathname = useAppPathname();
  const list = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [lens, setLens] = useState<CSSProperties | null>(null);
  const items = groups.flatMap((group) => group.items);
  const active = activeHref ?? items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.href;
  const target = hovered ?? active ?? null;

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const place = () => {
      const link = target ? el.querySelector<HTMLElement>(`[data-href="${CSS.escape(target)}"]`) : null;
      setLens(link ? { height: link.offsetHeight, transform: `translateY(${link.offsetTop}px)` } : null);
    };
    const size = new ResizeObserver(place);
    size.observe(el);
    return () => size.disconnect();
  }, [target]);

  return (
    <Glass
      as="aside"
      tint={tint}
      frost={frost}
      lens={panelLens}
      layer={layer}
      className={cn("flex w-64 flex-col gap-5 rounded-[32px] p-3 text-white light:text-ink", className)}
    >
      {header ? <div className="px-3 pt-2">{header}</div> : null}
      <nav aria-label="Sidebar" className="relative" onMouseLeave={() => setHovered(null)}>
        <Glass
          as="span"
          tint="light"
          liquid
          layer={layer === undefined ? undefined : layer + 1}
          aria-hidden="true"
          className={cn(
            "absolute inset-x-0 top-0 rounded-[16px] transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            !lens && "opacity-0",
          )}
          style={lens ?? undefined}
        />
        <div ref={list} className="relative flex flex-col gap-4">
          {groups.map((group, g) => (
            <div key={group.label ?? g} className="flex flex-col gap-0.5">
              {group.label ? <p className="type-meta px-3 pb-1 light:text-ink/60">{group.label}</p> : null}
              {group.items.map((item) => (
                <AppLink
                  key={item.href}
                  href={item.href}
                  data-href={item.href}
                  aria-current={item.href === active ? "page" : undefined}
                  onMouseEnter={() => setHovered(item.href)}
                  onFocus={() => setHovered(item.href)}
                  onBlur={() => setHovered(null)}
                  className={cn(
                    "relative flex h-10 items-center gap-3 rounded-[16px] px-3 text-[14px] transition-colors [&_svg]:size-4 [&_svg]:shrink-0",
                    item.href === target ? "text-white light:text-ink" : "text-white/65 light:text-ink/60",
                  )}
                >
                  {item.icon}
                  {item.label}
                </AppLink>
              ))}
            </div>
          ))}
        </div>
      </nav>
      {footer ? <div className="mt-auto px-3 pb-2">{footer}</div> : null}
    </Glass>
  );
}
