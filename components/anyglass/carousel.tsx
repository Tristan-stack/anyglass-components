"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Glass, GlassImage, useGlassMode, type GlassTint } from "@anyglass/react";
import { IconButton } from "@/components/anyglass/icon-button";
import { cn } from "@/lib/utils";

/** Also accepts any `<img>` prop, such as `srcSet` or `crossOrigin`. */
export type CarouselItem = Omit<ComponentProps<typeof GlassImage>, "title" | "src" | "alt" | "ref"> & {
  src: string;
  alt: string;
  /** Shown under the image. */
  title?: ReactNode;
  /** One line under the title. */
  caption?: ReactNode;
};

type CarouselProps = {
  items: CarouselItem[];
  /** Accessible name of the carousel: `"Photos of the house"`. */
  label: string;
  /** Index of the current image, in controlled mode. */
  value?: number;
  /** Index of the first image. Defaults to 0. */
  defaultValue?: number;
  /** Called when the carousel starts moving to another image. */
  onValueChange?: (index: number) => void;
  /** CSS aspect ratio of the images. Defaults to `"3 / 2"`. */
  ratio?: string | number;
  /** Share of the width left to the neighbors on each side, from 0 to 0.3. Defaults to 0.12. */
  peek?: number;
  /** Defaults to `true`. */
  loop?: boolean;
  /** `true` for 5 s per image, or a delay in ms. Off by default and with reduced motion. */
  autoPlay?: boolean | number;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 0. */
  frost?: number;
  /** Lens strength. Defaults to 1. */
  lens?: number;
  className?: string;
};

/** Screen reader strings. */
const WORDS = {
  carousel: "carousel",
  slide: "slide",
  place: (index: number, count: number) => `${index + 1} of ${count}`,
  previous: "Previous image",
  next: "Next image",
  pause: "Pause the slideshow",
  play: "Play the slideshow",
};

/** px */
const GAP = 8;
/** px, how far the glass extends past the image on each side */
const OVER = 10;
const RADIUS = 14;
/** Lens rim as a share of the width, clamped to `THIN` and `THICK` (px). */
const BAND = 0.088;
const THIN = 28;
const THICK = 44;
const FLAT = 0.4;
/** Time constant of the spring, in ms. */
const PACE = 75;
/** Throw distance, in ms of the release speed, and its limit in images. */
const THROW = 190;
const FAR = 3;
/** images per ms */
const FLICK = 0.0005;
/** px before a press becomes a drag */
const SLOP = 4;
/** Images mounted on each side of the current one. */
const NEAR = 2;
/** ms */
const STAY = 5000;
const STEP = 16;
const LONG = 18;
const MOST = 12;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const mod = (value: number, count: number) => ((value % count) + count) % count;

const CALM = "(prefers-reduced-motion: reduce)";
const calm = () => matchMedia(CALM).matches;
const onCalm = (listen: () => void) => {
  const query = matchMedia(CALM);
  query.addEventListener("change", listen);
  return () => query.removeEventListener("change", listen);
};

function flow(at: number, count: number, loop: boolean) {
  const place = loop ? mod(at, count) : clamp(at, 0, count - 1);
  const from = Math.floor(place) % count;
  const part = place - Math.floor(place);
  const way = ((from + 1) % count) - from;
  const front = (from + way * (1 - (1 - part) ** 2.4)) * STEP;
  const tail = (from + way * part ** 2.4) * STEP;
  return { left: Math.min(front, tail), width: Math.abs(front - tail) + LONG };
}

/**
 * An image carousel under a glass lens, with drag, trackpad, keyboard and optional autoplay. Only the images
 * around the current one are mounted.
 *
 * @example
 * <Carousel label="Photos of the house" items={[{ src: "/porch.jpg", alt: "The porch at dusk", title: "The porch", caption: "Faces west." }]} />
 */
