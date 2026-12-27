"use client";

import { memo, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Glass, GlassContent, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type ActivityDay = {
  /** `YYYY-MM-DD`. */
  date: string;
  value: number;
};

type ActivitySkyProps = {
  /** In any order. Missing days count as 0, duplicate dates are added up. */
  days: ActivityDay[];
  /** Shown above the total and read by screen readers. */
  label: string;
  /** Text after each value (`"km"`), or a function that formats it. */
  unit?: string | ((value: number) => string);
  /** Last day shown, `YYYY-MM-DD`. Defaults to the latest one in `days`. */
  end?: string;
  /** Weeks shown, including the one of `end`. Defaults to 53. */
  weeks?: number;
  /** Value of the brightest stars. Defaults to the best day shown; lower it if one day dwarfs the rest. */
  max?: number;
  /** First day of the week: 0 for Sunday (default), 1 for Monday. */
  weekStart?: 0 | 1;
  /** Selected day, `YYYY-MM-DD` (controlled). */
  value?: string;
  /** Initial day when uncontrolled. Defaults to the best one. */
  defaultValue?: string;
  /** Called when a day is clicked, tapped or reached with the keyboard. */
  onValueChange?: (date: string, value: number) => void;
  /** Links the longest run of active days with a line and shows its length. Defaults to `true`. */
  streak?: boolean;
  /** Label above the streak length. Defaults to `"Longest streak"`. */
  streakLabel?: string;
  /** Shown when there is no data. Defaults to `"No activity yet"`. */
  empty?: string;
  /** Locale of the dates and numbers. Defaults to `en-US`. */
  locale?: string;
  /** Strength of the lens. Defaults to 2. */
  lens?: number;
  /** Tint of the lens. Defaults to `clear`. */
  tint?: GlassTint;
  /** Glass layer. Defaults to the layer of the parent glass. The lens uses the next one. */
  layer?: number;
  className?: string;
};

/** px */
const ROW = 15;
const NARROW = 11;
const WIDE = 22;
const STRIP = 7 * ROW;
const MONTHS = 30;
const TALL = STRIP + MONTHS;
const HEAD = 54;
const BLEED = 8;
const LENS = 54;
const PAST = 18;
const RIM = 6;
/** The engine magnifies by 18% at strength 1. */
const ZOOM = 0.18;
/** ms */
const FOLLOW = 26;
const SETTLE = 65;
const RAYS = 14;
const NEEDLE = 8.5;

const SIZES = [1.1, 2, 3.1, 4.4, 5.6, 5.6];
const BRIGHT = { dark: [0.3, 0.55, 0.8, 0.95, 1, 1], light: [0.42, 0.56, 0.76, 0.9, 1, 1] };
const WITH_RAYS = 5;

const LOOSE = 0.15;
const scatter = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
};

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const round = (value: number) => Math.round(value * 100) / 100;

/* Dates are whole UTC days since 1970-01-01, a Thursday, so time zones and DST cannot shift them. */
const DAY = 86_400_000;
function dayOf(date: string | undefined): number | null {
  const parts = /^(\d{4})-(\d\d)-(\d\d)/.exec(date ?? "");
  return parts ? Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) / DAY : null;
}
const dateOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const weekdayOf = (day: number, weekStart: number) => (((day + 4 - weekStart) % 7) + 7) % 7;

type Run = { from: number; length: number };

function longestRun(values: number[]): Run {
  let best = { from: 0, length: 0 };
  let from = 0;
  values.forEach((value, i) => {
    if (value <= 0) from = i + 1;
    else if (i + 1 - from >= best.length) best = { from, length: i + 1 - from };
  });
  return best;
}

type Grid = { first: number; columns: number; pitch: number };

function placeOf(i: number, { first, columns, pitch }: Grid): { x: number; y: number } {
  const week = Math.floor(i / 7);
  const loose = Math.min(pitch, ROW) * LOOSE;
  return {
    x: round(((week % columns) + 0.5) * pitch + loose * scatter(first + i)),
    y: round(Math.floor(week / columns) * TALL + ((i % 7) + 0.5) * ROW + loose * scatter(first + i + 0.5)),
  };
}

type Scale = { most: number; rare: number };

function levelOf(value: number, { most, rare }: Scale): number {
  if (value <= 0 || most <= 0) return 0;
  const level = clamp(Math.ceil((value / most) * 4), 1, 4);
  return level === 4 && value > rare ? WITH_RAYS : level;
}

