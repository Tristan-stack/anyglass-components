"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type CalendarEvent = { color: string; title: string; time?: string };

type CalendarCardProps = {
  /** Any day in the month shown first. */
  defaultMonth: Date;
  /** Defaults to the first day of `defaultMonth`. */
  defaultSelected?: Date;
  /** Keyed by `YYYY-MM-DD`. Adds a colored dot to the day and a line under the grid. */
  events?: Record<string, CalendarEvent>;
  onSelect?: (day: Date) => void;
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 18; 0 gives a clear lens. */
  frost?: number;
  /** `false` stops the buttons from stretching, for a card that moves as a whole. */
  liquid?: boolean;
  /** Glass layer. Defaults to 0 (in the page). Use 1 above content drawn by the engine. */
  layer?: number;
  /** Locale of the month, weekdays and dates. Defaults to `en-US`. */
  locale?: string;
  /** Shown for a day without an event. Defaults to `"Nothing planned"`. */
  empty?: string;
  className?: string;
};

const WORDS = { calendar: "Calendar", previous: "Previous month", next: "Next month" };

const CELL_W = 44;
const CELL_H = 40;
const HEAD_H = 26;

/** Stable reference: a new `{}` on each render would defeat memoization. */
const NO_EVENTS: Record<string, CalendarEvent> = {};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Built once per locale, since `Intl` formatters are slow to create. `en-US` skips `Intl` entirely. */
function dateFormats(locale: string) {
  if (locale === "en-US") {
    const month = (date: Date) => MONTHS[date.getMonth()];
    return {
      title: { format: (date: Date) => `${month(date)} ${date.getFullYear()}` },
      month: { format: month },
      day: { format: (date: Date) => `${month(date)} ${date.getDate()}` },
      short: { format: (date: Date) => `${month(date).slice(0, 3)} ${date.getDate()}` },
      weekdays: ["M", "T", "W", "T", "F", "S", "S"],
    };
  }
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  return {
    title: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }),
    month: new Intl.DateTimeFormat(locale, { month: "long" }),
    day: new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }),
    short: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }),
    // January 1, 2024 is a Monday.
    weekdays: Array.from({ length: 7 }, (_, i) => weekday.format(new Date(2024, 0, 1 + i))),
  };
}

const keyOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * A month calendar in glass, with a lens that slides to the selected day. Weeks start on Monday.
 *
 * @example
 * <CalendarCard defaultMonth={new Date(2026, 11)} events={{ "2026-12-18": { color: "#2fd3a5", title: "Launch day", time: "09:00" } }} />
 */
export function CalendarCard({
  defaultMonth,
  defaultSelected,
  events = NO_EVENTS,
  onSelect,
  tint,
  lens,
  frost,
  liquid,
  layer,
  locale = "en-US",
  empty = "Nothing planned",
  className,
}: CalendarCardProps) {
  const [month, setMonth] = useState(() => new Date(defaultMonth.getFullYear(), defaultMonth.getMonth(), 1));
  const [selected, setSelected] = useState(() => defaultSelected ?? new Date(defaultMonth.getFullYear(), defaultMonth.getMonth(), 1));
  const light = useGlassTheme() === "light";
  const above = layer === undefined ? undefined : layer + 1;
  const format = useMemo(() => dateFormats(locale), [locale]);

  const year = month.getFullYear();
  const index = month.getMonth();
  const firstWeekday = (new Date(year, index, 1).getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const weeks = Math.ceil((firstWeekday + days) / 7);
  const inMonth = selected.getFullYear() === year && selected.getMonth() === index;
  const cell = firstWeekday + selected.getDate() - 1;
  const event = events[keyOf(selected)];
  const shift = (step: number) => setMonth(new Date(year, index + step, 1));

  return (
    <Glass
      as="article"
      tint={tint ?? (light ? "light" : "dark")}
      lens={lens}
      frost={frost ?? 18}
      layer={layer}
      aria-label={`${WORDS.calendar}, ${format.title.format(month)}`}
      className={cn("flex w-[348px] flex-col gap-5 rounded-[42px] p-5 md:w-[356px] md:p-6", className)}
    >
      <header className="flex items-center justify-between">
        <div>
          <p className="text-[24px] leading-7 font-light tracking-[-0.02em]">{format.month.format(month)}</p>
          <p className="type-meta light:text-ink/80">{year}</p>
        </div>
        <div className="flex gap-2">
          <Glass as="button" type="button" layer={above} liquid={liquid} aria-label={WORDS.previous} onClick={() => shift(-1)} className="grid size-9 place-items-center rounded-full">
            <ChevronLeft size={16} strokeWidth={1.75} />
          </Glass>
          <Glass as="button" type="button" layer={above} liquid={liquid} aria-label={WORDS.next} onClick={() => shift(1)} className="grid size-9 place-items-center rounded-full">
            <ChevronRight size={16} strokeWidth={1.75} />
          </Glass>
        </div>
      </header>

      <div className="relative" style={{ width: CELL_W * 7, height: HEAD_H + CELL_H * weeks }}>
        {/* No CSS background or shadow: they would stay rigid while the glass stretches. */}
        <Glass
          lens
          liquid={liquid ?? true}
          tint="light"
          layer={(layer ?? 0) + 1}
          bezel={6}
          aria-hidden="true"
          className={cn(
            "absolute top-0 left-0 rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            !inMonth && "opacity-0",
          )}
          style={{
            width: CELL_W - 4,
            height: CELL_H - 2,
            transform: `translate(${(cell % 7) * CELL_W + 2}px, ${HEAD_H + Math.floor(cell / 7) * CELL_H + 1}px)`,
          }}
        />
        <div className="grid" style={{ gridTemplateColumns: `repeat(7, ${CELL_W}px)`, gridAutoRows: `${CELL_H}px`, gridTemplateRows: `${HEAD_H}px` }}>
          {format.weekdays.map((day, i) => (
            <span key={i} className="type-meta grid place-items-center text-white/76 light:text-ink/80">
              {day}
            </span>
          ))}
          {Array.from({ length: firstWeekday }, (_, i) => (
            <span key={`empty-${i}`} />
          ))}
          {Array.from({ length: days }, (_, i) => new Date(year, index, i + 1)).map((day) => {
            const isSelected = inMonth && day.getDate() === selected.getDate();
            const dot = events[keyOf(day)];
            return (
              <button
                key={day.getDate()}
                type="button"
                aria-pressed={isSelected}
                aria-label={format.day.format(day)}
                onClick={() => {
                  setSelected(day);
                  onSelect?.(day);
                }}
                className="relative grid place-items-center rounded-full"
              >
                <span className={cn("relative text-[14px] tabular-nums", isSelected ? "font-medium text-white light:text-ink" : "text-white/82 light:text-ink/85")}>
                  {day.getDate()}
                </span>
                {dot ? <span className="absolute bottom-[5px] size-1 rounded-full" style={{ background: dot.color }} /> : null}
              </button>
            );
          })}
        </div>
      </div>

      <Glass layer={above} className="flex items-center gap-3 rounded-[22px] px-4 py-3">
        <span className="size-2 shrink-0 rounded-full" style={{ background: event?.color ?? "rgb(127 127 127 / 0.4)" }} />
        <span className="flex-1 truncate text-[13px]">{event?.title ?? empty}</span>
        <span className="type-meta light:text-ink/80">
          {format.short.format(selected)}
          {event?.time ? ` · ${event.time}` : ""}
        </span>
      </Glass>
    </Glass>
  );
}