export function Carousel({
  items,
  label,
  value: controlled,
  defaultValue = 0,
  onValueChange,
  ratio = "3 / 2",
  peek = 0.12,
  loop: loops = true,
  autoPlay = false,
  tint,
  frost = 0,
  lens = 1,
  className,
}: CarouselProps) {
  const mode = useGlassMode();
  const count = items.length;
  const loop = loops && count > 1;
  const gap = peek > 0 ? GAP : OVER;
  const [internal, setInternal] = useState({ index: defaultValue });
  const value = clamp(Math.round(controlled ?? internal.index), 0, Math.max(count - 1, 0));

  /* Positions are unbounded: with 6 images, position 7 is the second one. `--at` moves the images without a render. */
  const [goal, setGoal] = useState(value);
  const [middle, setMiddle] = useState(value);
  const [held, setHeld] = useState(false);
  const [rim, setRim] = useState(THICK);
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const strip = useRef({ at: value, to: value, speed: 0, frame: 0, time: 0, wheel: 0 });
  const hand = useRef<{ id: number; x: number; y: number; at: number; from: number; size: number; moving: boolean; path: Array<[time: number, x: number]> } | null>(null);
  const [start] = useState(() => ({ at: value, dot: flow(value, Math.max(count, 1), loop) }));

  const show = (at: number) => {
    strip.current.at = at;
    root.current?.style.setProperty("--at", String(at));
    if (dot.current) {
      const { left, width } = flow(at, count, loop);
      dot.current.style.transform = `translateX(${left}px)`;
      dot.current.style.width = `${width}px`;
    }
    setMiddle(Math.round(at));
  };
  const halt = () => {
    cancelAnimationFrame(strip.current.frame);
    strip.current.frame = 0;
  };
  /** Critically damped spring: keeps the release speed and never overshoots. */
  function draw(clock: number) {
    const now = strip.current;
    const time = clamp(clock - now.time, 0, 64);
    now.time = clock;
    const off = now.at - now.to;
    const push = now.speed + off / PACE;
    const keep = Math.exp(-time / PACE);
    const next = (off + push * time) * keep;
    now.speed = (now.speed - (push * time) / PACE) * keep;
    const rests = Math.abs(next) < 0.0004;
    now.frame = rests ? 0 : requestAnimationFrame(draw);
    show(rests ? now.to : now.to + next);
  }
  const travel = (to: number, speed?: number) => {
    const now = strip.current;
    halt();
    now.to = to;
    setGoal(to);
    if (calm()) return show(to);
    const most = Math.abs(to - now.at) / PACE;
    now.speed = speed === undefined ? Math.sign(to - now.at) * most : clamp(speed, to < now.at ? -most : 0, to > now.at ? most : 0);
    now.time = performance.now();
    now.frame = requestAnimationFrame(draw);
  };

  useEffect(() => {
    const now = strip.current;
    if (!count || hand.current || now.wheel) return;
    if (!loop && now.to !== clamp(now.to, 0, count - 1)) {
      now.at = value;
      return travel(value);
    }
    if (mod(now.to, count) === value) {
      if (now.at !== now.to && !now.frame) travel(now.to);
      return;
    }
    const ahead = mod(value - now.to, count);
    travel(loop ? now.to + (ahead > count / 2 ? ahead - count : ahead) : value);
  });
  useEffect(() => {
    const now = strip.current;
    return () => {
      cancelAnimationFrame(now.frame);
      clearTimeout(now.wheel);
      now.frame = 0;
      now.wheel = 0;
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setRim(clamp(Math.round(el.offsetWidth * BAND), THIN, THICK)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const still = useSyncExternalStore(onCalm, calm, () => false);
  const auto = autoPlay !== false && count > 1 && !still;
  const [playing, setPlaying] = useState(true);
  const [said, setSaid] = useState("");
  const inside = (to: number) => (loop ? to : clamp(to, 0, count - 1));
  const go = (to: number, { speed, alone = false }: { speed?: number; alone?: boolean } = {}) => {
    if (count < 2) return;
    const place = inside(to);
    const index = mod(place, count);
    travel(place, speed);
    setInternal({ index });
    if (index !== value) onValueChange?.(index);
    if (alone) return;
    if (auto) setPlaying(false);
    const { title } = items[index];
    setSaid(`${WORDS.place(index, count)}${typeof title === "string" ? `, ${title}` : ""}`);
  };
  const land = (from: number, speed: number) => {
    const { at } = strip.current;
    let to = Math.round(at + clamp(speed * THROW, -FAR, FAR));
    if (to === from && Math.abs(speed) > FLICK && speed * (at - from) > 0) to += Math.sign(speed);
    go(to, { speed });
  };
  const resist = (at: number) => {
    const end = inside(at);
    return end + (at - end) * 0.25;
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    const el = track.current;
    if (count < 2 || event.button !== 0 || hand.current || !el) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    halt();
    const { width } = el.getBoundingClientRect();
    const { at, to } = strip.current;
    hand.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at, from: to, size: width * (1 + gap / (el.offsetWidth || 1)) || 1, moving: false, path: [] };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const now = hand.current;
    if (now?.id !== event.pointerId) return;
    if (!now.moving) {
      const [x, y] = [Math.abs(event.clientX - now.x), Math.abs(event.clientY - now.y)];
      if (x < SLOP || (event.pointerType === "touch" && y > x)) return;
      now.moving = true;
      now.x += Math.sign(event.clientX - now.x) * SLOP;
      setHeld(true);
    }
    now.path = [...now.path.filter(([time]) => event.timeStamp - time < 80), [event.timeStamp, event.clientX]];
    show(resist(now.at + (now.x - event.clientX) / now.size));
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const now = hand.current;
    if (now?.id !== event.pointerId) return;
    hand.current = null;
    setHeld(false);
    if (now.moving) {
      const [first] = now.path.filter(([time]) => event.timeStamp - time < 80);
      return land(now.from, first && event.timeStamp > first[0] ? (first[1] - event.clientX) / (event.timeStamp - first[0]) / now.size : 0);
    }
    const box = track.current?.parentElement?.getBoundingClientRect();
    const side = box ? Math.trunc((event.clientX - box.left - box.width / 2) / (now.size / 2)) : 0;
    if (side && Math.hypot(event.clientX - now.x, event.clientY - now.y) < 10) go(now.from + Math.sign(side));
    else travel(now.from);
  };
  const cancel = (event: PointerEvent<HTMLDivElement>) => {
    const now = hand.current;
    if (now?.id !== event.pointerId) return;
    hand.current = null;
    setHeld(false);
    travel(now.from);
  };

  // React attaches wheel listeners as passive, and `preventDefault` is needed to block the back gesture.
  useEffect(() => {
    const el = stage.current;
    if (!el || count < 2) return;
    const roll = (event: WheelEvent) => {
      const now = strip.current;
      const by = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
      if (event.ctrlKey || hand.current || (Math.abs(by) <= Math.abs(event.deltaY) && !event.shiftKey)) return;
      const to = inside(now.at + (by * (event.deltaMode ? 16 : 1)) / ((track.current?.offsetWidth ?? 0) + gap));
      if (to === now.at) return;
      event.preventDefault();
      halt();
      clearTimeout(now.wheel);
      show(to);
      now.wheel = window.setTimeout(() => {
        now.wheel = 0;
        const way = now.at - now.to;
        go(Math.abs(way) > 0.12 && Math.abs(way) < 0.5 ? now.to + Math.sign(way) : Math.round(now.at));
      }, 110);
    };
    el.addEventListener("wheel", roll, { passive: false });
    return () => el.removeEventListener("wheel", roll);
  });

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const { at, to } = strip.current;
    const next = { ArrowRight: to + 1, ArrowLeft: to - 1, Home: to - mod(to, count), End: to - mod(to, count) + count - 1 }[event.key];
    if (next === undefined || count < 2 || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (event.repeat && Math.abs(to - at) > 0.6) return;
    go(next);
  };

  const stay = typeof autoPlay === "number" ? autoPlay : STAY;
  const [watched, setWatched] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!auto || !el) return;
    let near = false;
    const tell = () => setSeen(near && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        tell();
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    document.addEventListener("visibilitychange", tell);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", tell);
    };
  }, [auto]);
  const runs = auto && playing && seen && !watched && !held && (loop || goal < count - 1);
  useEffect(() => {
    if (!runs) return;
    const wait = setTimeout(() => go(goal + 1, { alone: true }), stay);
    return () => clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a render must not restart the delay
  }, [runs, goal, stay]);

  if (!count) return null;

  const places = [...new Set([...Array.from({ length: 2 * NEAR + 1 }, (_, i) => middle - NEAR + i), goal - 1, goal, goal + 1])]
    .filter((place) => (count > 1 || place === 0) && (loop || (place >= 0 && place < count)))
    .sort((a, b) => a - b);
  const side = clamp(peek, 0, 0.3) * 100;
  const current = mod(middle, count);
  const ends = { first: !loop && goal <= 0, last: !loop && goal >= count - 1 };
  const words = items.some((item) => item.title || item.caption);
  const button = "[@media(pointer:coarse)]:relative [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-0.5 aria-disabled:cursor-default aria-disabled:opacity-35";
  const corners = { borderRadius: rim };

  return (
    <section
      ref={root}
      aria-roledescription={WORDS.carousel}
      aria-label={label}
      onKeyDown={onKeyDown}
      onPointerEnter={(event) => event.pointerType === "mouse" && setWatched(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setWatched(false)}
      onFocus={(event: FocusEvent<HTMLElement>) => event.target.matches(":focus-visible") && setWatched(true)}
      onBlur={(event: FocusEvent<HTMLElement>) => !event.currentTarget.contains(event.relatedTarget) && setWatched(false)}
      className={cn("@container w-full", className)}
      style={{ "--at": start.at } as CSSProperties}
    >
      <div
        ref={stage}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        className={cn("relative touch-pan-y touch-pinch-zoom select-none", count > 1 && (held ? "cursor-grabbing" : "cursor-grab"))}
        style={{ paddingBlock: OVER }}
      >
        {/* `clip` because a `hidden` box can still scroll and would capture the touch. */}
        <div className="overflow-clip" style={{ borderRadius: RADIUS }}>
          <div ref={track} className="relative mx-auto" style={{ width: `min(${100 - 2 * side}%, 100% - ${2 * OVER}px)`, aspectRatio: ratio, transform: `translateX(calc(var(--at) * -1 * (100% + ${gap}px)))` }}>
            {places.map((place) => {
              const { title, caption, className: own, style, ...image } = items[mod(place, count)];
              void title;
              void caption;
              return (
                <div
                  key={place}
                  role="group"
                  aria-roledescription={WORDS.slide}
                  aria-label={WORDS.place(mod(place, count), count)}
                  aria-hidden={place !== goal || undefined}
                  className="absolute inset-0"
                  style={{ transform: `translateX(calc(${place} * (100% + ${gap}px)))` }}
                >
                  <GlassImage
                    draggable={false}
                    {...image}
                    className={cn("size-full object-cover", own)}
                    style={{ borderRadius: RADIUS, opacity: `calc(1 - 0.38 * min(1, max(var(--at) - ${place}, ${place} - var(--at))))`, ...style }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-y-0" style={{ insetInline: `max(0px, ${side}% - ${OVER}px)` }}>
          {/* Without WebGL, glass is a plain blur and would hide the image. */}
          {mode === "gl" ? (
            <Glass aria-hidden="true" liquid lens={lens * FLAT} bezel={rim} tint={tint} frost={frost} className="size-full" style={corners} />
          ) : (
            <div aria-hidden="true" className="size-full border border-white/25 light:border-ink/15" style={corners} />
          )}
        </div>
      </div>

      {words || count > 1 ? (
        <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 @[34rem]:grid-cols-[1fr_auto_1fr]">
          {words ? (
            <div className="col-span-2 grid min-w-0 @[34rem]:col-span-1">
              {items.map(({ title, caption }, index) => {
                const ahead = mod(index - middle, count);
                const place = loop ? middle + (ahead > count / 2 ? ahead - count : ahead) : index;
                return (
                  <div
                    key={index}
                    className={cn("[grid-area:1/1]", index !== current && "invisible")}
                    style={{ opacity: `calc(1 - 2.4 * max(var(--at) - ${place}, ${place} - var(--at)))`, transform: index === current ? `translateX(calc((${place} - var(--at)) * 24px))` : undefined }}
                  >
                    {title ? <p className="type-title text-white light:text-ink">{title}</p> : null}
                    {caption ? <p className="mt-0.5 text-[13px] leading-[18px] text-white/88 light:text-ink/90">{caption}</p> : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <span className="hidden @[34rem]:block" />
          )}
          {count > 1 ? (
            <>
              <Dots count={count} current={current} dot={dot} start={start.dot} onPick={(index) => go(strip.current.to + index - mod(strip.current.to, count))} />
              <div className="flex justify-end gap-2">
                {auto ? (
                  <IconButton
                    label={playing ? WORDS.pause : WORDS.play}
                    className={button}
                    onClick={() => {
                      setPlaying(!playing);
                      setWatched(false);
                    }}
                  >
                    {playing ? <Pause size={15} strokeWidth={1.5} /> : <Play size={15} strokeWidth={1.5} />}
                  </IconButton>
                ) : null}
                {/* `aria-disabled` keeps the focus on the button at either end. */}
                <IconButton label={WORDS.previous} aria-disabled={ends.first || undefined} className={button} onClick={() => ends.first || go(strip.current.to - 1)}>
                  <ChevronLeft size={18} strokeWidth={1.5} />
                </IconButton>
                <IconButton label={WORDS.next} aria-disabled={ends.last || undefined} className={button} onClick={() => ends.last || go(strip.current.to + 1)}>
                  <ChevronRight size={18} strokeWidth={1.5} />
                </IconButton>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </section>
  );
}

function Dots({ count, current, dot, start, onPick }: { count: number; current: number; dot: React.Ref<HTMLSpanElement>; start: { left: number; width: number }; onPick: (index: number) => void }) {
  if (count > MOST) {
    return (
      <p aria-hidden="true" className="num-thin text-[13px] text-white/88 light:text-ink/90">
        {current + 1} / {count}
      </p>
    );
  }
  return (
    <div
      aria-hidden="true"
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        onPick(clamp(Math.floor(((event.clientX - box.left) / (box.width || 1)) * count), 0, count - 1));
      }}
      className="relative flex h-10 cursor-pointer items-center justify-self-start"
      style={{ width: (count - 1) * STEP + LONG, paddingInline: (LONG - STEP) / 2 }}
    >
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="grid place-items-center" style={{ width: STEP }}>
          <span className="size-1 rounded-full bg-white/45 light:bg-ink/35" />
        </span>
      ))}
      <span ref={dot} className="absolute left-0 h-1 rounded-full bg-white light:bg-ink" style={{ transform: `translateX(${start.left}px)`, width: start.width }} />
    </div>
  );
}
