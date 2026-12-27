"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Glass, GlassContent, GlassMerge, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type RangeFilterValue = [low: number, high: number];

type RangeFilterProps = {
  /** One value per result, in any order. Without it, the histogram and the count are hidden. */
  data?: number[];
  /** Shown above the count and used as the accessible name. */
  label: string;
  /** Defaults to the lowest value of `data`, rounded to a `step`. Lower results are ignored. */
  min?: number;
  /** Defaults to the highest value of `data`. With a lower `max`, the last bar groups the rest. */
  max?: number;
  /** Defaults to 1. */
  step?: number;
  value?: RangeFilterValue;
  /** Defaults to the full range. */
  defaultValue?: RangeFilterValue;
  /** Called at each step of a drag. */
  onValueChange?: (value: RangeFilterValue) => void;
  /** Called on release or after a key press. Use it for server requests. */
  onValueCommit?: (value: RangeFilterValue) => void;
  /** Formats a value: `(value) => "$" + value`. */
  format?: (value: number) => string;
  /** Shown after the count: `"stays"`, or a function of the count. */
  resultLabel?: string | ((count: number) => string);
  /** Lets the user type the two values. Defaults to `true`. */
  editable?: boolean;
  disabled?: boolean;
  /** Height of the histogram in px. Defaults to 160. */
  height?: number;
  /** Glass tint. Defaults to `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 0. */
  frost?: number;
  /** Lens strength. Defaults to 1. */
  lens?: number;
  /** Glass layer of the bars. The glass over them uses the next one. */
  layer?: number;
  className?: string;
};

/** Screen reader strings. */
const WORDS = { low: "minimum", high: "maximum", type: "type a value" };