const LONG: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric", year: "numeric" };
const writeDay = (day: number, locale: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }).format(day * DAY);

const QUIET = "text-white/74 light:text-ink/80";

type Flight = { x: number; y: number; toX: number; toY: number; pace: number; width: number; frame: number; time: number };

function fly(el: HTMLElement, flight: Flight, toX: number, toY: number, pace: number) {
  const inset = LENS / 2 - PAST;
  Object.assign(flight, { toX: clamp(toX, inset, flight.width - inset), toY, pace });
  const place = (keep: number) => {
    flight.x = toFixed(flight.toX + (flight.x - flight.toX) * keep, flight.toX);
    flight.y = toFixed(flight.toY + (flight.y - flight.toY) * keep, flight.toY);
    el.style.setProperty("--x", `${flight.x}px`);
    el.style.setProperty("--y", `${flight.y}px`);
    el.style.setProperty("--part", `${flight.x / flight.width}`);
  };
  if (pace === 0) return place(0);
  if (flight.frame) return;
  flight.time = 0;
  const step = (clock: number) => {
    place(flight.time ? Math.exp((flight.time - clock) / Math.max(flight.pace, 1)) : 1);
    flight.time = clock;
    flight.frame = flight.x === flight.toX && flight.y === flight.toY ? 0 : requestAnimationFrame(step);
  };
  flight.frame = requestAnimationFrame(step);
}
const toFixed = (value: number, end: number) => (Math.abs(value - end) < 0.1 ? end : value);

/**
 * A year of activity as a star map: one star per day, one column per week, larger and brighter on busy days.
 * A glass lens follows the pointer and the arrow keys, and shows the date and value of the day.
 *
 * @example
 * <ActivitySky
 *   label="Distance this year"
 *   unit="km"
 *   days={[{ date: "2026-03-13", value: 6.2 }, { date: "2026-03-14", value: 12 }]}
 * />
 */
