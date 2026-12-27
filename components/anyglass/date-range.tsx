"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Aura, Glass, GlassLight, GlassMerge, useGlassMode, useGlassTheme, type GlassTint } from "@anyglass/react";
import { Button } from "@/components/anyglass/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/anyglass/popover";
import { Sheet } from "@/components/anyglass/sheet";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

/** First and last day, both included, as `YYYY-MM-DD`. */
export type DateRangeValue = { start: string; end: string };

/** A preset. Use a function if it depends on the current day: it receives today as `YYYY-MM-DD`. */
export type DateRangeShortcut<V = DateRangeValue> = { label: string; value: V | ((today: string) => V) };

type Common = {
  /** Shown above the field and read by screen readers. */
  label: string;
  /** Help text under the field. */
  hint?: string;
  /** Replaces the hint under the field. */
  error?: string;
  placeholder?: string;
  /** First and last selectable day, as `YYYY-MM-DD`. */
  min?: string;
  max?: string;
  /** Days that cannot be selected. A range cannot include one. */
  disabledDate?: (day: string) => boolean;
  /** Any day in the month shown first when nothing is selected. Defaults to the current month. */
  defaultMonth?: string;
  /** Months side by side if there is room: 2 by default, 1 with `mode="single"`. Phones show one. */
  months?: 1 | 2;
  /** Locale of the calendar. Defaults to `en-US`. */
  locale?: string;
  /** From 0 (Sunday) to 6. Defaults to the convention of the region in `locale`. */
  weekStartsOn?: number;
  /** Shows the calendar in the page, in its own card, instead of a field. */
  inline?: boolean;
  /** Form field name. `name="stay"` submits `stay-start` and `stay-end`, or `stay` in single mode. */
  name?: string;
  /** Blocks the form until dates are selected. The browser message shows under the field. */
  required?: boolean;
  disabled?: boolean;
  clearLabel?: string;
  doneLabel?: string;
  /** Tint of the field (`clear` by default) or, with `inline`, of the card (follows the page theme). */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 1.6, or 18 with `inline`. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  className?: string;
};

type RangeProps = {
  mode?: "range";
  /** Controlled value, `null` when nothing is selected. */
  value?: DateRangeValue | null;
  defaultValue?: DateRangeValue | null;
  /** Called once both days are selected, or with `null` when they are cleared. */
  onValueChange?: (value: DateRangeValue | null) => void;
  shortcuts?: DateRangeShortcut[];
  /** Length of the range in days, both ends included: 2 for a one-night stay. */
  minDays?: number;
  maxDays?: number;
  /** Formats the length: `(days) => days - 1 + " nights"`. */
  countLabel?: (days: number) => string;
};

type SingleProps = {
  /** Selects one day instead of a range. */
  mode: "single";
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  shortcuts?: DateRangeShortcut<string>[];
  minDays?: undefined;
  maxDays?: undefined;
  countLabel?: undefined;
};

export type DateRangeProps = Common & (RangeProps | SingleProps);

const WORDS = {
  previous: "Previous month",
  next: "Next month",
  start: "first day",
  end: "last day",
  only: "selected",
  inside: "in the range",
  off: "not available",
  today: "today",
  then: "Now choose the last day.",
  cleared: "Dates cleared.",
  shortcuts: "Shortcuts",
};

/** px */
const DROP = 36;
const BAND = 30;
const ROWS = 6;
/** ms */
const PACE = 65;
/** px */
const SLOP = 4;

/* Dates are whole UTC days since 1970-01-01, a Thursday, so time zones and DST cannot shift them. */
const DAY = 86_400_000;

function parse(text: string | null | undefined): number | null {
  const [, y, m, d] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? "") ?? [];
  if (!y) return null;
  const day = Date.UTC(Number(y), Number(m) - 1, Number(d)) / DAY;
  // `Date` rolls February 31 over to March: reject it.
  return write(day) === text ? day : null;
}
const write = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const weekday = (day: number) => (((day + 4) % 7) + 7) % 7;
const monthOf = (day: number) => {
  const date = new Date(day * DAY);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};
const firstOf = (month: number) => Date.UTC(Math.floor(month / 12), ((month % 12) + 12) % 12, 1) / DAY;
const shiftMonth = (day: number, by: number) => {
  const month = monthOf(day);
  return Math.min(firstOf(month + by) + day - firstOf(month), firstOf(month + by + 1) - 1);
};
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `addDays("2026-12-30", 3)` returns `"2027-01-02"`. Useful in shortcuts. */
export function addDays(day: string, count: number): string {
  return write((parse(day) ?? 0) + count);
}

/** Days between two dates, `end` excluded: the nights of a stay. */
export function daysBetween(start: string, end: string): number {
  return (parse(end) ?? 0) - (parse(start) ?? 0);
}

