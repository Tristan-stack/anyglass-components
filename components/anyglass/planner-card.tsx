"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Circle, CircleCheck, Clock, ListTodo } from "lucide-react";
import { Glass, GlassImage, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type PlannerEvent = {
  color: string;
  title: string;
  /** As displayed: `"09:00"`. */
  time?: string;
  /** As displayed: `"10:00"`. */
  end?: string;
};

export type PlannerReminder = { id: string; title: string; note?: string; done?: boolean };

type PlannerCardProps = {
  /** Any day of the first month to show. */
  defaultMonth: Date;
  /** Defaults to the first day of `defaultMonth`. */
  defaultSelected?: Date;
  /** Keyed by `YYYY-MM-DD`. */
  events?: Record<string, PlannerEvent>;
  /** Hidden below 768 px and with the `stacked` layout. */
  reminders?: PlannerReminder[];
  onSelect?: (day: Date) => void;
  onReminderChange?: (id: string, done: boolean) => void;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Lens strength of the left panel. Defaults to 1, `false` turns it off. */
  lens?: boolean | number;
  /** Background blur of the left panel, in px. Defaults to 0. */
  frost?: number;
  /** Liquid effect of the left panel and of the selected day. Defaults to `true`. */
  liquid?: boolean;
  /** Glass layer of the card. The lens on the selected day uses the next one. */
  layer?: number;
  /** `auto` puts the panels side by side from 768 px. `stacked` keeps a 340 px column, without the reminders. */
  layout?: "auto" | "stacked";
  /** Shows the next two events under the month. Defaults to `true`. */
  showUpcoming?: boolean;
  /** Locale of the dates. Defaults to `en-US`. */
  locale?: string;
  className?: string;
};

const CELL_W = 38;
const CELL_H = 34;
const HEAD_H = 22;
const LENS_W = CELL_W - 4;
const LENS_H = CELL_H - 2;
const SLAB_FROST = 14;
const SLAB_LENS = 0.5;
const EASE = "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/** Dark gradients for the calendar side, to the right (side by side) and downward (stacked). */
const NIGHT_RIGHT = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAACCAYAAAC3zQLZAAAARUlEQVR42u2QSQ4AIAgDQaz8/8deG4I+QDvJpJzYHEhrcEp2FKM4SVDCzBblzTzUq/RAI88Pymh298Z6vxBPM/QCIf5lA5alAQVTXLGSAAAAAElFTkSuQmCC";
const NIGHT_DOWN = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAEACAYAAACZCaebAAAAVElEQVR42u3RQQ7AIAgEwMWC2P9/2Et7WiE+YD1NhJCwWEQCAAa+x3AAVmMQHoITgjB/ZP2zLvASmlLTw5OzxqzBKzvlw9FxvHY+SnM4QRAEQRCO2As4A1vOjIYBAAAAAElFTkSuQmCC";

/** Stable references, so the defaults do not break memoization. */
const NO_EVENTS: Record<string, PlannerEvent> = {};
const NO_REMINDERS: PlannerReminder[] = [];

function dateFormats(locale: string) {
  const weekdayNarrow = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  return {
    title: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }),
    month: new Intl.DateTimeFormat(locale, { month: "long" }),
    monthShort: new Intl.DateTimeFormat(locale, { month: "short" }),
    weekday: new Intl.DateTimeFormat(locale, { weekday: "long" }),
    day: new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }),
    numeric: new Intl.DateTimeFormat(locale, { month: "numeric", day: "numeric" }),
    relative: new Intl.RelativeTimeFormat(locale, { numeric: "auto" }),
    // January 1, 2024 is a Monday.
    weekdays: Array.from({ length: 7 }, (_, i) => weekdayNarrow.format(new Date(2024, 0, 1 + i))),
  };
}

const keyOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function dateOf(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Uses UTC so a daylight saving change does not shift the count. */
const daysBetween = (from: Date, to: Date) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000);

/**
 * A calendar card with the selected day and reminders on one side, and the month and next events on the
 * other. Weeks start on Monday, and the calendar side stays dark on a light page.
 *
 * @example
 * <PlannerCard
 *   defaultMonth={new Date(2026, 11)}
 *   events={{ "2026-12-18": { color: "#2fd3a5", title: "Launch day", time: "09:00", end: "10:00" } }}
 *   reminders={[{ id: "venue", title: "Book the venue", note: "Before Friday" }]}
 * />
 */
