"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { AppLink, Aura, Glass, GlassLight, Glow, useGlassMode, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type Feature = {
  title: ReactNode;
  /** One sentence under the title. */
  text?: ReactNode;
  /** Columns and rows. Defaults to `[1, 1]`. Capped to the columns that fit. */
  span?: [columns: number, rows: number];
  /** Makes the whole card a link. Controls in `children` still work. */
  href?: string;
  /** A live demo of the feature: a switch, a chart, a figure. */
  children?: ReactNode;
};

type FeatureGridProps = {
  features: Feature[];
  /** Title of the section. Omit it if the page already has a heading. */
  title?: ReactNode;
  /** Heading level. Defaults to `h2`. Card titles use the next level. */
  as?: "h1" | "h2" | "h3";
  description?: ReactNode;
  /** Shown across from the title: a button, a link. */
  action?: ReactNode;
  /** Index of the card that holds the light at rest. Defaults to 0. */
  main?: number;
  /** Columns at full width. Defaults to 3. Narrower containers use one or two. */
  columns?: 2 | 3 | 4;
  /** CSS color of the light. */
  color?: string;
  /** Tint of the cards. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur of the cards, in px. Defaults to 6. */
  frost?: number;
  /** Magnifies and bends what is behind the cards. `true` or a strength. */
  lens?: boolean | number;
  layer?: number;
  className?: string;
};

const SECTION = "Features";

/** Card area, in px², at which the light has its full size. */
const AREA = 330 * 240;
const LEAST = 0.8;
const MOST = 1.5;

/** Masks the content box, which leaves the 1px border. */
const EDGE: CSSProperties = { mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)" };

const STEPS: Record<number, string> = {
  2: "",
  3: "@min-[820px]:[--col:var(--col-full)] @min-[820px]:[--row:var(--row-full)] @min-[820px]:[--dir:var(--dir-full)] @min-[820px]:[--gap:var(--gap-full)] @min-[820px]:[--text:var(--text-full)] @min-[820px]:[--x:var(--x-full)] @min-[820px]:[--y:var(--y-full)]",
  4: "@min-[1040px]:[--col:var(--col-full)] @min-[1040px]:[--row:var(--row-full)] @min-[1040px]:[--dir:var(--dir-full)] @min-[1040px]:[--gap:var(--gap-full)] @min-[1040px]:[--text:var(--text-full)] @min-[1040px]:[--x:var(--x-full)] @min-[1040px]:[--y:var(--y-full)]",
};
const TRACKS: Record<number, string> = { 2: "", 3: "@min-[820px]:grid-cols-3", 4: "@min-[1040px]:grid-cols-4" };

type Place = { column: number; row: number; width: number; height: number };

/** Places the cards in reading order, and widens a card that would leave a hole beside it. */
function arrange(features: Feature[], columns: number): Place[] {
  const taken = new Map<string, number>();
  const isFree = (row: number, column: number, width: number, height: number) => {
    for (let r = row; r < row + height; r++) for (let c = column; c < column + width; c++) if (c >= columns || taken.has(`${r} ${c}`)) return false;
    return true;
  };
  const take = (i: number, { row, column, width, height }: Place) => {
    for (let r = row; r < row + height; r++) for (let c = column; c < column + width; c++) taken.set(`${r} ${c}`, i);
  };
  let cursor = 0;
  const places = features.map(({ span = [1, 1] }, i) => {
    const width = Math.min(Math.max(span[0], 1), columns);
    const height = Math.max(span[1], 1);
    while (!isFree(Math.floor(cursor / columns), cursor % columns, width, height)) cursor++;
    const place = { row: Math.floor(cursor / columns), column: cursor % columns, width, height };
    take(i, place);
    return place;
  });
  const rows = Math.max(0, ...places.map(({ row, height }) => row + height));
  for (let cell = 0; cell < rows * columns; cell++) {
    const row = Math.floor(cell / columns);
    const column = cell % columns;
    if (taken.has(`${row} ${column}`)) continue;
    const i = taken.get(`${row} ${column - 1}`);
    if (i === undefined || !isFree(places[i].row, column, 1, places[i].height)) continue;
    places[i].width++;
    take(i, places[i]);
  }
  return places;
}