/** Handle diameter in px. */
const DROP = 40;
/** px, how far the band extends below the baseline and above the tallest bar */
const UNDER = 18;
const OVER = 24;
/** Band height without a histogram, in px. */
const THIN = 16;
/** px */
const RIM = 6;
const DROP_RIM = 7;
/** Lower lens strength for the band, whose width would shift the bars too far. */
const WIDE = 0.4;
/** Minimum distance between two bars and maximum bar width, in px. */
const PITCH = 7.5;
const THICK = 6;
/** px, until the first measure */
const WIDTH = 480;
/** Time constant of the easing, in ms. */
const PACE = 65;
/** px between the two values */
const APART = 4;
/** px before a touch becomes a drag */
const SLOP = 5;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const tidy = (value: number) => Number(value.toPrecision(12));
const plain = (value: number) => value.toLocaleString("en-US");
const results = (count: number) => (count === 1 ? "result" : "results");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Accepts "$1,200", "1 200", "12.5" and "12,5". With `whole`, "1.200" is 1200. */
function parse(text: string, whole: boolean): number | null {
  const figures = text.replace(/[^\d.,-]/g, "");
  const value = Number.parseFloat(figures.replace(whole ? /[.,](?=\d{3}(?!\d))/g : /,(?=\d{3}(?!\d))/g, "").replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

/** Groups the data into bars of a round number of steps. `exact` means one bar per step, centered on its value. */
function barsOf(data: number[], min: number, max: number, step: number, track: number) {
  const most = Math.max(1, Math.min(track / PITCH, Math.max(12, 5 * Math.sqrt(data.length))));
  let size = step;
  for (let power = 1; (max - min) / size > most && power < 1e9; power *= 10) {
    size = step * power * ([1, 2, 5, 10].find((factor) => (max - min) / (step * power * factor) <= most) ?? 10);
  }
  const exact = size === step && [...data, max].every((value) => value > max || Number.isInteger(tidy((value - min) / step)));
  const counts = Array.from({ length: Math.max(1, Math.ceil(tidy((max - min) / size)) + (exact ? 1 : 0)) }, () => 0);
  for (const value of data) if (value >= min) counts[Math.min(Math.floor(tidy((value - min) / size)), counts.length - 1)]++;
  return { counts, share: max > min ? size / (max - min) : 1, exact };
}

type End = { to: number; off: number };

/**
 * A range slider over a histogram of the results, with a live count. It has no background of its own, so
 * place it in a card.
 *
 * @example
 * <RangeFilter label="Price per night" data={prices} step={5} resultLabel="stays" format={(value) => `$${value}`} />
 */
export function RangeFilter({
  data,
  label,
  min: from,
  max: until,
  step = 1,
  value: controlled,
  defaultValue,
  onValueChange,
  onValueCommit,
  format = plain,
  resultLabel = results,
  editable = true,
  disabled = false,
  height = 160,
  tint = "light",
  frost = 0,
  lens = 1,
  layer,
  className,
}: RangeFilterProps) {
  const root = useRef<HTMLDivElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const drops = { low: useRef<HTMLDivElement>(null), high: useRef<HTMLDivElement>(null) };
  const tags = { low: useRef<HTMLSpanElement>(null), high: useRef<HTMLSpanElement>(null) };
  const [width, setWidth] = useState(0);
  const [internal, setInternal] = useState<RangeFilterValue | null>(null);
  const [held, setHeld] = useState<"low" | "high" | "band" | null>(null);
  const [byHand, setByHand] = useState(false);

  const lowest = data?.length ? data.reduce((a, b) => Math.min(a, b)) : 0;
  const highest = data?.length ? data.reduce((a, b) => Math.max(a, b)) : 100;
  const min = from ?? tidy(Math.floor(lowest / step) * step);
  const max = Math.max(until ?? tidy(Math.ceil(highest / step) * step), min);
  const snap = (value: number) => {
    const near = tidy(min + Math.round((value - min) / step) * step);
    return clamp(max - value < Math.abs(near - value) ? max : near, min, max);
  };
  const [a, b] = controlled ?? internal ?? defaultValue ?? [min, max];
  const low = clamp(Math.min(a, b), min, max);
  const high = clamp(Math.max(a, b), min, max);
  const partOf = (value: number) => (max > min ? (value - min) / (max - min) : 0);
  const parts = { low: partOf(low), high: partOf(high) };
  const one = low === high;

  // With `max` below the highest result, the upper end has no limit.
  const open = highest > max && data !== undefined;
  const write = (value: number) => (open && value === max ? `${format(value)}+` : format(value));
  const count = data?.filter((value) => value >= low && (value <= high || high === max)).length ?? 0;
  const counted = typeof resultLabel === "function" ? resultLabel(count) : resultLabel;

  const w = width || WIDTH;
  const track = Math.max(w - DROP, 1);
  const tall = data ? Math.max(height, DROP * 2) : DROP;
  const ground = data ? tall - UNDER : tall / 2;
  const { counts, share, exact } = barsOf(data ?? [], min, max, step, track);
  const top = Math.max(...counts, 1);
  const pitch = share * track;
  const thick = clamp(Math.round(pitch * 0.5), 2, THICK);
  const spill = exact ? thick / 2 + 1 : 0;
  const bars = counts
    .map((n, i) => {
      if (n === 0) return "";
      const middle = exact ? i * share : (i * share + Math.min((i + 1) * share, 1)) / 2;
      const x = Math.round(DROP / 2 + middle * track - thick / 2) + thick / 2;
      const y = ground - Math.max((n / top) * (ground - OVER), thick);
      return `M${x} ${Math.round(y * 10) / 10 + thick / 2}V${ground - thick / 2}`;
    })
    .join("");

  const glass = useRef({ low: { to: parts.low, off: 0 } as End, high: { to: parts.high, off: 0 } as End, shifts: [0, 0], frame: 0, time: 0, set: false });
  const [start] = useState(() => ({ "--low": parts.low, "--high": parts.high, "--grow": growth((parts.high - parts.low) * track) }) as CSSProperties);

  function draw(clock: number) {
    const now = glass.current;
    const el = root.current;
    const box = plot.current;
    now.frame = 0;
    if (!el || !box) return;
    const keep = now.time ? Math.exp((now.time - clock) / PACE) : 1;
    const wide = box.offsetWidth;
    for (const end of [now.low, now.high]) end.off = Math.abs(end.off * wide) < 0.1 ? 0 : end.off * keep;
    const at = { low: now.low.to + now.low.off, high: now.high.to + now.high.off };
    const [lowTag, highTag] = [tags.low.current?.offsetWidth ?? 0, tags.high.current?.offsetWidth ?? 0];
    const left = at.low * (wide - lowTag);
    const right = at.high * (wide - highTag);
    const over = now.low.to === now.high.to ? 0 : Math.max(0, left + lowTag + APART - right) / 2;
    const aside = clamp(0, over - left, wide - right - highTag - over);
    const goals = [aside - over, aside + over];
    now.shifts = now.shifts.map((shift, i) => (calm() || !now.set || Math.abs(goals[i] - shift) < 0.2 ? goals[i] : goals[i] + (shift - goals[i]) * keep));
    now.set = true;
    el.style.setProperty("--low", `${at.low}`);
    el.style.setProperty("--high", `${at.high}`);
    el.style.setProperty("--grow", `${growth((at.high - at.low) * (wide - DROP))}`);
    el.style.setProperty("--low-aside", `${now.shifts[0]}px`);
    el.style.setProperty("--high-aside", `${now.shifts[1]}px`);
    const still = now.low.off === 0 && now.high.off === 0 && now.shifts.every((shift, i) => shift === goals[i]);
    now.time = still ? 0 : clock;
    if (!still) now.frame = requestAnimationFrame(draw);
  }
  const send = (to: { low: number; high: number }, glides: boolean) => {
    const now = glass.current;
    for (const end of ["low", "high"] as const) {
      const { off, to: before } = now[end];
      now[end] = { to: to[end], off: calm() ? 0 : glides ? before + off - to[end] : off };
    }
    if (!now.frame) now.frame = requestAnimationFrame(draw);
  };

  useLayoutEffect(() => {
    const el = plot.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.offsetWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const texts = `${write(low)} ${write(high)}`;
  useLayoutEffect(() => {
    if (held === null) send(parts, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `send` only reads refs
  }, [parts.low, parts.high, held, width, texts]);
  useEffect(() => {
    const now = glass.current;
    return () => {
      cancelAnimationFrame(now.frame);
      now.frame = 0;
    };
  }, []);

  const said = data ? `${plain(count)} ${counted}` : "";
  const [heard, setHeard] = useState(said);
  useEffect(() => {
    const wait = setTimeout(() => setHeard(said), 500);
    return () => clearTimeout(wait);
  }, [said]);

  const told = useRef<RangeFilterValue>([low, high]);
  const before = useRef<RangeFilterValue>([low, high]);
  useEffect(() => {
    told.current = [low, high];
  }, [low, high]);
  const change = (next: RangeFilterValue) => {
    if (next[0] === told.current[0] && next[1] === told.current[1]) return;
    told.current = next;
    setInternal(next);
    onValueChange?.(next);
  };
  const commit = () => {
    const [first, last] = told.current;
    if (first !== before.current[0] || last !== before.current[1]) onValueCommit?.([first, last]);
  };
  const put = (end: "low" | "high", value: number) => {
    before.current = [low, high];
    told.current = [low, high];
    change(end === "low" ? [Math.min(snap(value), high), high] : [low, Math.max(snap(value), low)]);
    commit();
  };

  const hand = useRef<{ id: number; x: number; y: number; takes: "low" | "high" | "band" | "either"; grip: number; near: "low" | "high" | "either"; wide: number; moving: boolean } | null>(null);

  const reached = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return (((event.clientX - box.left) / (box.width || 1)) * w - DROP / 2) / track;
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0 || hand.current) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = reached(event);
    const [toLow, toHigh] = [Math.abs(at - parts.low), Math.abs(at - parts.high)];
    const near = one ? "either" : toLow < toHigh ? "low" : "high";
    const box = event.currentTarget.getBoundingClientRect();
    const onDrops = ((event.clientY - box.top) / (box.height || 1)) * tall > tall / 2 - DROP / 2 - 4 && ((event.clientY - box.top) / (box.height || 1)) * tall < tall / 2 + DROP / 2 + 4;
    const reach = onDrops ? DROP / 2 + 4 : Math.min(12, ((parts.high - parts.low) * track) / 4);
    const grabs = Math.min(toLow, toHigh) * track <= reach;
    const inside = at > parts.low && at < parts.high && (parts.low > 0 || parts.high < 1);
    hand.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      takes: !grabs && inside ? "band" : near,
      near,
      grip: grabs ? parts[near === "either" ? "low" : near] - at : inside ? parts.low - at : 0,
      wide: high - low,
      moving: false,
    };
    before.current = [low, high];
    told.current = [low, high];
    // Touch waits, because the gesture may be a scroll.
    if (event.pointerType !== "touch" && !grabs && !inside && near !== "either") hold(at, true);
  };
  function hold(at: number, first: boolean) {
    const now = hand.current;
    if (!now || now.takes === "either") return;
    const { takes } = now;
    const to = at + now.grip;
    if (!now.moving) {
      now.moving = true;
      setHeld(takes);
      drops[takes === "band" ? "low" : takes].current?.focus({ preventScroll: true });
      // After `focus()`, because the blur of the other handle resets it.
      setByHand(true);
    }
    const [nowLow, nowHigh] = told.current;
    if (takes === "band") {
      const span = partOf(min + now.wide);
      const place = clamp(to, 0, 1 - span);
      send({ low: place, high: place + span }, first);
      const next = Math.min(snap(min + place * (max - min)), tidy(max - now.wide));
      change([next, tidy(next + now.wide)]);
    } else if (takes === "low") {
      const place = clamp(to, 0, partOf(nowHigh));
      send({ low: place, high: partOf(nowHigh) }, first);
      change([Math.min(snap(min + place * (max - min)), nowHigh), nowHigh]);
    } else {
      const place = clamp(to, partOf(nowLow), 1);
      send({ low: partOf(nowLow), high: place }, first);
      change([nowLow, Math.max(snap(min + place * (max - min)), nowLow)]);
    }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const now = hand.current;
    if (now?.id !== event.pointerId) return;
    if (now.moving) return hold(reached(event), false);
    const [x, y] = [event.clientX - now.x, Math.abs(event.clientY - now.y)];
    if (event.pointerType === "touch" ? Math.abs(x) < SLOP || y > Math.abs(x) : x === 0) return;
    if (now.takes === "either") now.takes = x < 0 ? "low" : "high";
    hold(reached(event), true);
  };
  const release = () => {
    hand.current = null;
    setHeld(null);
    commit();
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const now = hand.current;
    if (now?.id !== event.pointerId) return;
    if (!now.moving && Math.hypot(event.clientX - now.x, event.clientY - now.y) < 10) {
      const at = reached(event);
      const near = now.near === "either" ? (at < parts.low ? "low" : "high") : now.near;
      if (now.takes === "band") now.grip = 0;
      now.takes = near;
      if (Math.abs(at - parts[near]) * track > DROP / 2 || now.grip === 0) hold(at, true);
      else drops[near].current?.focus({ preventScroll: true });
      setByHand(true);
    }
    release();
  };
  const cancel = (event: PointerEvent<HTMLDivElement>) => {
    if (hand.current?.id === event.pointerId) release();
  };

  const onKeyDown = (end: "low" | "high") => (event: KeyboardEvent<HTMLElement>) => {
    if (disabled) return;
    const page = Math.max(step * 10, tidy(Math.round((max - min) / 10 / step) * step));
    const by = event.shiftKey ? page : step;
    const now = end === "low" ? low : high;
    const to = {
      ArrowRight: now + by,
      ArrowUp: now + by,
      ArrowLeft: now - by,
      ArrowDown: now - by,
      PageUp: now + page,
      PageDown: now - page,
      Home: end === "low" ? min : low,
      End: end === "low" ? high : max,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setByHand(false);
    put(end, to);
  };

  const xOf = (end: "low" | "high") => `calc(${DROP / 2}px + var(--${end}) * (100% - ${DROP}px))`;
  const above = (layer ?? 0) + 1;
  const quiet = "text-white/74 light:text-ink/90";
  // Applied to the text only: a faded glass would show the bars twice.
  const dim = disabled && "opacity-40";
  const drawing = (line: boolean) => (
    <svg viewBox={`0 0 ${w} ${tall}`} preserveAspectRatio="none" fill="none" stroke="currentColor" strokeLinecap="round" className="block size-full">
      {line ? <path d={`M${DROP / 2} ${ground}H${w - DROP / 2}`} strokeWidth="1.5" /> : null}
      {data ? <path d={bars} strokeWidth={thick} /> : null}
    </svg>
  );

  return (
    <div ref={root} role="group" aria-label={label} aria-disabled={disabled || undefined} className={cn("relative w-full text-white select-none light:text-ink", className)} style={start}>
      <p className={cn("text-[13px] leading-[18px]", quiet)}>{label}</p>
      {data ? (
        <p aria-hidden="true" className={cn("flex items-baseline gap-2 whitespace-nowrap", dim)}>
          <span className="num-dot text-[44px] leading-[52px]">{plain(count)}</span>
          <span className={cn("truncate text-[15px]", quiet)}>{counted}</span>
        </p>
      ) : null}
      <p role="status" className="sr-only">
        {heard}
      </p>

      <div className={cn("relative h-7 pointer-coarse:h-10", data ? "mt-3" : "mt-1", dim)}>
        {(["low", "high"] as const).map((end) => (
          <span
            key={end}
            ref={tags[end]}
            className={cn("absolute top-0 h-full", end === "low" && one && "invisible has-focus:visible")}
            style={{ left: `calc(var(--${end}) * 100%)`, minWidth: DROP, transform: `translateX(calc(var(--${end}) * -100% + var(--${end}-aside, 0px)))` }}
          >
            <Value
              text={write(end === "low" ? low : high)}
              value={end === "low" ? low : high}
              name={`${label}, ${WORDS[end]}, ${WORDS.type}`}
              whole={Number.isInteger(step)}
              editable={editable && !disabled}
              onType={(value) => put(end, value)}
              onDone={() => drops[end].current?.focus({ preventScroll: true })}
            />
          </span>
        ))}
      </div>

      <div
        ref={plot}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        className={cn("relative touch-pan-y", disabled ? "cursor-default" : held === "band" ? "cursor-grabbing" : held ? "cursor-ew-resize" : "cursor-pointer")}
        style={{ height: tall }}
      >
        {/* Before the bars in the DOM, so the glass does not blur them without WebGL. */}
        <GlassMerge distance={22}>
          <Glass
            aria-hidden="true"
            lens={lens * WIDE}
            bezel={RIM}
            tint={tint}
            frost={frost}
            layer={above}
            className={cn("absolute top-1/2 -translate-y-1/2", data ? "rounded-[20px]" : "rounded-full", !disabled && held === null && "cursor-grab")}
            style={{
              left: xOf("low"),
              width: `calc((var(--high) - var(--low)) * (100% - ${DROP}px))`,
              height: data ? `calc(var(--grow) * 100%)` : THIN,
            }}
          />
          {(["low", "high"] as const).map((end) => (
            <Glass
              key={end}
              ref={drops[end]}
              role="slider"
              tabIndex={disabled ? -1 : 0}
              aria-label={`${label}, ${WORDS[end]}`}
              aria-disabled={disabled || undefined}
              aria-valuemin={end === "low" ? min : low}
              aria-valuemax={end === "low" ? high : max}
              aria-valuenow={end === "low" ? low : high}
              aria-valuetext={write(end === "low" ? low : high)}
              onKeyDown={onKeyDown(end)}
              onBlur={() => setByHand(false)}
              liquid
              lens={lens}
              bezel={DROP_RIM}
              tint={tint}
              frost={frost}
              layer={above}
              className={cn(
                "absolute top-1/2 -translate-1/2 rounded-full outline-none",
                !disabled && held === null && "cursor-ew-resize",
                !byHand && "focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.6)] light:focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.5)]",
              )}
              style={{ left: xOf(end), width: DROP, height: DROP }}
            />
          ))}
        </GlassMerge>

        <GlassContent aria-hidden="true" layer={layer} className="pointer-events-none absolute inset-0 text-white/30 light:text-ink/25">
          {drawing(true)}
        </GlassContent>
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <Cut at={`${xOf("low")} - ${spill}px`}>
            <Cut at={`${xOf("high")} - 100% + ${spill}px`}>
              <GlassContent aria-hidden="true" layer={layer} className={cn("absolute inset-0", disabled ? "text-white/55 light:text-ink/50" : "text-white light:text-ink")}>
                {drawing(!data)}
              </GlassContent>
            </Cut>
          </Cut>
        </div>
        {(["low", "high"] as const).map((end) => (
          <span key={end} aria-hidden="true">
            {data ? (
              <span
                className="pointer-events-none absolute top-0 w-px -translate-x-1/2 bg-linear-to-b from-white/50 to-white/10 light:from-ink/45 light:to-ink/10"
                style={{ left: xOf(end), height: (tall - DROP) / 2, opacity: "calc(1 - var(--grow) * 1.6)" }}
              />
            ) : null}
            <GlassContent
              layer={above}
              className={cn("pointer-events-none absolute top-1/2 -translate-1/2", disabled ? "text-white/55 light:text-ink/50" : "text-glass-accent light:text-glass-accent-deep")}
              style={{ left: xOf(end) }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="block">
                <circle cx="5" cy="5" r="4" />
              </svg>
            </GlassContent>
          </span>
        ))}
      </div>
    </div>
  );
}

function growth(wide: number): number {
  const part = clamp(wide / 32, 0, 1);
  return part * part * (3 - 2 * part);
}

function Cut({ at, children }: { at: string; children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ transform: `translateX(calc(${at}))` }}>
      <div className="absolute inset-0" style={{ transform: `translateX(calc(0px - (${at})))` }}>
        {children}
      </div>
    </div>
  );
}

function Value({ text, value, name, whole, editable, onType, onDone }: { text: string; value: number; name: string; whole: boolean; editable: boolean; onType: (value: number) => void; onDone: () => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const look = "num-thin text-[17px] leading-7 pointer-coarse:leading-10";
  if (!editable) return <span className={cn("block text-center whitespace-nowrap", look)}>{text}</span>;
  const keep = () => {
    const next = typed === null ? null : parse(typed, whole);
    setTyped(null);
    if (next !== null && next !== value) onType(next);
  };
  return (
    <>
      <span aria-hidden="true" className={cn("invisible block px-2 whitespace-pre", look)}>
        {typed ?? text}
      </span>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={name}
        value={typed ?? text}
        onFocus={(event) => {
          const field = event.currentTarget;
          setTyped(String(value));
          requestAnimationFrame(() => field.select());
        }}
        onChange={(event) => setTyped(event.currentTarget.value)}
        onBlur={keep}
        onKeyDown={(event) => {
          if (event.key === "Enter") onDone();
          if (event.key !== "Escape" || typed === null) return;
          event.stopPropagation();
          setTyped(String(value));
        }}
        className={cn(
          "absolute inset-0 w-full rounded-full bg-transparent text-center outline-none transition-colors",
          "hover:bg-white/8 focus:bg-white/12 focus:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.4)] light:hover:bg-ink/6 light:focus:bg-ink/8 light:focus:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.45)]",
          look,
        )}
      />
    </>
  );
}