export function ActivitySky({
  days,
  label,
  unit,
  end,
  weeks = 53,
  max,
  weekStart = 0,
  value,
  defaultValue,
  onValueChange,
  streak = true,
  streakLabel = "Longest streak",
  empty = "No activity yet",
  locale = "en-US",
  lens = 2,
  tint,
  layer,
  className,
}: ActivitySkyProps) {
  const sums = new Map<number, number>();
  for (const { date, value: count } of days) {
    const day = dayOf(date);
    if (day !== null) sums.set(day, (sums.get(day) ?? 0) + count);
  }
  const last = dayOf(end) ?? (sums.size > 0 ? Math.max(...sums.keys()) : null);
  const span = Math.max(1, Math.round(weeks));
  const first = last === null ? 0 : last - weekdayOf(last, weekStart) - (span - 1) * 7;
  const values = last === null ? [] : Array.from({ length: last - first + 1 }, (_, i) => sums.get(first + i) ?? 0);
  const total = values.reduce((sum, count) => sum + count, 0);
  const longest = longestRun(values);
  const run = streak && longest.length > 1 ? longest : null;

  const write = (count: number) => {
    if (typeof unit === "function") return unit(count);
    const figure = count.toLocaleString(locale, { maximumFractionDigits: count < 100 ? 1 : 0 });
    return unit ? `${figure} ${unit}` : figure;
  };

  return (
    <div role="group" aria-label={label} className={cn("relative w-full text-white select-none light:text-ink", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 whitespace-nowrap">
        <div>
          <p className={cn("text-[13px] leading-[18px]", QUIET)}>{label}</p>
          <p className="num-dot text-[28px] leading-10 sm:text-[34px]">{write(total)}</p>
        </div>
        {run ? (
          <div className="text-right">
            <p className={cn("flex items-center justify-end gap-2 text-[13px] leading-[18px]", QUIET)}>
              <svg aria-hidden="true" width="22" height="10" viewBox="0 0 22 10" fill="none" stroke="currentColor" strokeLinecap="round" className="shrink-0 text-glass-accent light:text-glass-accent-deep">
                <path d="M5 6.1L8.6 3.7M13.2 3.9L16.8 6.7" />
                <path d="M2 8h.01M11 2h.01M20 8.4h.01" strokeWidth="3" />
              </svg>
              {streakLabel}
            </p>
            <p className="num-thin text-[22px] leading-10">
              {new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(run.length)}
              <span className="sr-only">{`, ${writeDay(first + run.from, locale, LONG)} – ${writeDay(first + run.from + run.length - 1, locale, LONG)}`}</span>
            </p>
          </div>
        ) : null}
      </div>
      <Field
        label={label}
        values={values}
        first={first}
        weeks={span}
        run={run}
        scale={{ most: max ?? Math.max(0, ...values), rare: [...values].sort((a, b) => b - a)[RAYS] ?? 0 }}
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        write={write}
        empty={empty}
        locale={locale}
        lens={lens}
        tint={tint}
        layer={layer}
      />
    </div>
  );
}

type FieldProps = Pick<ActivitySkyProps, "label" | "value" | "defaultValue" | "onValueChange" | "tint" | "layer"> & {
  values: number[];
  first: number;
  weeks: number;
  run: Run | null;
  scale: Scale;
  write: (value: number) => string;
  empty: string;
  locale: string;
  lens: number;
};

function Field({ label, values, first, weeks, run, scale, value, defaultValue, onValueChange, write, empty, locale, lens, tint, layer }: FieldProps) {
  const field = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [internal, setInternal] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const flight = useRef<Flight>({ x: 0, y: 0, toX: 0, toY: 0, pace: 0, width: 0, frame: 0, time: 0 });
  const settling = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finger = useRef({ x: 0, reads: false });

  const end = values.length - 1;
  const best = values.lastIndexOf(Math.max(0, ...values));
  const chosen = clamp((dayOf(value) ?? internal ?? dayOf(defaultValue) ?? first + best) - first, 0, Math.max(end, 0));
  const shown = Math.min(hovered ?? chosen, Math.max(end, 0));

  const perStrip = (strips: number) => Math.ceil(weeks / strips);
  const folds = [1, 2, 3, 4, 5, 6].filter((strips) => strips === 1 || perStrip(strips) < perStrip(strips - 1));
  const strips = folds.find((count) => width >= perStrip(count) * NARROW) ?? folds[folds.length - 1];
  const columns = perStrip(strips);
  const pitch = width / columns;
  const grid = { first, columns, pitch };
  const { x, y } = placeOf(shown, grid);
  // Reserves the height before the width is measured, to avoid a layout shift:
  // each term adds a strip once the weeks no longer fit.
  const more = folds.slice(1).map((count) => ` + clamp(0px, (${perStrip(count - 1) * NARROW}px - 100%) * 9999, ${TALL}px)`);

  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = reader.current;
    const now = flight.current;
    if (!el || settling.current) return;
    const jump = now.width !== width || calm();
    now.width = width;
    fly(el, now, x, y, jump ? 0 : SETTLE);
  }, [x, y, width]);

  useLayoutEffect(() => {
    const now = flight.current;
    return () => {
      cancelAnimationFrame(now.frame);
      now.frame = 0;
      if (settling.current) clearTimeout(settling.current);
      settling.current = null;
    };
  }, []);

  const under = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = clamp(((event.clientX - box.left) / (box.width || 1)) * width, pitch / 2, width - pitch / 2);
    const at = event.clientY - box.top - HEAD;
    const strip = clamp(Math.floor((at + MONTHS / 2) / TALL), 0, strips - 1);
    const py = clamp(at - strip * TALL, ROW / 2, STRIP - ROW / 2);
    const week = strip * columns + Math.floor(px / pitch);
    return { day: clamp(week * 7 + Math.floor(py / ROW), 0, end), px, py: strip * TALL + py };
  };
  const stop = () => {
    if (settling.current) clearTimeout(settling.current);
    settling.current = null;
  };
  const flyTo = (px: number, py: number, pace: number) => reader.current && fly(reader.current, flight.current, px, py, calm() ? 0 : pace);
  const choose = (day: number) => {
    setInternal(first + day);
    if (day !== chosen) onValueChange?.(dateOf(first + day), values[day]);
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    // Keeps a draggable parent (sheet, card) from taking the gesture.
    event.stopPropagation();
    finger.current = { x: event.clientX, reads: event.pointerType !== "touch" };
    if (event.pointerType !== "touch" && event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" && !finger.current.reads) {
      if (Math.abs(event.clientX - finger.current.x) < 5) return;
      finger.current.reads = true;
    }
    const { day, px, py } = under(event);
    const to = placeOf(day, grid);
    setHovered(day);
    stop();
    if (calm()) return;
    flyTo(px, py, FOLLOW);
    settling.current = setTimeout(() => {
      settling.current = null;
      flyTo(to.x, to.y, SETTLE);
    }, 90);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const { day } = under(event);
    choose(day);
    setHovered(day);
    setPressed(true);
    glass.current?.focus({ preventScroll: true });
  };
  const leave = () => {
    stop();
    setHovered(null);
    const to = placeOf(chosen, grid);
    flyTo(to.x, to.y, SETTLE);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const byWeeks = (count: number) => chosen + clamp(count, -Math.floor(chosen / 7), Math.floor((end - chosen) / 7)) * 7;
    const to = {
      ArrowUp: chosen - 1,
      ArrowDown: chosen + 1,
      ArrowLeft: byWeeks(-1),
      ArrowRight: byWeeks(1),
      PageUp: byWeeks(-4),
      PageDown: byWeeks(4),
      Home: 0,
      End: end,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    stop();
    setPressed(false);
    setHovered(null);
    choose(clamp(to, 0, end));
  };

  const zoom = round(1 + ZOOM * lens);
  const count = values[shown] ?? 0;

  return (
    <div className="mt-3" style={{ maxWidth: weeks * WIDE }}>
      <div
        ref={field}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={leave}
        onPointerCancel={leave}
        // Keeps the focus on the lens during a press.
        onMouseDown={(event) => event.preventDefault()}
        className={cn("relative box-content h-0 touch-pan-y", end < 0 && "pointer-events-none")}
        style={{ paddingBottom: `calc(${HEAD + TALL}px${more.join("")})` }}
      >
        {end < 0 ? (
          <p className={cn("absolute inset-0 grid place-items-center text-[13px]", QUIET)}>{empty}</p>
        ) : width > 0 ? (
          <>
            {/* First in the DOM: without WebGL, the lens must sit under the stars or it blurs them. */}
            <div ref={reader} className="absolute inset-0">
              <Glass
                ref={glass}
                role="slider"
                tabIndex={0}
                aria-label={label}
                aria-valuemin={1}
                aria-valuemax={values.length}
                aria-valuenow={chosen + 1}
                aria-valuetext={`${writeDay(first + chosen, locale, LONG)}: ${write(values[chosen])}`}
                onKeyDown={onKeyDown}
                onBlur={() => setPressed(false)}
                liquid
                lens={lens}
                bezel={RIM}
                tint={tint}
                layer={(layer ?? 0) + 1}
                className={cn(
                  "absolute left-0 rounded-full outline-none",
                  !pressed && "focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.45)] light:focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.3)]",
                )}
                style={{ width: LENS, height: LENS, top: HEAD, transform: "translate(calc(var(--x) - 50%), calc(var(--y) - 50%))" }}
              />
              {/* One star per level, only one visible, so the engine copies nothing while the lens moves. */}
              {SIZES.map((size, level) => (
                <GlassContent
                  key={level}
                  aria-hidden="true"
                  layer={(layer ?? 0) + 1}
                  className={cn("pointer-events-none absolute left-0 text-glass-accent light:text-glass-accent-deep", level !== levelOf(count, scale) && "invisible")}
                  style={{ top: HEAD, transform: `translate(calc(var(--x) + (${x}px - var(--x)) * ${zoom} - 50%), calc(var(--y) + (${y}px - var(--y)) * ${zoom} - 50%))` }}
                >
                  <svg width="30" height="30" viewBox="-15 -15 30 30" className="block">
                    <Star size={size * zoom + 1.5} rays={level === WITH_RAYS ? Math.min(NEEDLE * zoom, 15) : 0} />
                  </svg>
                </GlassContent>
              ))}
              <p
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 flex items-baseline gap-2 whitespace-nowrap"
                style={{ transform: "translateX(calc(var(--x) - var(--part) * 100%))" }}
              >
                <span className="num-thin text-[17px] leading-5">{write(count)}</span>
                <span className={cn("text-[12px] leading-5", QUIET)}>{writeDay(first + shown, locale, { weekday: "short", month: "short", day: "numeric" })}</span>
              </p>
            </div>
            <Stars values={values} run={run} most={scale.most} rare={scale.rare} first={first} columns={columns} strips={strips} width={width} locale={locale} layer={layer} />
          </>
        ) : null}
      </div>
    </div>
  );
}