function placeVars(name: "two" | "full", { column, row, width, height }: Place): Record<string, string | number> {
  const beside = width > 1 && height === 1;
  return {
    [`--col-${name}`]: `${column + 1} / span ${width}`,
    [`--row-${name}`]: `${row + 1} / span ${height}`,
    [`--dir-${name}`]: beside ? "row" : "column",
    [`--text-${name}`]: beside ? "1 1 0" : "none",
    [`--gap-${name}`]: beside ? "0px" : "24px",
    [`--x-${name}`]: beside ? "74%" : "50%",
    [`--y-${name}`]: beside ? "50%" : "66%",
  };
}

type Spot = { x: number; y: number; scale: number };

/**
 * A features section: glass cards of different sizes that share one light.
 * The light rests in the main card and moves to the card under the pointer, the focus or a finger.
 *
 * @example
 * <FeatureGrid
 *   title="Heat the room you are in"
 *   features={[
 *     { title: "It knows the hour", text: "Warm when you wake.", span: [2, 2], children: <Today /> },
 *     { title: "To the half degree", text: "Each room keeps its own.", children: <p className="num-dot text-[56px]">19.5°</p> },
 *     { title: "Leave, and it rests", text: "One switch for the whole house.", children: <Away /> },
 *   ]}
 * />
 */
