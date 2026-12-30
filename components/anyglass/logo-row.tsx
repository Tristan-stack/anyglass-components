"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FocusEvent, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { AppLink, Glass, GlassContent, useGlassMode, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type LogoRowItem = {
  /** Accessible name. */
  name: string;
  /** An inline `<svg>` with a `viewBox` that uses `currentColor`. Its height is set by the row. */
  logo: ReactNode;
  /** Makes the logo a link. */
  href?: string;
  /** `rel` of the link. Use "sponsored" when the place is paid for. */
  rel?: string;
  /** `target` of the link. */
  target?: string;
  /** Scale relative to the other logos. Defaults to 1. */
  size?: number;
};

type LogoRowProps = {
  /** Three are enough. They repeat to fill the width. */
  items: LogoRowItem[];
  title?: ReactNode;
  /** Tag of the title. Defaults to `h2`. */
  as?: "h2" | "h3" | "h4" | "p";
  /** Accessible name when there is no title. Defaults to "Partners". */
  label?: string;
  /** Seconds per logo. Defaults to 4. */
  pace?: number;
  /** Scale of the logos under the glass. Defaults to 1.5. */
  zoom?: number;
  /** Defaults to `true`. */
  autoPlay?: boolean;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 0. */
  frost?: number;
  /** Lens strength. Defaults to 1. */
  lens?: number;
  className?: string;
};

/** Screen reader strings. */
const WORDS = { pause: "Pause the logos", play: "Play the logos" };

/** px */
const RIM = 24;
const FLAT = 0.4;
/** Positions rendered in each part, relative to the center. One more than visible, so logos swap off screen. */
const LEFT = { from: -6, to: 1 };
const UNDER = { from: -2, to: 2 };
const RIGHT = { from: -1, to: 6 };
/** Time constants in ms. */
const EASE = 130;
const TRAVEL = 90;

const SIZES = cn(
  "[--count:3] [--high:22px] [--pane:min(164px,48cqw)] [--tall:104px]",
  "@min-[540px]:[--count:5] @min-[540px]:[--high:24px] @min-[540px]:[--pane:220px] @min-[540px]:[--tall:112px]",
  "@min-[900px]:[--high:28px] @min-[900px]:[--pane:272px] @min-[900px]:[--tall:132px]",
  "@min-[1200px]:[--count:7] @min-[1900px]:[--count:9]",
  "[--step:calc(100cqw/var(--count))]",
);

const mod = (value: number, count: number) => ((value % count) + count) % count;

const CALM = "(prefers-reduced-motion: reduce)";
const calm = () => matchMedia(CALM).matches;
const onCalm = (listen: () => void) => {
  const query = matchMedia(CALM);
  query.addEventListener("change", listen);
  return () => query.removeEventListener("change", listen);
};

/**
 * A logo marquee that passes under a glass lens. It pauses on hover and off screen, and becomes a static grid
 * with reduced motion.
 *
 * @example
 * <LogoRow title="In good company" items={[{ name: "Tolvik", logo: <Tolvik />, href: "https://example.com" }]} />
 */