function constellation(values: number[], run: Run, grid: Grid): string {
  const stop = run.from + run.length - 1;
  const days = new Set([run.from]);
  for (let week = Math.floor(run.from / 7); week * 7 <= stop; week++) {
    let best = Math.max(week * 7, run.from);
    for (let i = best; i <= Math.min(week * 7 + 6, stop); i++) if (values[i] > values[best]) best = i;
    days.add(best);
  }
  const places = [...days.add(stop)].map((i) => placeOf(i, grid));
  return places
    .slice(1)
    .map((b, i) => {
      const a = places[i];
      if (b.x < a.x - ROW) return "";
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const [u, v] = [((b.x - a.x) / length) * 5, ((b.y - a.y) / length) * 5];
      return `M${round(a.x + u)} ${round(a.y + v)}L${round(b.x - u)} ${round(b.y - v)}`;
    })
    .join("");
}

function Star({ size, rays }: { size: number; rays: number }) {
  const id = useId();
  return (
    <>
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={rays}>
        <stop offset="0.2" stopColor="currentColor" />
        <stop offset="0.45" stopColor="currentColor" stopOpacity="0.6" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </radialGradient>
      {rays > 0 ? <path d={`M${-rays} 0L0 -.45L${rays} 0L0 .45ZM0 ${-rays}L.45 0L0 ${rays}L-.45 0Z`} fill={`url(#${id})`} /> : null}
      <circle r={round(size / 2)} fill="currentColor" />
    </>
  );
}