/** CLDR regions that start the week on Sunday or Saturday. Some browsers do not expose it in `Intl`. */
const SUNDAY =
  "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW";
const SATURDAY = "AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY";
function weekStart(locale: string): number {
  const region = new Intl.Locale(locale).maximize().region ?? "";
  return SUNDAY.includes(region) ? 0 : SATURDAY.includes(region) ? 6 : 1;
}

const writings = new Map<string, ReturnType<typeof writing>>();
function writing(locale: string) {
  const format = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat(locale, { ...options, calendar: "gregory", timeZone: "UTC" });
    return { text: (day: number) => formatter.format(day * DAY), parts: (day: number) => formatter.formatToParts(day * DAY) };
  };
  const figures = new Intl.NumberFormat(locale, { useGrouping: false });
  const short = format({ month: "short", day: "numeric" });
  const dated = format({ month: "short", day: "numeric", year: "numeric" });
  const yearFirst = dated.parts(0).findIndex(({ type }) => type === "year") < dated.parts(0).findIndex(({ type }) => type === "day");
  return {
    title: format({ month: "long", year: "numeric" }),
    full: format({ weekday: "long", month: "long", day: "numeric", year: "numeric" }).text,
    narrow: format({ weekday: "narrow" }).text,
    long: format({ weekday: "long" }).text,
    figure: (value: number) => figures.format(value),
    range(start: number, end: number | null) {
      if (end === start) return dated.text(start);
      if (end === null) return `${short.text(start)} –`;
      const same = Math.floor(monthOf(start) / 12) === Math.floor(monthOf(end) / 12);
      return `${(same && !yearFirst ? short : dated).text(start)} – ${(same && yearFirst ? short : dated).text(end)}`;
    },
  };
}
function writingOf(locale: string) {
  let found = writings.get(locale);
  if (!found) writings.set(locale, (found = writing(locale)));
  return found;
}

function useToday(): number | null {
  const today = useSyncExternalStore(
    (changed) => {
      window.addEventListener("focus", changed);
      document.addEventListener("visibilitychange", changed);
      return () => {
        window.removeEventListener("focus", changed);
        document.removeEventListener("visibilitychange", changed);
      };
    },
    () => {
      const now = new Date();
      return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY;
    },
    () => null,
  );
  return today;
}

const PHONE = "(max-width: 639px)";
function usePhone(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = matchMedia(PHONE);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => matchMedia(PHONE).matches,
    () => false,
  );
}

type Span = [low: number, high: number];

function pose(month: number, start: number, [low, high]: Span, grow: number): CSSProperties[] {
  const first = firstOf(month);
  const last = firstOf(month + 1) - 1;
  const corner = first - ((weekday(first) - start + 7) % 7);
  const across = (at: number, row: number) => ((at - corner - row * 7 + 0.5) / 7) * 100;
  const down = (row: number) => `calc(var(--row) * ${row + 0.5})`;
  const hidden: CSSProperties = { visibility: "hidden" };

  const bands = Array.from({ length: ROWS }, (_, row): CSSProperties => {
    const a = Math.max(first, corner + row * 7);
    const b = Math.min(last, corner + row * 7 + 6);
    if (a > b || high - low < 0.02 || high <= a - 0.5 || low >= b + 0.5) return hidden;
    const flow = Math.min(clamp((high - a + 0.5) * 2, 0, 1), clamp((b + 0.5 - low) * 2, 0, 1), 1) * grow;
    const [onLeft, onRight] = [clamp((a - low) * 2, 0, 1), clamp((high - b) * 2, 0, 1)];
    const [from, to] = [across(Math.max(low, a) - onLeft / 2, row), across(Math.min(high, b) + onRight / 2, row)];
    const [before, after] = [(1 - onLeft) * (BAND / 2) * flow, (1 - onRight) * (BAND / 2) * flow];
    return { visibility: "visible", left: `calc(${from}% - ${before}px)`, width: `calc(${to - from}% + ${before + after}px)`, top: down(row), height: BAND * flow };
  });

  const drops = [low, high].map((at, i): CSSProperties => {
    const day = Math.round(at);
    if (day < first || day > last || grow < 0.02 || (i === 1 && high - low < 0.02)) return hidden;
    const row = Math.floor((day - corner) / 7);
    const off = at - day;
    const leaves = off > 0 ? day === last || (day - corner) % 7 === 6 : day === first || (day - corner) % 7 === 0;
    const size = DROP * grow * (leaves ? 1 - Math.abs(off) * 1.3 : 1);
    return { visibility: "visible", left: `${across(leaves ? day + off * 0.7 : at, row)}%`, top: down(row), width: size, height: size };
  });
  return [...bands, ...drops];
}