export function LogoRow({ items, title, as: Title = "h2", label = "Partners", pace = 4, zoom = 1.5, autoPlay = true, tint, frost = 0, lens = 1, className }: LogoRowProps) {
  const id = useId();
  const mode = useGlassMode();
  const count = items.length;

  /* Positions are unbounded: with 6 logos, position 7 is the second one. The transforms are set without a render. */
  const stage = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLDivElement>(null);
  const after = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const strip = useRef({ at: 0, speed: 0, base: 0, wide: 0 });
  const [middle, setMiddle] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [seen, setSeen] = useState(false);
  const [watched, setWatched] = useState(false);
  const [focused, setFocused] = useState<number | null>(null);
  const still = useSyncExternalStore(onCalm, calm, () => false);

  const show = () => {
    const { at, base, wide } = strip.current;
    const off = at - base;
    for (const { current: part } of [before, after, under]) {
      if (!part) continue;
      part.style.transform = `translateX(calc(var(--room) * ${-off}))`;
      if (part === under.current || !wide) continue;
      for (const logo of part.children as HTMLCollectionOf<HTMLElement>) {
        const fade = Math.min(Math.max((wide / 2 - 0.12 - Math.abs(Number(logo.dataset.place) - off)) * 3.3, 0), 1).toFixed(2);
        if (logo.style.getPropertyValue("--fade") !== fade) logo.style.setProperty("--fade", fade);
      }
    }
  };
  // A layout effect, so the new positions and the transform apply in the same frame.
  useLayoutEffect(() => {
    strip.current.base = middle;
    show();
  }, [middle, count]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      strip.current.wide = Number(getComputedStyle(el).getPropertyValue("--count"));
      show();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let near = false;
    const tell = () => setSeen(near && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      tell();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", tell);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", tell);
    };
  }, []);

  const awake = seen && !still && count > 0;
  useEffect(() => {
    const now = strip.current;
    if (!awake) {
      now.speed = 0;
      return;
    }
    const ahead = focused === null ? 0 : mod(focused - now.at + count / 2, count) - count / 2;
    const goal = focused !== null ? Math.round(now.at + ahead) : playing ? null : Math.round(now.at);
    const cruise = goal === null && !watched ? 1 / (Math.max(pace, 0.5) * 1000) : 0;
    let frame = 0;
    let last = performance.now();
    const draw = (clock: number) => {
      const time = Math.min(Math.max(clock - last, 0), 64);
      last = clock;
      let rests: boolean;
      if (goal === null) {
        now.speed += (cruise - now.speed) * (1 - Math.exp(-time / EASE));
        rests = cruise === 0 && now.speed < 1e-6;
        now.at += now.speed * time;
      } else {
        now.speed = 0;
        now.at += (goal - now.at) * (1 - Math.exp(-time / TRAVEL));
        rests = Math.abs(goal - now.at) < 0.0005;
        if (rests) now.at = goal;
      }
      show();
      setMiddle(Math.round(now.at));
      if (!rests) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [awake, playing, watched, focused, pace, count]);

  if (!count) return null;

  const logos = ({ from, to }: typeof LEFT, large = false) => {
    const places = to - from + 1;
    const copies = Math.ceil(places / count) * count;
    return Array.from({ length: copies }, (_, copy) => {
      const step = mod(copy - middle - from, copies);
      const { logo, href, rel, target, size = 1 } = items[copy % count];
      const shared = {
        hidden: step >= places,
        "data-place": from + step,
        className: "group absolute inset-y-0 grid w-(--room) place-items-center",
        style: { "--size": size, left: `calc(var(--room) * ${from + step - 0.5})` } as CSSProperties,
      };
      const drawn = (
        <GlassContent
          layer={-1}
          className={cn(
            "block text-white light:text-ink [&_svg]:block [&_svg]:h-[calc(var(--high)*var(--size)*var(--by))] [&_svg]:w-auto",
            large ? "[--by:var(--zoom)] [&_svg]:max-w-[calc(var(--room)*0.86)]" : "opacity-[calc(var(--dim)*var(--fade,1))] [--by:1] [--dim:0.42] [&_svg]:max-w-[calc(var(--room)*0.84)] group-hover:[--dim:0.8] light:[--dim:0.5]",
          )}
        >
          {logo}
        </GlassContent>
      );
      // Pointer only. Keyboard and screen readers use the list below.
      return href ? (
        <AppLink key={copy} href={href} rel={rel} target={target} tabIndex={-1} {...shared}>
          {drawn}
        </AppLink>
      ) : (
        <span key={copy} {...shared}>
          {drawn}
        </span>
      );
    });
  };

  const corners = "rounded-[calc(var(--tall)*0.32)]";
  const onFocus = (event: FocusEvent<HTMLElement>, index: number) => event.target.matches(":focus-visible") && setFocused(index);

  return (
    <section aria-label={title ? undefined : label} aria-labelledby={title ? `${id}title` : undefined} className={cn("@container w-full text-white light:text-ink", className)}>
      {title ? (
        <Title id={`${id}title`} className="type-title mx-auto mb-8 max-w-[30ch] px-6 text-center text-balance">
          {title}
        </Title>
      ) : null}
      <div className={SIZES}>
        <div
          ref={stage}
          onPointerEnter={(event) => event.pointerType === "mouse" && setWatched(true)}
          onPointerLeave={() => setWatched(false)}
          className="relative h-(--tall) motion-reduce:h-auto"
          style={{ "--zoom": zoom } as CSSProperties}
        >
          <div aria-hidden="true" className="motion-reduce:hidden">
            <div className="absolute inset-y-0 right-[calc(50%+var(--pane)/2)] left-0 overflow-clip [--room:var(--step)]">
              <div ref={before} className="absolute inset-y-0 left-[calc(100%+var(--pane)/2)] will-change-transform">
                {logos(LEFT)}
              </div>
            </div>
            <div className="absolute inset-y-0 right-0 left-[calc(50%+var(--pane)/2)] overflow-clip [--room:var(--step)]">
              <div ref={after} className="absolute inset-y-0 left-[calc(var(--pane)/-2)] will-change-transform">
                {logos(RIGHT)}
              </div>
            </div>
            <div className={cn("absolute inset-y-0 left-1/2 w-(--pane) -translate-x-1/2 overflow-clip [--room:min(var(--step)*var(--zoom),var(--pane)*0.88)]", corners)}>
              <div ref={under} className="absolute inset-y-0 left-1/2 will-change-transform">
                {logos(UNDER, true)}
              </div>
            </div>
            <div className={cn("pointer-events-none absolute inset-y-0 left-1/2 w-(--pane) -translate-x-1/2 outline-offset-4 outline-white/80 light:outline-ink/70", corners, focused !== null && "outline-2")}>
              {/* Without WebGL, glass is a plain blur and would hide the logo. */}
              {mode === "gl" ? <Glass lens={lens * FLAT} bezel={RIM} tint={tint} frost={frost} className={cn("size-full", corners)} /> : <div className={cn("size-full border border-white/25 light:border-ink/15", corners)} />}
            </div>
          </div>
          {/* Accessible list. Each link covers the lens, where its logo moves on focus. */}
          <ul
            role="list"
            aria-labelledby={title ? `${id}title` : undefined}
            aria-label={title ? undefined : label}
            onBlur={() => setFocused(null)}
            className={cn(
              "pointer-events-none absolute inset-y-0 left-1/2 w-(--pane) -translate-x-1/2",
              "motion-reduce:pointer-events-auto motion-reduce:static motion-reduce:flex motion-reduce:w-auto motion-reduce:translate-x-0 motion-reduce:flex-wrap motion-reduce:items-center motion-reduce:justify-center motion-reduce:gap-x-10 motion-reduce:gap-y-6 motion-reduce:@min-[540px]:gap-x-14 motion-reduce:px-6",
            )}
          >
            {items.map(({ name, logo, href, rel, target, size = 1 }, index) => {
              const content = (
                <>
                  <span className="sr-only">{name}</span>
                  <span
                    aria-hidden="true"
                    className="hidden text-white/74 motion-reduce:block light:text-ink/70 [&_svg]:block [&_svg]:h-[calc(var(--high)*var(--size))] [&_svg]:w-auto [&_svg]:max-w-full"
                    style={{ "--size": size } as CSSProperties}
                  >
                    {logo}
                  </span>
                </>
              );
              const box = "absolute inset-0 motion-safe:outline-none motion-reduce:static motion-reduce:grid motion-reduce:h-11 motion-reduce:place-items-center";
              return (
                <li key={index}>
                  {href ? (
                    <AppLink href={href} rel={rel} target={target} onFocus={(event) => onFocus(event, index)} className={cn(box, "motion-reduce:rounded-lg motion-reduce:outline-offset-4 motion-reduce:outline-white/80 motion-reduce:focus-visible:outline-2 light:motion-reduce:outline-ink/70")}>
                      {content}
                    </AppLink>
                  ) : (
                    <span className={box}>{content}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="mt-2 flex justify-center motion-reduce:hidden">
          <button
            type="button"
            aria-label={playing ? WORDS.pause : WORDS.play}
            onClick={() => setPlaying(!playing)}
            className="grid size-10 place-items-center rounded-full text-white/70 outline-white/80 transition-colors hover:text-white focus-visible:outline-2 light:text-ink/75 light:outline-ink/70 light:hover:text-ink [@media(pointer:coarse)]:size-11"
          >
            {playing ? <Pause size={14} strokeWidth={1.5} aria-hidden="true" /> : <Play size={14} strokeWidth={1.5} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </section>
  );
}