type StarsProps = Scale & {
  values: number[];
  run: Run | null;
  first: number;
  columns: number;
  strips: number;
  width: number;
  locale: string;
  layer?: number;
};

/** Memoized because the engine copies it: moving the lens must not redraw the stars. */
const Stars = memo(function Stars({ values, run, most, rare, first, columns, strips, width, locale, layer }: StarsProps) {
  const id = useId();
  const theme = useGlassTheme();
  const pitch = width / columns;
  const stars = values.map((count, i) => ({ ...placeOf(i, { first, columns, pitch }), level: levelOf(count, { most, rare }) }));
  const dots = (level: number) =>
    stars
      .filter((star) => star.level === level)
      .map(({ x, y }) => `M${x} ${y}h.01`)
      .join("");

  const lastDate = (week: number) => Number(dateOf(first + week * 7 + 6).slice(8));
  const months = Array.from({ length: Math.ceil(values.length / 7) }, (_, week) => {
    const column = week % columns;
    const starts = lastDate(week) <= 7;
    const fits = starts ? column < columns - 1 : column === 0 && lastDate(week + 1) > 7 && lastDate(week + 2) > 7;
    return fits ? { week, column, name: writeDay(first + week * 7 + (starts ? 6 : 0), locale, { month: "short" }) } : null;
  }).filter((month) => month !== null);

  const box = { width: width + 2 * BLEED, height: strips * TALL + 2 * BLEED };
  const view = { ...box, viewBox: `${-BLEED} ${-BLEED} ${box.width} ${box.height}`, fill: "none" };
  return (
    <GlassContent
      aria-hidden="true"
      layer={layer}
      className="pointer-events-none absolute animate-fade-in text-white motion-reduce:animate-none light:text-ink"
      style={{ ...box, left: -BLEED, top: HEAD - BLEED }}
    >
      {run ? (
        <svg {...view} className="absolute inset-0 text-glass-accent light:text-glass-accent-deep">
          <path d={constellation(values, run, { first, columns, pitch })} stroke="currentColor" />
        </svg>
      ) : null}
      <svg {...view} className="absolute inset-0">
        <defs>
          <radialGradient id={`${id}glow`}>
            <stop offset="0" stopColor="currentColor" stopOpacity={theme === "dark" ? 0.34 : 0.14} />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <g id={`${id}star`}>
            <Star size={SIZES[WITH_RAYS]} rays={NEEDLE} />
          </g>
        </defs>
        {stars.map(({ x, y, level }) => (level > 2 ? <circle key={`${x} ${y}`} cx={x} cy={y} r={level === 3 ? 6 : 9} fill={`url(#${id}glow)`} /> : null))}
        {SIZES.map((size, level) => (
          <path key={level} d={dots(level)} stroke="currentColor" strokeLinecap="round" strokeWidth={size} strokeOpacity={BRIGHT[theme][level]} />
        ))}
        {stars.map(({ x, y, level }) => (level === WITH_RAYS ? <use key={`${x} ${y}`} href={`#${id}star`} x={x} y={y} /> : null))}
      </svg>
      {months.map(({ week, column, name }) => (
        <span
          key={week}
          className="absolute text-[11px] leading-4 whitespace-nowrap text-white/74 light:text-ink/80"
          style={{ left: column * pitch + BLEED, top: Math.floor(week / columns) * TALL + STRIP + 6 + BLEED }}
        >
          {name}
        </span>
      ))}
    </GlassContent>
  );
});