type Moving = { to: number; off: number };

/**
 * A date range field with a glass calendar, or a single date with `mode="single"`.
 * Dates are `YYYY-MM-DD` strings, so time zones do not affect them.
 *
 * @example
 * <DateRange label="Your stay" name="stay" min="2026-12-24" minDays={2} countLabel={(days) => `${days - 1} nights`} />
 */
export function DateRange(props: DateRangeProps) {
  const {
    label,
    hint,
    error,
    placeholder = props.mode === "single" ? "Pick a date" : "Pick your dates",
    locale = "en-US",
    inline = false,
    name,
    required = false,
    disabled = false,
    tint,
    frost,
    lens,
    layer,
    className,
  } = props;
  const single = props.mode === "single";
  const id = useId();
  const light = useGlassTheme() === "light";
  const phone = usePhone();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState("");

  const read = (value: DateRangeValue | string | null | undefined): Span | null => {
    const [a, b] = typeof value === "object" ? [parse(value?.start), parse(value?.end)] : [parse(value), parse(value)];
    return a === null || b === null ? null : [Math.min(a, b), Math.max(a, b)];
  };
  const [internal, setInternal] = useState<Span | null>(() => read(props.defaultValue));
  const value = props.value === undefined ? internal : read(props.value);
  const [draft, setDraft] = useState<{ anchor: number; aim: number } | null>(null);

  const choose = (next: Span | null) => {
    setDraft(null);
    setMissing("");
    setInternal(next);
    if (props.mode === "single") props.onValueChange?.(next && write(next[0]));
    else props.onValueChange?.(next && { start: write(next[0]), end: write(next[1]) });
  };
  const toggle = (next: boolean) => {
    setOpen(next);
    setDraft(null);
  };

  const starts = useRef(internal);
  useEffect(() => {
    const form = root.current?.closest("form");
    const reset = () => {
      setInternal(starts.current);
      setDraft(null);
      setMissing("");
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  const words = writingOf(locale);
  const seen: [number, number | null] | null = draft ? [Math.min(draft.anchor, draft.aim), draft.anchor === draft.aim ? null : Math.max(draft.anchor, draft.aim)] : value;
  const said = seen ? words.range(...seen) : placeholder;
  const problem = error || (value ? "" : missing) || undefined;
  const note = problem ?? hint;
  const noteId = note ? `${id}note` : undefined;

  const calendar = (
    <Calendar
      {...props}
      locale={locale}
      value={value}
      draft={draft}
      said={said}
      labelId={`${id}label`}
      onDraft={setDraft}
      onChoose={(next) => {
        choose(next);
        if (single && next) setOpen(false);
      }}
      onDone={inline ? undefined : () => toggle(false)}
      takesFocus={!inline && phone}
    />
  );

  /** The native message would point at a hidden input, so it is shown under the field. */
  const refuse = (event: FormEvent<HTMLInputElement>) => {
    event.preventDefault();
    const field = event.currentTarget;
    setMissing(field.validationMessage);
    const wrong = [...(field.form?.elements ?? [])].find((el) => el instanceof HTMLInputElement && !el.validity.valid);
    if (wrong === field) root.current?.querySelector<HTMLElement>("button[aria-haspopup], [data-day][tabindex='0']")?.focus();
  };
  const fields = name || required ? (single ? [name] : [name && `${name}-start`, name && `${name}-end`]) : [];
  const hiddenFields = fields.map((field, i) => (
    <input
      key={i}
      type={required ? "text" : "hidden"}
      name={field}
      value={value ? write(value[i]) : ""}
      required={required}
      disabled={disabled}
      readOnly={!required}
      onChange={() => {}}
      onInvalid={refuse}
      tabIndex={-1}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-4 size-px opacity-0"
    />
  ));
  const noteLine = note ? (
    <p id={noteId} role={problem ? "alert" : undefined} className={cn("type-meta px-1", problem ? "text-[#ff8a7d] light:text-[#76110a]" : "text-white/80 light:text-ink/90")}>
      {note}
    </p>
  ) : null;

  if (inline) {
    return (
      <div ref={root} role="group" aria-labelledby={`${id}label`} aria-describedby={noteId} className={cn("relative flex w-full max-w-[640px] flex-col gap-2", (single || props.months === 1) && "max-w-[348px]", className)}>
        <Glass
          tint={tint ?? (light ? "light" : "dark")}
          frost={frost ?? 18}
          lens={lens}
          layer={layer}
          inert={disabled}
          className={cn("rounded-[36px] p-5 pb-3 text-white transition-opacity light:text-ink", disabled && "opacity-50")}
        >
          <p id={`${id}label`} className="text-[13px] leading-[18px] text-white/74 light:text-ink/80">
            {label}
          </p>
          {calendar}
        </Glass>
        {hiddenFields}
        {noteLine}
      </div>
    );
  }

  return (
    <div ref={root} className={cn("relative flex flex-col gap-2", className)}>
      <span id={`${id}label`} onClick={() => button.current?.focus()} className="type-label px-1 light:text-ink/90">
        {label}
      </span>
      <Popover modal open={open && !phone} onOpenChange={toggle}>
        <PopoverTrigger {...asChild}>
          <Glass
            as="button"
            type="button"
            ref={button}
            tint={tint}
            frost={frost}
            lens={lens}
            layer={layer}
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-labelledby={`${id}label ${id}value`}
            aria-describedby={noteId}
            aria-invalid={problem ? true : undefined}
            onClick={(event) => {
              if (!phone) return;
              event.preventDefault();
              toggle(true);
            }}
            className={cn(
              "h-12 w-full rounded-[18px] px-4 text-left text-[16px] text-white outline-none transition-[box-shadow,opacity] light:text-ink",
              "focus-visible:shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.6)] light:focus-visible:shadow-[inset_0_0_0_1.5px_rgb(5_5_7/0.5)]",
              problem && "shadow-[inset_0_0_0_1px_rgb(255_138_125/0.7)] light:shadow-[inset_0_0_0_1px_rgb(118_17_10/0.6)]",
              disabled && "opacity-40",
            )}
          >
            <span className="flex h-12 w-full flex-wrap overflow-hidden">
              <span id={`${id}value`} className={cn("max-w-full flex-auto truncate leading-12 tabular-nums", !seen && "text-white/70 light:text-ink/70")}>
                {said}
              </span>
              <span aria-hidden="true" className="grid h-12 place-items-center pl-3 text-white/70 light:text-ink/70">
                <CalendarDays size={16} strokeWidth={1.5} />
              </span>
            </span>
          </Glass>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={8}
          aria-label={label}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-day][tabindex='0']")?.focus({ preventScroll: true });
          }}
          className={cn(
            "max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-16px)] gap-0 overflow-y-auto rounded-[32px] p-5",
            single || props.months === 1 ? "w-[336px]" : props.shortcuts?.length ? "w-[780px]" : "w-[632px]",
          )}
        >
          {calendar}
        </PopoverContent>
      </Popover>
      <Sheet open={open && phone} onClose={() => toggle(false)} title={label} tint={light ? "light" : "dark"} frost={16}>
        <div className="-mx-1 max-h-[calc(100dvh-110px)] overflow-y-auto px-1">{calendar}</div>
      </Sheet>
      {hiddenFields}
      {noteLine}
    </div>
  );
}