export function FeatureGrid({
  features,
  title,
  as: Title = "h2",
  description,
  action,
  main = 0,
  columns = 3,
  color = "#ff6420",
  tint,
  frost = 6,
  lens,
  layer,
  className,
}: FeatureGridProps) {
  const page = useGlassTheme();
  const mode = useGlassMode();
  const list = useRef<HTMLUListElement>(null);

  const [pointed, setPointed] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [touched, setTouched] = useState<number | null>(null);
  const at = Math.min(Math.max(pointed ?? focused ?? touched ?? main, 0), features.length - 1);

  const [spots, setSpots] = useState<Spot[] | null>(null);
  const [travel, setTravel] = useState({ to: at, glides: false });
  if (travel.to !== at) setTravel({ to: at, glides: true });

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setTravel(({ to }) => ({ to, glides: false }));
      setSpots(
        [...el.children].map((child) => {
          const card = child as HTMLElement;
          const spot = card.querySelector<HTMLElement>("[data-lamp]");
          return {
            x: card.offsetLeft + (spot?.offsetLeft ?? 0),
            y: card.offsetTop + (spot?.offsetTop ?? 0),
            scale: Math.min(Math.max(Math.sqrt((card.offsetWidth * card.offsetHeight) / AREA), LEAST), MOST),
          };
        }),
      );
    });
    for (const card of el.children) observer.observe(card);
    return () => observer.disconnect();
  }, [features.length]);

  // Plays once after mount so the browser prepares the layers. Without it, the first move drops frames.
  const laid = spots !== null && mode !== "pending";
  useEffect(() => {
    if (!laid || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const edge of list.current?.querySelectorAll("[data-edge]") ?? []) edge.animate([{}, { scale: 0.77 }, {}], { delay: 800, duration: 500, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [laid]);

  // Touch has no leave event: reset when something else is touched.
  useEffect(() => {
    if (touched === null) return;
    const away = (event: PointerEvent) => {
      if (!list.current?.contains(event.target as Node)) setTouched(null);
    };
    document.addEventListener("pointerup", away);
    return () => document.removeEventListener("pointerup", away);
  }, [touched]);

  const two = arrange(features, 2);
  const full = arrange(features, columns);
  const Name = Title === "h1" ? "h2" : Title === "h2" ? "h3" : "h4";
  const goal = spots?.[at];
  const lamp = cn("absolute top-(--y) left-(--x) size-0 motion-reduce:transition-none", travel.glides && "transition-[translate,scale] duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)]");

  return (
    <section aria-label={title ? undefined : SECTION} className={cn("@container w-full text-white light:text-ink", className)}>
      {title || description || action ? (
        <div className="mb-8 flex flex-col gap-x-10 gap-y-6 px-1 @min-[480px]:flex-row @min-[480px]:items-end @min-[480px]:justify-between @min-[820px]:mb-12">
          <div className="flex min-w-0 flex-col gap-3">
            {title ? <Title className="text-[clamp(30px,5.4cqw,52px)] leading-[1.06] font-light tracking-[-0.035em] text-balance">{title}</Title> : null}
            {description ? <p className="max-w-[46ch] text-[15px] leading-[1.5] text-pretty text-white/88 light:text-ink/95">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}

      <ul
        ref={list}
        role="list"
        className={cn("relative grid grid-cols-[minmax(0,1fr)] gap-3 @min-[480px]:auto-rows-[minmax(204px,auto)] @min-[480px]:grid-cols-2 @min-[820px]:auto-rows-[minmax(236px,auto)] @min-[820px]:gap-4", TRACKS[columns])}
        onPointerLeave={() => setPointed(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
        }}
      >
        {features.map((feature, i) => {
          const own = spots?.[i];
          const [width = 1, height = 1] = feature.span ?? [];
          const large = width > 1 && height > 1;
          const lit = own !== undefined || i === main;
          const place = own && goal ? { translate: `${goal.x - own.x}px ${goal.y - own.y}px`, scale: goal.scale } : { scale: large ? MOST : 1 };
          return (
            <Glass
              key={i}
              as="li"
              tint={tint ?? page}
              frost={frost}
              lens={lens}
              layer={layer}
              liquid={feature.href !== undefined}
              className={cn(
                "relative flex min-w-0 flex-col rounded-[32px] p-6 [--x:50%] [--y:66%]",
                "@min-[480px]:[flex-direction:var(--dir)] @min-[480px]:gap-x-6 @min-[480px]:[--col:var(--col-two)] @min-[480px]:[--dir:var(--dir-two)] @min-[480px]:[--row:var(--row-two)] @min-[480px]:[--gap:var(--gap-two)] @min-[480px]:[--text:var(--text-two)] @min-[480px]:[--x:var(--x-two)] @min-[480px]:[--y:var(--y-two)]",
                STEPS[columns],
              )}
              style={{ gridColumn: "var(--col)", gridRow: "var(--row)", ...placeVars("two", two[i]), ...placeVars("full", full[i]) } as CSSProperties}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") setPointed(i);
              }}
              onFocus={(event) => {
                if (event.target.matches(":focus-visible")) setFocused(i);
              }}
              // On pointer up, so scrolling does not move the light.
              onPointerUp={(event) => {
                if (event.pointerType === "touch") setTouched(i);
              }}
            >
              <GlassLight>
                <span data-lamp="" className={lamp} style={place}>
                  {lit ? (
                    <>
                      <Aura color={color} spread={0.66} blur={90} className="-top-[360px] -left-[360px] size-[720px] opacity-50 light:opacity-55" />
                      <Aura color={color} spread={0.66} blur={26} className="-top-[150px] -left-[150px] size-[300px] opacity-100 light:opacity-90" />
                    </>
                  ) : null}
                </span>
              </GlassLight>
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] p-px" style={EDGE}>
                {/* On its own compositing layer, to keep the move smooth. */}
                <div data-edge="" className={cn(lamp, "will-change-[translate,scale]")} style={place}>
                  {lit ? <Glow color={color} spread={1} className="-top-[330px] -left-[330px] size-[660px] [mix-blend-mode:normal]" /> : null}
                </div>
              </div>

              <div className={cn("flex min-w-0 flex-col gap-1.5", "@min-[480px]:[flex:var(--text)]")}>
                <Name className={cn("flex items-start justify-between gap-3 text-[19px] leading-6 font-light tracking-[-0.015em]", large && "@min-[480px]:text-[24px] @min-[480px]:leading-[30px]")}>
                  {feature.href !== undefined ? (
                    <>
                      <AppLink href={feature.href} className="outline-none after:absolute after:inset-0 after:rounded-[32px] focus-visible:after:outline-2 focus-visible:after:-outline-offset-3 focus-visible:after:outline-current">
                        {feature.title}
                      </AppLink>
                      <ArrowUpRight aria-hidden="true" size={17} strokeWidth={1.5} className="mt-1 shrink-0 opacity-75" />
                    </>
                  ) : (
                    feature.title
                  )}
                </Name>
                {feature.text ? <p className="max-w-[46ch] text-[14px] leading-5 text-pretty text-white/88 light:text-ink/95">{feature.text}</p> : null}
              </div>
              {feature.children ? (
                <div
                  className={cn(
                    "relative flex min-w-0 flex-1 items-center justify-center pt-7 @min-[480px]:pt-(--gap)",
                    // Only interactive elements catch the pointer above the card link.
                    feature.href !== undefined && "pointer-events-none z-1 [&_:is(a,button,input,select,textarea,label,[role=group],[role=slider])]:pointer-events-auto",
                  )}
                >
                  {feature.children}
                </div>
              ) : null}
            </Glass>
          );
        })}
      </ul>
    </section>
  );
}