export function PlannerCard({
  defaultMonth,
  defaultSelected,
  events = NO_EVENTS,
  reminders = NO_REMINDERS,
  onSelect,
  onReminderChange,
  tint = "clear",
  lens = 1,
  frost = 0,
  liquid = true,
  layer,
  layout = "auto",
  showUpcoming = true,
  locale = "en-US",
  className,
}: PlannerCardProps) {
  const split = layout === "auto";
  const [month, setMonth] = useState(() => new Date(defaultMonth.getFullYear(), defaultMonth.getMonth(), 1));
  const [selected, setSelected] = useState(() => defaultSelected ?? new Date(defaultMonth.getFullYear(), defaultMonth.getMonth(), 1));
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const format = useMemo(() => dateFormats(locale), [locale]);

  const year = month.getFullYear();
  const index = month.getMonth();
  const lead = (new Date(year, index, 1).getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const weeks = Math.ceil((lead + days) / 7);
  const inMonth = selected.getFullYear() === year && selected.getMonth() === index;
  const cell = lead + selected.getDate() - 1;
  const shift = (step: number) => setMonth(new Date(year, index + step, 1));

  const selectedKey = keyOf(selected);
  const isDone = (reminder: PlannerReminder) => ticked[reminder.id] ?? Boolean(reminder.done);
  const todo = reminders.filter((reminder) => !isDone(reminder)).length;
  const dayEvents = events[selectedKey] ? 1 : 0;
  const upcoming = Object.keys(events)
    .filter((key) => key >= selectedKey)
    .sort()
    .slice(0, 2)
    .map((key) => ({ key, date: dateOf(key), event: events[key] }));

  const relative = (date: Date) => {
    const span = daysBetween(selected, date);
    const text = span < 14 ? format.relative.format(span, "day") : span < 60 ? format.relative.format(Math.round(span / 7), "week") : format.relative.format(Math.round(span / 30), "month");
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  };

  return (
    <Glass
      as="article"
      tint={tint}
      frost={SLAB_FROST}
      lens={SLAB_LENS}
      layer={layer}
      aria-label={`Calendar, ${format.title.format(month)}`}
      className={cn("flex flex-col rounded-[40px]", split ? "w-full max-w-[600px] md:w-[600px] md:flex-row" : "w-[340px] max-w-full", className)}
    >
      <Glass
        tint={tint}
        lens={lens}
        frost={frost}
        liquid={liquid}
        layer={layer}
        className={cn("m-3 flex flex-col gap-5 rounded-[28px] p-5 light:text-ink", split && "md:mr-0 md:w-[236px] md:shrink-0")}
      >
        <div className={cn("flex items-end justify-between gap-4", split && "md:flex-col md:items-start md:justify-start md:gap-5")}>
          <div>
            <p className="type-meta tracking-[0.12em] uppercase light:text-ink/72">
              {format.monthShort.format(selected)} · {selected.getFullYear()}
            </p>
            <p className="num-dot mt-2 text-[60px] leading-[0.85]">{selected.getDate()}</p>
            <p className="type-serif mt-1.5 text-[22px] leading-7 text-white/80 light:text-ink/75">{format.weekday.format(selected)}</p>
          </div>
          <ul className="flex flex-col gap-1.5 text-[13px] text-white/80 light:text-ink/80">
            <li className="flex items-center gap-2">
              <CalendarDays size={14} strokeWidth={1.6} aria-hidden="true" />
              {dayEvents} {dayEvents === 1 ? "event" : "events"}
            </li>
            {reminders.length ? (
              <li className="flex items-center gap-2">
                <ListTodo size={14} strokeWidth={1.6} aria-hidden="true" />
                {todo} {todo === 1 ? "to-do" : "to-dos"}
              </li>
            ) : null}
          </ul>
        </div>
        {split && reminders.length ? (
          <div className="hidden flex-col gap-2.5 md:flex">
            <p className="text-[13px] font-medium">Reminders</p>
            <ul className="flex flex-col gap-2.5">
              {reminders.map((reminder) => {
                const done = isDone(reminder);
                return (
                  <li key={reminder.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      onClick={() => {
                        setTicked((current) => ({ ...current, [reminder.id]: !done }));
                        onReminderChange?.(reminder.id, !done);
                      }}
                      className="flex w-full items-start gap-2.5 text-left"
                    >
                      {done ? (
                        <CircleCheck size={16} strokeWidth={1.5} aria-hidden="true" className="mt-px shrink-0" />
                      ) : (
                        <Circle size={16} strokeWidth={1.5} aria-hidden="true" className="mt-px shrink-0 text-white/70 light:text-ink/72" />
                      )}
                      <span className="flex min-w-0 flex-col">
                        <span className={cn("truncate text-[13px] leading-[18px] transition-colors", done && "text-white/55 line-through light:text-ink/60")}>{reminder.title}</span>
                        {reminder.note ? <span className="type-meta truncate light:text-ink/80">{reminder.note}</span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </Glass>

      <div className={cn("relative m-px flex flex-1 flex-col px-5 pt-9 pb-5 text-white", split && "md:py-6 md:pr-6 md:pl-12")}>
        <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-[-1px] -top-6 bottom-[-1px]", split && "md:hidden")}>
          <GlassImage src={NIGHT_DOWN} theme="dark" alt="" width={2} height={256} className="size-full rounded-[40px]" />
        </div>
        {split ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-[-1px] right-[-1px] -left-7 hidden md:block">
            <GlassImage src={NIGHT_RIGHT} theme="dark" alt="" width={256} height={2} className="size-full rounded-[40px]" />
          </div>
        ) : null}
        <header className="relative flex items-center justify-between" style={{ width: CELL_W * 7 }}>
          <p className="text-[15px] tracking-[-0.01em]">
            {format.month.format(month)} <span className="text-white/55">{year}</span>
          </p>
          <div className="-mr-1.5 flex">
            <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="grid size-7 place-items-center rounded-full text-white/55 transition-colors hover:text-white">
              <ChevronLeft size={16} strokeWidth={1.75} />
            </button>
            <button type="button" aria-label="Next month" onClick={() => shift(1)} className="grid size-7 place-items-center rounded-full text-white/55 transition-colors hover:text-white">
              <ChevronRight size={16} strokeWidth={1.75} />
            </button>
          </div>
        </header>

        <div className="relative mt-3" style={{ width: CELL_W * 7, height: HEAD_H + CELL_H * weeks }}>
          {/* No CSS background or shadow: they would not follow the shape of the glass. */}
          <Glass
            lens
            liquid={liquid}
            tint="light"
            layer={(layer ?? 0) + 1}
            bezel={6}
            aria-hidden="true"
            className={cn("absolute top-0 left-0 rounded-full transition-[transform,opacity]", EASE, !inMonth && "opacity-0")}
            style={{
              width: LENS_W,
              height: LENS_H,
              transform: `translate(${(cell % 7) * CELL_W + (CELL_W - LENS_W) / 2}px, ${HEAD_H + Math.floor(cell / 7) * CELL_H + (CELL_H - LENS_H) / 2}px)`,
            }}
          />
          <div className="relative grid" style={{ gridTemplateColumns: `repeat(7, ${CELL_W}px)`, gridTemplateRows: `${HEAD_H}px`, gridAutoRows: `${CELL_H}px` }}>
            {format.weekdays.map((day, i) => (
              <span key={i} aria-hidden="true" className="grid place-items-center type-meta">
                {day}
              </span>
            ))}
            {Array.from({ length: weeks * 7 }, (_, i) => new Date(year, index, i - lead + 1)).map((day, i) => {
              if (day.getMonth() !== index) {
                return (
                  <span key={i} aria-hidden="true" className="grid place-items-center text-[13px] text-white/22 tabular-nums">
                    {day.getDate()}
                  </span>
                );
              }
              const isSelected = inMonth && day.getDate() === selected.getDate();
              const dot = events[keyOf(day)];
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={format.day.format(day)}
                  onClick={() => {
                    setSelected(day);
                    onSelect?.(day);
                  }}
                  className={cn("relative grid place-items-center text-[13px] tabular-nums transition-colors", EASE, isSelected ? "font-medium text-white" : "text-white/88 hover:text-white")}
                >
                  {day.getDate()}
                  {dot ? <span className="absolute bottom-[3px] size-1 rounded-full" style={{ background: dot.color }} /> : null}
                </button>
              );
            })}
          </div>
        </div>

        {showUpcoming ? (
          <div className="relative mt-auto flex flex-col pt-4" style={{ width: CELL_W * 7 }}>
            {upcoming.length ? (
              upcoming.map(({ key, date, event }, i) => (
                <div key={key} className={cn("flex flex-col gap-1.5 py-3", i > 0 && "border-t border-white/10")}>
                  <p className="flex items-baseline gap-2">
                    <span className={cn("text-[15px] font-medium tabular-nums", i === 0 ? "text-glass-accent" : "text-white")}>{format.numeric.format(date)}</span>
                    <span className="type-meta">{relative(date)}</span>
                  </p>
                  <p className="flex items-center gap-2 text-[14px] leading-5">
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: event.color }} />
                    <span className="truncate">{event.title}</span>
                  </p>
                  {event.time ? (
                    <p className="type-meta flex items-center gap-2">
                      <Clock size={12} strokeWidth={1.6} aria-hidden="true" />
                      {event.end ? `${event.time} – ${event.end}` : event.time}
                    </p>
                ) : null}
              </div>
            ))
          ) : (
            <div className="flex flex-col gap-1 py-3">
              <p className="type-serif text-[19px] text-white/80">Nothing planned</p>
              <p className="type-meta">The rest of the month is clear.</p>
            </div>
          )}
        </div>
        ) : null}
      </div>
    </Glass>
  );
}