type CalendarProps = Omit<DateRangeProps, "value" | "locale"> & {
  locale: string;
  value: Span | null;
  draft: { anchor: number; aim: number } | null;
  said: string;
  labelId: string;
  onDraft: (draft: { anchor: number; aim: number } | null) => void;
  onChoose: (value: Span | null) => void;
  onDone?: () => void;
  takesFocus: boolean;
};

function Calendar({
  mode,
  value,
  draft,
  said,
  labelId,
  onDraft,
  onChoose,
  onDone,
  takesFocus,
  min,
  max,
  disabledDate,
  defaultMonth,
  months = mode === "single" ? 1 : 2,
  minDays = 1,
  maxDays = Infinity,
  countLabel = (days) => (days === 1 ? "1 day" : `${days} days`),
  shortcuts,
  locale,
  weekStartsOn,
  required,
  clearLabel = "Clear",
  doneLabel = "Done",
}: CalendarProps) {
  const single = mode === "single";
  const today = useToday();
  const words = writingOf(locale);
  const start = weekStartsOn ?? weekStart(locale);
  const list = useRef<HTMLDivElement>(null);
  const pieces = useRef<Array<HTMLElement | null>>([]);
  const [inView, setInView] = useState<number>(months);
  const [picked, setPicked] = useState<number | null>(() => (value ? monthOf(value[0]) : null));
  const [cursor, setCursor] = useState<number | null>(value?.[0] ?? null);
  const [heard, setHeard] = useState("");

  const lowest = parse(min) ?? -Infinity;
  const highest = parse(max) ?? Infinity;
  const blocked = (day: number) => day < lowest || day > highest || (disabledDate?.(write(day)) ?? false);

  const opensOn = value?.[0] ?? parse(defaultMonth) ?? (today === null ? null : clamp(today, lowest, highest));
  const wanted = picked ?? (opensOn === null ? null : monthOf(opensOn));
  const floor = lowest === -Infinity ? -Infinity : monthOf(lowest);
  const ceiling = highest === Infinity ? Infinity : monthOf(highest);
  const view = wanted === null ? null : Math.max(Math.min(wanted, ceiling - inView + 1), Math.min(floor, wanted));

  const reach = (anchor: number, day: number): number | null => {
    if (day === anchor) return minDays <= 1 ? anchor : null;
    const way = Math.sign(day - anchor);
    const far = clamp(Math.abs(day - anchor), minDays - 1, maxDays - 1);
    for (let i = 1; i <= far; i++) if (blocked(anchor + way * i)) return null;
    return anchor + way * far;
  };
  const both = (a: number, b: number): Span => [Math.min(a, b), Math.max(a, b)];
  const hold = () => setPicked((now) => now ?? view);
  const settle = (next: Span) => {
    hold();
    onChoose(next);
    setHeard(next[0] === next[1] ? words.full(next[0]) : `${words.full(next[0])} – ${words.full(next[1])}, ${countLabel(next[1] - next[0] + 1)}`);
  };
  const begin = (day: number) => {
    hold();
    onDraft({ anchor: day, aim: day });
    setHeard(`${words.full(day)}. ${WORDS.then}`);
  };
  const press = (day: number) => {
    setCursor(day);
    if (blocked(day)) return;
    if (single) return settle([day, day]);
    if (!draft) return begin(day);
    const other = reach(draft.anchor, day);
    if (other !== null) settle(both(draft.anchor, other));
    else if (day !== draft.anchor) begin(day);
  };
  const aim = (day: number) => {
    if (draft) onDraft({ anchor: draft.anchor, aim: reach(draft.anchor, day) ?? draft.anchor });
  };

  const hand = useRef<{ stop: AbortController; pulls: boolean } | null>(null);
  const pulled = useRef(false);
  useEffect(() => () => hand.current?.stop.abort(), []);
  const dayAt = (el: Element | null) => {
    const day = el?.closest<HTMLElement>("[data-day]")?.dataset.day;
    return day === undefined || !list.current?.contains(el) ? null : Number(day);
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    const day = dayAt(event.target as Element);
    event.stopPropagation();
    if (day === null || single || event.button !== 0 || hand.current || blocked(day)) return;
    const { pointerId, clientX, clientY } = event;
    const anchor = draft ? draft.anchor : value && value[0] !== value[1] && value.includes(day) ? (day === value[0] ? value[1] : value[0]) : day;
    const before = draft;
    const stop = new AbortController();
    const now = { stop, pulls: false };
    let on = day;
    let other: number | null = null;
    hand.current = now;
    const move = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== pointerId) return;
      if (!now.pulls && Math.hypot(moved.clientX - clientX, moved.clientY - clientY) < SLOP) return;
      const next = dayAt(document.elementFromPoint(moved.clientX, moved.clientY));
      if (next === null || (next === on && !now.pulls) || (next === on && other !== null)) return;
      now.pulls = true;
      on = next;
      const found = reach(anchor, next);
      if (found === null && next !== anchor) return;
      other = found;
      onDraft({ anchor, aim: found ?? anchor });
    };
    const end = (ended: globalThis.PointerEvent) => {
      if (ended.pointerId !== pointerId) return;
      // A fast release can skip the last move event.
      if (ended.type === "pointerup") move(ended);
      stop.abort();
      hand.current = null;
      if (!now.pulls) return;
      // Ignores the click that follows a drag.
      pulled.current = true;
      setTimeout(() => (pulled.current = false));
      if (ended.type === "pointercancel") return onDraft(before);
      if (other === null) return begin(anchor);
      setCursor(other);
      settle(both(anchor, other));
    };
    window.addEventListener("pointermove", move, { signal: stop.signal });
    window.addEventListener("pointerup", end, { signal: stop.signal });
    window.addEventListener("pointercancel", end, { signal: stop.signal });
  };
  const over = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || hand.current || !draft) return;
    const day = dayAt(event.target as Element);
    if (day !== null && !blocked(day)) aim(day);
  };
  const leave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && !hand.current && draft) aim(draft.anchor);
  };

  const goesTo = useRef<number | null>(null);
  const near = cursor ?? value?.[0] ?? today;
  const stop = view === null ? null : near !== null && monthOf(near) >= view && monthOf(near) < view + inView ? near : clamp(firstOf(view), lowest, highest);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const day = dayAt(event.target as Element);
    if (day === null || view === null) return;
    const inWeek = (weekday(day) - start + 7) % 7;
    const by = event.shiftKey ? 12 : 1;
    const to = {
      ArrowLeft: day - 1,
      ArrowRight: day + 1,
      ArrowUp: day - 7,
      ArrowDown: day + 7,
      Home: day - inWeek,
      End: day + 6 - inWeek,
      PageUp: shiftMonth(day, -by),
      PageDown: shiftMonth(day, by),
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = clamp(to, lowest, highest);
    setCursor(next);
    if (!blocked(next)) aim(next);
    const month = monthOf(next);
    if (month < view) setPicked(month);
    else if (month >= view + inView) setPicked(month - inView + 1);
    goesTo.current = next;
  };
  useLayoutEffect(() => {
    if (goesTo.current === null) return;
    list.current?.querySelector<HTMLElement>(`[data-day="${goesTo.current}"]`)?.focus({ preventScroll: true });
    goesTo.current = null;
  }, [cursor, view]);

  const arrives = useRef(takesFocus);
  useLayoutEffect(() => {
    if (arrives.current) list.current?.querySelector<HTMLElement>("[data-day][tabindex='0']")?.focus({ preventScroll: true });
    arrives.current = false;
  }, []);

  const turn = (by: number) => {
    if (view === null) return;
    setPicked(view + by);
    setHeard(words.title.text(firstOf(view + by)));
  };

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () => setInView([...el.querySelectorAll("[data-month]")].filter((month) => month.getClientRects().length).length || 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const span: Span | null = draft ? both(draft.anchor, draft.aim) : value;
  const [low, high] = span ?? [null, null];
  const glass = useRef({
    low: { to: low ?? 0, off: 0 } as Moving,
    high: { to: high ?? 0, off: 0 } as Moving,
    grow: { to: span ? 1 : 0, off: 0 } as Moving,
    frame: 0,
    time: 0,
  });
  const [first] = useState(() => (view === null ? [] : Array.from({ length: months }, (_, i) => pose(view + i, start, span ?? [0, 0], span ? 1 : 0)).flat()));
  const latest = useRef({ view, start });

  function paint() {
    const { low, high, grow } = glass.current;
    const { view, start } = latest.current;
    const now: Span = [low.to + low.off, high.to + high.off];
    for (let i = 0; i < months; i++) {
      const styles = view === null ? [] : pose(view + i, start, now, grow.to + grow.off);
      styles.forEach((style, k) => {
        const el = pieces.current[i * (ROWS + 2) + k];
        if (!el) return;
        for (const [property, amount] of Object.entries(style)) el.style.setProperty(property, typeof amount === "number" ? `${amount}px` : amount);
      });
    }
  }
  function flow(clock: number) {
    const now = glass.current;
    const keep = now.time ? Math.exp((now.time - clock) / PACE) : 1;
    for (const part of [now.low, now.high, now.grow]) part.off = Math.abs(part.off) < 0.004 ? 0 : part.off * keep;
    const still = [now.low, now.high, now.grow].every((part) => part.off === 0);
    now.time = still ? 0 : clock;
    now.frame = still ? 0 : requestAnimationFrame(flow);
    paint();
  }
  useLayoutEffect(() => {
    const now = glass.current;
    latest.current = { view, start };
    const send = (part: Moving, to: number, glides: boolean) => {
      part.off = glides && !calm() ? part.to + part.off - to : 0;
      part.to = to;
    };
    if (low !== null && high !== null) {
      const there = now.grow.to + now.grow.off > 0.02;
      send(now.low, low, there);
      send(now.high, high, there);
    }
    send(now.grow, low === null ? 0 : 1, true);
    paint();
    if (!now.frame && [now.low, now.high, now.grow].some((part) => part.off !== 0)) now.frame = requestAnimationFrame(flow);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `paint` and `flow` only read refs.
  }, [low, high, view, start]);
  useEffect(() => {
    const now = glass.current;
    return () => {
      cancelAnimationFrame(now.frame);
      now.frame = 0;
      now.time = 0;
    };
  }, []);

  const ready = shortcuts?.map(({ label, value: given }) => {
    const found = typeof given === "function" ? (today === null ? null : given(write(today))) : given;
    const [a, b] = found === null ? [null, null] : typeof found === "string" ? [parse(found), parse(found)] : [parse(found.start), parse(found.end)];
    const range = a === null || b === null ? null : both(a, b);
    const fits = range !== null && !blocked(range[0]) && (single || range[0] === range[1] ? minDays <= 1 : reach(range[0], range[1]) === range[1]);
    return { label, range, fits };
  });

  const count = span && !single && !(draft && draft.anchor === draft.aim) ? countLabel(span[1] - span[0] + 1) : null;
  const clear =
    !required && (value || draft) ? (
      <button
        type="button"
        onClick={() => {
          hold();
          onChoose(null);
          setHeard(WORDS.cleared);
          list.current?.querySelector<HTMLElement>("[data-day][tabindex='0']")?.focus({ preventScroll: true });
        }}
        className={cn(QUIET_BUTTON, "h-[34px] shrink-0 px-3")}
      >
        {clearLabel}
      </button>
    ) : null;
  const round = "relative grid size-9 place-items-center rounded-full outline-none disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-white/60 light:focus-visible:ring-ink/45 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-1";

  return (
    <div className="@container w-full select-none">
      {onDone ? null : (
        <div className="mb-3">
          <p className={cn("truncate text-[min(24px,7.2cqw)] leading-[34px] font-light tracking-[-0.02em] tabular-nums", !span && "text-white/70 light:text-ink/70")}>{said}</p>
          <div className="flex h-[34px] items-center justify-between">
            <p className="text-[13px] text-white/74 light:text-ink/80">{count}</p>
            <span className="-mr-3">{clear}</span>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-4 @min-[720px]:flex-row @min-[720px]:gap-6">
        {ready?.length ? (
          <div
            role="group"
            aria-label={WORDS.shortcuts}
            className="-mx-1 flex shrink-0 gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] @min-[720px]:mx-0 @min-[720px]:w-[124px] @min-[720px]:flex-col @min-[720px]:gap-0.5 @min-[720px]:overflow-visible @min-[720px]:px-0"
          >
            {ready.map(({ label, range, fits }) => {
              const on = !draft && value !== null && range !== null && value[0] === range[0] && value[1] === range[1];
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  disabled={!fits}
                  onClick={() => {
                    if (!range) return;
                    setPicked(monthOf(range[0]));
                    setCursor(range[0]);
                    settle(range);
                  }}
                  className={cn(QUIET_BUTTON, "h-9 shrink-0 px-3 text-left disabled:opacity-35 [@media(pointer:coarse)]:h-10", on && "bg-white/12 text-white light:bg-ink/8 light:text-ink")}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="@container min-w-0 flex-1">
          <div
            ref={list}
            onPointerDown={down}
            onPointerOver={over}
            onPointerLeave={leave}
            onKeyDown={onKeyDown}
            className="relative flex gap-6 [--row:40px] [@media(pointer:coarse)]:[--row:44px]"
          >
            <div className="absolute top-0 right-0 flex gap-2">
              <Glass as="button" type="button" aria-label={WORDS.previous} disabled={view === null || view <= floor} onClick={() => turn(-1)} layer={1} className={round}>
                <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              </Glass>
              <Glass as="button" type="button" aria-label={WORDS.next} disabled={view === null || view + inView > ceiling} onClick={() => turn(1)} layer={1} className={round}>
                <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Glass>
            </div>
            {Array.from({ length: months }, (_, i) => (
              <Month
                key={i}
                month={view === null ? null : view + i}
                start={start}
                words={words}
                labelId={labelId}
                single={single}
                span={span}
                today={today}
                stop={stop}
                blocked={blocked}
                poses={first.slice(i * (ROWS + 2), (i + 1) * (ROWS + 2))}
                piece={(k, el) => {
                  pieces.current[i * (ROWS + 2) + k] = el;
                }}
                onPress={(day, byHand) => {
                  if (byHand && pulled.current) return;
                  press(day);
                }}
                className={i > 0 ? "hidden @min-[540px]:block" : undefined}
              />
            ))}
          </div>
        </div>
      </div>
      {onDone ? (
        <div className="mt-3 flex items-center gap-1.5">
          <p className="min-w-0 flex-1">
            <span className={cn("block truncate text-[14px] leading-5 tabular-nums", !span && "text-white/70 light:text-ink/70")}>{said}</span>
            <span className="block h-4 truncate text-[12px] leading-4 text-white/74 light:text-ink/90">{count}</span>
          </p>
          {clear}
          <Button onClick={onDone} layer={1} className="[@media(pointer:coarse)]:h-10">
            {doneLabel}
          </Button>
        </div>
      ) : null}
      <p role="status" className="sr-only">
        {heard}
      </p>
    </div>
  );
}

const QUIET_BUTTON =
  "rounded-full text-[13px] whitespace-nowrap text-white/78 outline-none transition-colors hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 light:text-ink/80 light:hover:bg-ink/6 light:hover:text-ink light:focus-visible:ring-ink/45";

type MonthProps = {
  month: number | null;
  start: number;
  words: ReturnType<typeof writing>;
  labelId: string;
  single: boolean;
  span: Span | null;
  today: number | null;
  stop: number | null;
  blocked: (day: number) => boolean;
  poses: CSSProperties[];
  piece: (index: number, el: HTMLElement | null) => void;
  onPress: (day: number, byHand: boolean) => void;
  className?: string;
};

function Month({ month, start, words, labelId, single, span, today, stop, blocked, poses, piece, onPress, className }: MonthProps) {
  const id = useId();
  const mode = useGlassMode();
  const light = useGlassTheme() === "light";
  const first = month === null ? null : firstOf(month);
  const days = month === null ? 0 : firstOf(month + 1) - firstOf(month);
  const lead = first === null ? 0 : (weekday(first) - start + 7) % 7;
  const week = Array.from({ length: 7 }, (_, i) => 3 + ((start + i) % 7));

  return (
    <div data-month={month ?? ""} className={cn("min-w-0 flex-1", className)}>
      <p id={id} className="block h-9 pl-1 text-[17px] leading-9 font-light tracking-[-0.01em] first-letter:uppercase">
        {first === null
          ? " "
          : words.title.parts(first).map(({ type, value }, i) => (
              <span key={i} className={cn(type === "year" && "text-white/70 light:text-ink/90")}>
                {value}
              </span>
            ))}
      </p>
      <div role="grid" aria-labelledby={`${labelId} ${id}`} className="mt-2">
        <div role="row" className="grid h-7 grid-cols-7">
          {week.map((day, i) => (
            <span key={i} role="columnheader" aria-label={words.long(day)} className="type-meta grid place-items-center text-white/74 light:text-ink/92">
              {words.narrow(day)}
            </span>
          ))}
        </div>
        <div role="rowgroup" className="relative" style={{ height: `calc(var(--row) * ${ROWS})` }}>
          <GlassMerge distance={6}>
            {Array.from({ length: ROWS + 2 }, (_, k) => (
              <Glass
                key={k}
                ref={(el: HTMLDivElement | null) => piece(k, el)}
                aria-hidden="true"
                role="presentation"
                tint={k < ROWS && !light ? "clear" : "light"}
                lens={k < ROWS ? 0.4 : 0.8}
                bezel={k < ROWS ? 6 : 8}
                frost={k < ROWS && light ? 8 : 0}
                layer={1}
                className={cn("pointer-events-none absolute -translate-y-1/2 rounded-full", k >= ROWS && "-translate-x-1/2", mode !== "gl" && (k < ROWS ? "bg-white/10 light:bg-ink/6" : "bg-white/22 light:bg-ink/12"))}
                style={poses[k] ?? { visibility: "hidden" }}
              >
                <GlassLight>
                  <Aura
                    color={k < ROWS && light ? "#8e8e96" : "#ffffff"}
                    spread={1}
                    blur={4}
                    className={k < ROWS ? "-inset-x-6 -inset-y-3 opacity-9 light:opacity-14" : "inset-0 opacity-14 light:opacity-80"}
                  />
                </GlassLight>
              </Glass>
            ))}
          </GlassMerge>
          {Array.from({ length: first === null ? 0 : Math.ceil((lead + days) / 7) }, (_, row) => (
            <div key={row} role="row" className="relative grid h-(--row) grid-cols-7">
              {Array.from({ length: 7 }, (_, column) => {
                const at = row * 7 + column - lead;
                if (first === null || at < 0 || at >= days) return <span key={column} role="gridcell" />;
                const day = first + at;
                const off = blocked(day);
                const ends = span !== null && (day === span[0] || day === span[1]);
                const inside = span !== null && day >= span[0] && day <= span[1];
                const place = !inside ? null : single || span[0] === span[1] ? WORDS.only : day === span[0] ? WORDS.start : day === span[1] ? WORDS.end : WORDS.inside;
                return (
                  <span key={column} role="gridcell" aria-selected={inside} className="grid">
                    <button
                      type="button"
                      data-day={day}
                      tabIndex={day === stop ? 0 : -1}
                      aria-disabled={off || undefined}
                      aria-current={day === today ? "date" : undefined}
                      aria-label={[words.full(day), day === today && WORDS.today, place, off && WORDS.off].filter(Boolean).join(", ")}
                      onClick={(event) => onPress(day, event.detail > 0)}
                      className={cn(
                        "group relative grid place-items-center text-[14px] tabular-nums outline-none transition-colors duration-200",
                        // The ends can be dragged in any direction. Other days still let a finger scroll the page.
                        ends ? "touch-none font-medium" : "touch-pan-y",
                        off ? "cursor-default text-white/30 light:text-ink/35" : inside ? "text-white light:text-ink" : "text-white/82 light:text-ink/92",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute size-9 rounded-full transition-colors duration-200 group-focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.7)] light:group-focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.5)]",
                          !off && !inside && "[@media(hover:hover)]:group-hover:bg-white/8 light:[@media(hover:hover)]:group-hover:bg-ink/6",
                        )}
                      />
                      <span className={cn("relative", off && "line-through decoration-1")}>{words.figure(at + 1)}</span>
                      {day === today ? <span aria-hidden="true" className="absolute top-1/2 mt-[9px] size-[3px] rounded-full bg-glass-accent light:bg-glass-accent-deep" /> : null}
                    </button>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
