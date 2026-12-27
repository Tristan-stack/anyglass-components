"use client";

import { Fragment, memo, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { Moon, Sun } from "lucide-react";
import { Glass, GlassContent, GlassImage, GlassWorld, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type WorldClockCity = {
  name: string;
  /** IANA time zone, for example `"America/New_York"`. */
  timeZone: string;
};

type WorldClockProps = {
  /** Two to six cities. The bands cover the day of the first one, from midnight to midnight. */
  cities: WorldClockCity[];
  /** Controlled time, a `Date` or a timestamp in ms. `null` follows the current time. */
  value?: Date | number | null;
  /** Initial time. By default, the clock follows the current time until it is moved. */
  defaultValue?: Date | number;
  /** Called with a timestamp in ms. `live` is true on the return to the current time. */
  onValueChange?: (time: number, live: boolean) => void;
  /** Freezes the current time, for a preview or a test. */
  now?: Date | number;
  /** Daytime hours. Defaults to `[7, 19]`. The real sunrise and sunset are not computed. */
  day?: readonly [number, number];
  /** Displays 3:00 PM instead of 15:00. */
  hour12?: boolean;
  /** Locale of the dates. Defaults to `en-US`. */
  locale?: string;
  /** Step in minutes. Defaults to 15. */
  step?: number;
  /** Name for screen readers. Defaults to `"World clock"`. */
  label?: string;
  /** Tint of the drop. Defaults to `clear`. */
  tint?: GlassTint;
  /** Lens strength of the drop. Defaults to 1. */
  lens?: number;
  /** Background blur of the drop, in px. Defaults to 0. */
  frost?: number;
  className?: string;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const NIGHT = "#0a0c16";
const NOON = "#e0e4ee";
const TWILIGHT = 2.6 * HOUR;
/** Low strength and a wide rim. A stronger lens would shift the bands at both ends of the drop. */
const FLAT = 0.22;
const RIM = 20;
/** ms */
const JOIN = 300;
const EASE = "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const APPEAR = "transition-opacity duration-300 motion-reduce:transition-none starting:opacity-0";

const svg = (width: number, height: number, body: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${body}</svg>`)}`;

const DAWN = [
  [0, NIGHT, 0],
  [0.14, "#0e1120", 1],
  [0.34, "#2b2e4c", 1],
  [0.52, "#6f6b91", 1],
  [0.68, "#b0abc3", 1],
  [0.84, "#d2d3e1", 1],
  [1, NOON, 1],
] as const;

function skyOf(edge: number): string {
  const stop = (offset: number, color: string, opacity: number) => `<stop offset="${Math.round(offset * 1e4) / 1e4}" stop-color="${color}" stop-opacity="${opacity}"/>`;
  const dawn = DAWN.map(([part, color, opacity]) => stop(part * edge, color, opacity));
  const dusk = DAWN.map(([part, color, opacity]) => stop(1 - part * edge, color, opacity)).reverse();
  return svg(768, 4, `<linearGradient id="g">${[...dawn, ...dusk].join("")}</linearGradient><path fill="url(#g)" d="M0 0h768v4H0z"/>`);
}

const STARS = svg(
  1400,
  72,
  `<path fill="${NIGHT}" d="M0 0h1400v72H0z"/>${[
    [1.8, 0.6, "M22 47h0M71 12h0M118 61h0M163 18h0M214 54h0M259 8h0M301 55h0M352 66h0M398 20h0M447 49h0M506 10h0M548 59h0M597 16h0M651 51h0M702 16h0M748 65h0M803 49h0M852 7h0M899 55h0M951 25h0M1002 46h0M1049 13h0M1098 63h0M1151 21h0M1186 9h0M1239 50h0M1290 21h0M1341 60h0M1379 20h0"],
    [2.4, 0.8, "M48 26h0M142 13h0M236 49h0M330 16h0M425 63h0M523 53h0M622 9h0M727 57h0M826 61h0M925 11h0M1026 19h0M1124 51h0M1218 17h0M1313 53h0"],
    [3.2, 1, "M92 54h0M284 59h0M474 24h0M676 21h0M876 24h0M1076 58h0M1266 49h0"],
  ]
    .map(([size, opacity, dots]) => `<path d="${dots}" stroke="#fff" stroke-width="${size}" stroke-linecap="round" opacity="${opacity}"/>`)
    .join("")}`,
);

const zones = new Map<string, Intl.DateTimeFormat>();

/** Local time of a zone stored as a UTC timestamp, to read with the `getUTC*` methods. */
function wallTime(timeZone: string, time: number): number {
  let zone = zones.get(timeZone);
  if (!zone) {
    zone = new Intl.DateTimeFormat("en-US", { timeZone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    zones.set(timeZone, zone);
  }
  const part: Record<string, number> = {};
  for (const { type, value } of zone.formatToParts(time)) part[type] = Number(value);
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second);
}

const offsetAt = (timeZone: string, time: number) => wallTime(timeZone, time) - Math.floor(time / 1000) * 1000;

/** Inverse of `wallTime`. Returns the first instant when the local time occurs twice. */
function instantOf(timeZone: string, wall: number): number {
  const before = wall - offsetAt(timeZone, wall - DAY);
  const after = wall - offsetAt(timeZone, wall + DAY);
  return wallTime(timeZone, before) !== wall && wallTime(timeZone, after) === wall ? after : before;
}

const midnightOf = (wall: number) => Math.floor(wall / DAY) * DAY;

function daylight(timeZone: string, from: number, to: number, start: number, end: number): Array<[number, number]> {
  const days: Array<[number, number]> = [];
  for (let date = midnightOf(wallTime(timeZone, start)) - DAY; date <= wallTime(timeZone, end); date += DAY) {
    const rise = instantOf(timeZone, date + from * HOUR);
    const set = instantOf(timeZone, date + (to > from ? to : to + 24) * HOUR);
    const last = days.at(-1);
    if (last && rise <= last[1]) last[1] = set;
    else days.push([rise, set]);
  }
  return days.filter(([rise, set]) => set > start - TWILIGHT / 2 && rise < end + TWILIGHT / 2);
}

/** Hour in a time zone, from 0 to 24. 15.5 is 3:30 PM. */
export function hourIn(timeZone: string, time: Date | number): number {
  const wall = wallTime(timeZone, Number(time));
  return (wall - midnightOf(wall)) / HOUR;
}

function clockTime(wall: number, hour12: boolean): { digits: string; half?: string } {
  const date = new Date(wall);
  const [hour, minutes] = [date.getUTCHours(), String(date.getUTCMinutes()).padStart(2, "0")];
  if (hour12) return { digits: `${hour % 12 || 12}:${minutes}`, half: hour < 12 ? "AM" : "PM" };
  return { digits: `${String(hour).padStart(2, "0")}:${minutes}` };
}
const spoken = (wall: number, hour12: boolean) => {
  const { digits, half } = clockTime(wall, hour12);
  return half ? `${digits} ${half}` : digits;
};

function shiftOf(ms: number): string {
  const minutes = Math.abs(Math.round(ms / MINUTE));
  const rest = minutes % 60;
  return `${ms < 0 ? "−" : "+"}${Math.floor(minutes / 60)}${rest ? `:${String(rest).padStart(2, "0")}` : "h"}`;
}

const formats = new Map<string, { day: Intl.RelativeTimeFormat; date: Intl.DateTimeFormat; weekday: Intl.DateTimeFormat }>();
function formatsOf(locale: string) {
  let format = formats.get(locale);
  if (!format) {
    format = {
      day: new Intl.RelativeTimeFormat(locale, { numeric: "auto" }),
      date: new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }),
    };
    formats.set(locale, format);
  }
  return format;
}

function dayWord(days: number, locale: string): string {
  const word = formatsOf(locale).day.format(days, "day");
  return word.charAt(0).toLocaleUpperCase(locale) + word.slice(1);
}

const dateOf = (wall: number, locale: string, format: "date" | "weekday") => formatsOf(locale)[format].format(wall);

function everyMinute(tick: () => void) {
  let timer = 0;
  const wait = () => {
    timer = window.setTimeout(() => {
      tick();
      wait();
    }, MINUTE - (Date.now() % MINUTE) + 20);
  };
  wait();
  // Timers are throttled in background tabs.
  document.addEventListener("visibilitychange", tick);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", tick);
  };
}
const thisMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;
const never = () => () => {};

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/**
 * One 24-hour band per city, with a glass drop across them to pick a time. It follows the current time
 * until it is moved.
 *
 * @example
 * <WorldClock
 *   cities={[
 *     { name: "Paris", timeZone: "Europe/Paris" },
 *     { name: "New York", timeZone: "America/New_York" },
 *     { name: "Tokyo", timeZone: "Asia/Tokyo" },
 *   ]}
 * />
 */
export function WorldClock({
  cities,
  value,
  defaultValue,
  onValueChange,
  now,
  day = [7, 19],
  hour12 = false,
  locale = "en-US",
  step = 15,
  label = "World clock",
  tint,
  lens = 1,
  frost = 0,
  className,
}: WorldClockProps) {
  // `null` on the server, which does not know the visitor's time.
  const minute = useSyncExternalStore(now === undefined ? everyMinute : never, thisMinuteOr(now), () => null);
  const [internal, setInternal] = useState<number | null>(defaultValue === undefined ? null : Number(defaultValue));
  const chosen = value === undefined ? internal : value === null ? null : Number(value);
  const time = minute === null ? null : (chosen ?? minute);

  const home = cities[0].timeZone;
  const today = time === null ? 0 : midnightOf(wallTime(home, time));
  const start = time === null ? 0 : instantOf(home, today);
  // 23 or 25 hours when the clocks change.
  const end = time === null ? 0 : instantOf(home, today + DAY);
  const partOf = (at: number) => (at - start) / (end - start || 1);
  const percent = (at: number) => `${Math.round(partOf(at) * 1e5) / 1e3}%`;

  const [held, setHeld] = useState<number | null>(null);
  const [byHand, setByHand] = useState(false);
  const drop = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: number; x: number; y: number; grip: number; to: number; gap: number; since: number; tick: number; moving: boolean } | null>(null);
  const told = useRef(time);
  useEffect(() => {
    told.current = time;
  }, [time]);
  useEffect(() => () => cancelAnimationFrame(grab.current?.tick ?? 0), []);

  const pace = step * MINUTE;
  const set = (next: number, live = false) => {
    if (next === told.current && !live) return;
    told.current = next;
    setInternal(live ? null : next);
    onValueChange?.(next, live);
  };
  const snap = (at: number, round = Math.round) => clamp(start + round((at - start) / pace) * pace, start, end - pace);
  const away = time !== null && minute !== null && Math.floor(time / MINUTE) !== Math.floor(minute / MINUTE);
  const comeBack = () => {
    if (minute !== null) set(minute, true);
  };

  const reached = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return (event.clientX - box.left) / Math.max(box.width, 1);
  };
  function follow(frame: number) {
    const hand = grab.current;
    if (!hand) return;
    const left = 1 - clamp((frame - hand.since) / JOIN, 0, 1);
    hand.tick = left > 0 ? requestAnimationFrame(follow) : 0;
    setHeld(clamp(hand.to + hand.gap * left ** 4, 0, 1));
  }
  const aim = (to: number) => set(snap(start + clamp(to, 0, 1) * (end - start)));
  const hold = (event: PointerEvent<HTMLElement>) => {
    const hand = grab.current;
    if (!hand || time === null) return;
    hand.moving = true;
    setByHand(true);
    hand.to = clamp(reached(event) + hand.grip, 0, 1);
    hand.gap = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : partOf(time) - hand.to;
    hand.since = event.timeStamp;
    drop.current?.focus({ preventScroll: true });
    follow(event.timeStamp);
    if (hand.grip === 0) aim(hand.to);
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (time === null || event.button !== 0 || grab.current) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const onDrop = drop.current?.contains(event.target as Node) ?? false;
    grab.current = { id: event.pointerId, x: event.clientX, y: event.clientY, grip: onDrop ? partOf(time) - reached(event) : 0, to: 0, gap: 0, since: 0, tick: 0, moving: false };
    // A touch can start a page scroll, so wait for a horizontal move or a tap.
    if (event.pointerType !== "touch") hold(event);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    if (hand?.id !== event.pointerId) return;
    if (!hand.moving) {
      if (Math.abs(event.clientX - hand.x) > Math.abs(event.clientY - hand.y)) hold(event);
      return;
    }
    hand.to = clamp(reached(event) + hand.grip, 0, 1);
    aim(hand.to);
    if (!hand.tick) follow(event.timeStamp);
  };
  const release = () => {
    cancelAnimationFrame(grab.current?.tick ?? 0);
    grab.current = null;
    setHeld(null);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    if (hand?.id !== event.pointerId) return;
    if (!hand.moving && Math.hypot(event.clientX - hand.x, event.clientY - hand.y) < 10) aim(reached(event) + hand.grip);
    release();
  };
  const cancel = (event: PointerEvent<HTMLDivElement>) => {
    if (grab.current?.id === event.pointerId) release();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (time === null) return;
    if (event.key === "Escape") {
      if (!away) return;
      event.stopPropagation();
      setByHand(false);
      comeBack();
      return;
    }
    const next = {
      ArrowRight: () => snap(time + 1, Math.ceil),
      ArrowUp: () => snap(time + 1, Math.ceil),
      ArrowLeft: () => snap(time - 1, Math.floor),
      ArrowDown: () => snap(time - 1, Math.floor),
      PageUp: () => clamp(time + HOUR, start, end - pace),
      PageDown: () => clamp(time - HOUR, start, end - pace),
      Home: () => start,
      End: () => end - pace,
    }[event.key];
    if (!next) return;
    event.preventDefault();
    setByHand(false);
    set(next());
  };

  const here = held ?? (time === null ? 0 : partOf(time));

  return (
    <div role="group" aria-label={label} className={cn("@container relative w-full max-w-[720px] text-white select-none light:text-ink", className)}>
      <div className="relative [--side:100px] @md:[--side:196px]">
        <ul className="flex flex-col gap-2">
          {cities.map((city, index) => (
            <li key={`${city.name}-${city.timeZone}`} className="flex h-14 items-center">
              <City city={city} time={time} home={home} first={index === 0} from={day[0]} to={day[1]} hour12={hour12} locale={locale} />
              <Band timeZone={city.timeZone} index={index} start={start} end={end} from={day[0]} to={day[1]} locale={locale} />
            </li>
          ))}
        </ul>

        <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} className={cn("absolute inset-y-0 right-0 left-(--side) touch-pan-y", held === null ? "cursor-ew-resize" : "cursor-grabbing")}>
          {time === null ? null : (
            <div className={cn("pointer-events-none absolute inset-0 transition-transform", held === null ? EASE : "duration-0")} style={{ transform: `translateX(${here * 100}%)` }}>
              <Glass
                ref={drop}
                lens={lens * FLAT}
                bezel={RIM}
                tint={tint}
                frost={frost}
                liquid
                role="slider"
                tabIndex={0}
                aria-label={label}
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={Math.round((end - pace - start) / MINUTE)}
                aria-valuenow={Math.round((time - start) / MINUTE)}
                aria-valuetext={cities.map((city) => `${spoken(wallTime(city.timeZone, time), hour12)} in ${city.name}`).join(", ")}
                onKeyDown={onKeyDown}
                onBlur={() => setByHand(false)}
                className={cn(
                  "pointer-events-auto absolute -inset-y-2.5 left-0 w-9 -translate-x-1/2 rounded-full outline-none @md:w-11",
                  APPEAR,
                  !byHand && "focus-visible:ring-2 focus-visible:ring-white/70 light:focus-visible:ring-ink/40",
                )}
              />
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex h-8 items-center [--side:100px] @md:[--side:196px]">
        <div className="w-(--side) shrink-0">
          <Glass
            as="button"
            type="button"
            tint="light"
            inert={!away}
            onClick={() => {
              comeBack();
              drop.current?.focus({ preventScroll: true });
            }}
            className={cn("relative h-7 rounded-full px-3 text-[12px] transition-opacity duration-300 before:absolute before:-inset-2 motion-reduce:transition-none", !away && "opacity-0")}
          >
            Now
          </Glass>
        </div>
        <div aria-hidden="true" className="type-meta relative h-4 min-w-0 flex-1 text-white/75 light:text-ink/80">
          {time === null
            ? null
            : [6, 12, 18].map((hour) => {
                const at = today + hour * HOUR;
                return (
                  <span key={hour} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: percent(instantOf(home, at)) }}>
                    {hour12 ? `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}` : `${String(hour).padStart(2, "0")}:00`}
                  </span>
                );
              })}
          {minute !== null && minute >= start && minute < end ? (
            <span className="absolute -top-2 size-1 -translate-x-1/2 rounded-full bg-glass-accent light:bg-glass-accent-deep" style={{ left: percent(minute) }} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

const thisMinuteOr = (now: Date | number | undefined) => (now === undefined ? thisMinute : () => Number(now));

type CityProps = { city: WorldClockCity; time: number | null; home: string; first: boolean; from: number; to: number; hour12: boolean; locale: string };

function City({ city: { name, timeZone }, time, home, first, from, to, hour12, locale }: CityProps) {
  const wall = time === null ? null : wallTime(timeZone, time);
  const reference = time === null ? 0 : wallTime(home, time);
  const apart = wall === null ? 0 : (midnightOf(wall) - midnightOf(reference)) / DAY;
  const { digits, half } = wall === null ? { digits: "--:--" } : clockTime(wall, hour12);
  const hour = wall === null ? 0 : (wall - midnightOf(wall)) / HOUR;
  const awake = to > from ? hour >= from && hour < to : hour >= from || hour < to;
  const Icon = awake ? Sun : Moon;
  let detail = "\u00a0";
  if (wall !== null) detail = first ? dateOf(wall, locale, "date") : apart ? dayWord(apart, locale) : shiftOf(wall - reference);
  return (
    <div className="flex w-(--side) shrink-0 flex-col justify-center">
      <p className="truncate pr-2 text-[13px] leading-4 text-white light:text-ink">{name}</p>
      <p className="flex flex-col @md:mt-1 @md:flex-row @md:items-baseline @md:gap-2.5">
        <span className="num-dot text-[24px] leading-[26px] tracking-[-0.03em] whitespace-nowrap @md:text-[30px] @md:leading-8">
          {digits}
          {half ? <span className="ml-1 font-sans text-[11px] font-normal tracking-normal">{half}</span> : null}
        </span>
        <span className="type-meta flex items-center gap-1.5 leading-3 whitespace-nowrap text-white/75 light:text-ink/80">
          {wall === null ? null : <Icon size={11} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />}
          {detail}
        </span>
      </p>
      {wall === null ? null : <span className="sr-only">{awake ? "Daytime" : "Night"}</span>}
    </div>
  );
}

type BandProps = { timeZone: string; index: number; start: number; end: number; from: number; to: number; locale: string };

const Band = memo(function Band({ timeZone, index, start, end, from, to, locale }: BandProps) {
  const days = end > start ? daylight(timeZone, from, to, start, end) : [];
  const percent = (time: number) => `${Math.round((1e5 * time) / (end - start)) / 1e3}%`;
  const place = (at: number, until: number) => ({ left: percent(at - start), width: percent(until - at) });
  const midnight = end > start ? instantOf(timeZone, midnightOf(wallTime(timeZone, start)) + DAY) : start;
  return (
    <div aria-hidden="true" className="relative h-9 min-w-0 flex-1 overflow-hidden rounded-full">
      <GlassWorld theme="dark" background={NIGHT} images={0} className="absolute inset-0" />
      {/* Drawn at twice its size, or the stars look blurry in WebGL. */}
      <GlassImage src={STARS} alt="" width={1400} height={72} className="absolute top-0 h-[200%] w-[calc(200%+320px)] max-w-none min-w-[1400px] origin-top-left scale-50 object-cover" style={{ left: -((index * 53) % 160) }} />
      {days.map(([rise, set]) => (
        <Fragment key={rise}>
          <GlassWorld theme="light" background={NOON} images={0} className={cn("absolute inset-y-0", APPEAR)} style={place(rise, set)} />
          <GlassImage src={skyOf(TWILIGHT / (set - rise + TWILIGHT))} alt="" width={768} height={4} className={cn("absolute inset-y-0 h-full max-w-none object-fill", APPEAR)} style={place(rise - TWILIGHT / 2, set + TWILIGHT / 2)} />
        </Fragment>
      ))}
      {midnight > start && (midnight - start) / (end - start) < 0.84 ? (
        <GlassContent layer={-1} className="absolute top-1/2 -translate-y-1/2 pl-1.5 font-mono text-[11px] leading-4 text-white/70" style={{ left: percent(midnight - start) }}>
          {dateOf(wallTime(timeZone, midnight), locale, "weekday")}
        </GlassContent>
      ) : null}
    </div>
  );
});
