"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Glass, GlassContent, useGlassMode, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type WheelColumn = {
  /** Accessible name of the wheel: `"Hours"`. */
  label: string;
  options: string[];
  /** Shown next to the value: `"min"`. */
  unit?: string;
};

type WheelPickerProps = {
  /** One to four wheels. */
  columns: WheelColumn[];
  /** Accessible name of the group: `"Alarm time"`. */
  label: string;
  /** Selected index of each wheel, in controlled mode. */
  value?: number[];
  /** Initial index of each wheel. Defaults to the first values. */
  defaultValue?: number[];
  onValueChange?: (value: number[]) => void;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 14. */
  frost?: number;
  /** Lens strength. Defaults to 0.8. */
  lens?: number;
  /** Glass layer of the card. Defaults to 0. The lens uses the next one. */
  layer?: number;
  className?: string;
};

/** Row height in px, and number of rows visible on each side of the selected one. */
const ROW = 40;
const AROUND = 2;
/** px, narrow enough to keep the digits sharp */
const LENS_RIM = 5.5;
const WIDTHS = ["w-[180px]", "w-[280px]", "w-[340px]", "w-[400px]"];

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

function dress(row: HTMLElement, away: number) {
  const distance = Math.abs(away);
  row.style.opacity = String(Math.round(Math.max(0, 1 - distance * 0.4) * 1000) / 1000);
  row.style.scale = String(Math.round((1 - Math.min(distance, 3) * 0.05) * 1000) / 1000);
}

/** ms without a scroll event before the wheel is considered at rest */
const STILL = 160;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type WheelProps = { column: WheelColumn; index: number; onIndex: (index: number) => void; layer: number };

function Wheel({ column, index, onIndex, layer }: WheelProps) {
  // Used as a `key`: `GlassContent` copies the text color, so it has to remount when the theme changes.
  const theme = useGlassTheme();
  const area = useRef<HTMLDivElement>(null);
  const rows = useRef<Array<HTMLElement | null>>([]);
  const shown = useRef(index);
  const mover = useRef<"hand" | "itself" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [rests, rest] = useReducer((count: number) => count + 1, 0);
  const drag = useRef<{ y: number; top: number; scale: number; moved: boolean; last: number; at: number; speed: number } | null>(null);
  const { options } = column;
  const last = options.length - 1;

  const paint = useCallback(() => {
    const el = area.current;
    if (!el) return;
    const at = el.scrollTop / ROW;
    rows.current.forEach((row, i) => row && dress(row, i - at));
  }, []);

  const wait = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = area.current;
      if (!el || drag.current) return;
      // Browsers can drop a smooth scroll that interrupts another one.
      if (mover.current === "itself" && Math.abs(el.scrollTop - shown.current * ROW) > 1) {
        el.scrollTo({ top: shown.current * ROW, behavior: "instant" });
      }
      mover.current = null;
      el.style.removeProperty("scroll-snap-type");
      rest();
    }, STILL);
  }, []);

  const goTo = useCallback(
    (to: number, jump = false) => {
      mover.current = "itself";
      shown.current = to;
      area.current?.scrollTo({ top: to * ROW, behavior: jump || calm() ? "instant" : "smooth" });
      wait();
    },
    [wait],
  );

  // The area has no height in a hidden tab or a closed accordion, so place the wheel each time it becomes visible.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    let visible = false;
    const place = () => {
      const now = el.clientHeight > 0;
      if (now && !visible) {
        goTo(shown.current, true);
        paint();
      }
      visible = now;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(timer.current);
    };
  }, [goTo, paint]);

  // `rests` brings the wheel back when a controlled value did not change.
  useLayoutEffect(() => {
    if (shown.current !== index && mover.current !== "hand") goTo(index);
  }, [index, rests, goTo]);

  useLayoutEffect(paint, [theme, options, paint]);

  const onScroll = () => {
    const el = area.current;
    if (!el?.clientHeight) return;
    paint();
    wait();
    if (mover.current === "itself") return;
    mover.current = "hand";
    const next = clamp(Math.round(el.scrollTop / ROW), last);
    if (next === shown.current) return;
    shown.current = next;
    onIndex(next);
  };

  const turn = (to: number) => {
    const next = clamp(to, last);
    const chosen = next !== shown.current;
    goTo(next);
    if (chosen) onIndex(next);
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const el = event.currentTarget;
    const turning = mover.current === "itself";
    mover.current = null;
    if (turning) {
      el.scrollTo({ top: el.scrollTop, behavior: "instant" });
      onScroll();
    }
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    el.setPointerCapture(event.pointerId);
    const scale = el.getBoundingClientRect().height / el.offsetHeight || 1;
    drag.current = { y: event.clientY, top: el.scrollTop, scale, moved: false, last: event.clientY, at: event.timeStamp, speed: 0 };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = area.current;
    if (!d || !el) return;
    if (!d.moved && Math.abs(event.clientY - d.y) < 4) return;
    d.moved = true;
    el.style.scrollSnapType = "none";
    el.scrollTop = d.top + (d.y - event.clientY) / d.scale;
    const time = Math.max(event.timeStamp - d.at, 1);
    d.speed += ((d.last - event.clientY) / d.scale / time - d.speed) * 0.5;
    d.last = event.clientY;
    d.at = event.timeStamp;
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = area.current;
    if (!d || !el) return;
    drag.current = null;
    if (d.moved) turn(Math.round((el.scrollTop + d.speed * 160) / ROW));
    else turn(Math.floor(((event.clientY - el.getBoundingClientRect().top) / d.scale + el.scrollTop) / ROW) - AROUND);
  };
  const cancel = () => {
    if (!drag.current || !area.current) return;
    drag.current = null;
    turn(Math.round(area.current.scrollTop / ROW));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = shown.current;
    const to = { ArrowUp: from - 1, ArrowDown: from + 1, PageUp: from - 5, PageDown: from + 5, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    turn(to);
  };

  return (
    <div className="relative flex min-w-0 flex-1 items-center justify-center">
      <div
        ref={area}
        role="spinbutton"
        tabIndex={0}
        aria-label={column.label}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={`${options[index] ?? ""}${column.unit ? ` ${column.unit}` : ""}`}
        onScroll={onScroll}
        onWheel={() => {
          mover.current = null;
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onKeyDown={onKeyDown}
        className="relative w-full cursor-grab snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-[20px] outline-none select-none [scrollbar-width:none] focus-visible:ring-1 focus-visible:ring-white/40 active:cursor-grabbing light:focus-visible:ring-ink/30 [&::-webkit-scrollbar]:hidden"
        style={{ height: ROW * (AROUND * 2 + 1), paddingBlock: ROW * AROUND }}
      >
        {options.map((option, i) => (
          <div key={i} aria-hidden="true" className={cn("grid snap-center place-items-center", column.unit && "pr-7")} style={{ height: ROW }}>
            <GlassContent
              key={theme}
              ref={(node: HTMLElement | null) => {
                rows.current[i] = node;
              }}
              layer={layer}
              className="num-thin text-[21px] leading-8 whitespace-nowrap text-white light:text-ink"
              style={{ opacity: 0 }}
            >
              {option}
            </GlassContent>
          </div>
        ))}
      </div>
      {column.unit ? (
        <GlassContent key={theme} layer={layer} aria-hidden="true" className="pointer-events-none absolute left-1/2 translate-x-1 text-[13px] text-white/62 light:text-ink/62">
          {column.unit}
        </GlassContent>
      ) : null}
    </div>
  );
}

/**
 * A time, date or duration picker made of scrollable wheels under a lens. Supports touch, mouse drag and the
 * arrow keys.
 *
 * @example
 * <WheelPicker
 *   label="Alarm"
 *   columns={[
 *     { label: "Hours", options: HOURS, unit: "h" },
 *     { label: "Minutes", options: MINUTES, unit: "min" },
 *   ]}
 *   defaultValue={[7, 30]}
 *   onValueChange={([hour, minute]) => setAlarm(hour, minute)}
 * />
 */
export function WheelPicker({ columns, label, value, defaultValue, onValueChange, tint, frost = 14, lens = 0.8, layer = 0, className }: WheelPickerProps) {
  const mode = useGlassMode();
  const [internal, setInternal] = useState<number[]>(() => columns.map((_, i) => defaultValue?.[i] ?? 0));
  const current = value ?? internal;
  // Two wheels can change before the next render, so read the latest value from a ref.
  const latest = useRef(current);
  useEffect(() => {
    latest.current = current;
  });

  const set = (at: number, index: number) => {
    const next = latest.current.map((old, i) => (i === at ? index : old));
    latest.current = next;
    setInternal(next);
    onValueChange?.(next);
  };

  return (
    <Glass role="group" aria-label={label} tint={tint} frost={frost} layer={layer} className={cn("relative flex max-w-full gap-1 rounded-[34px] p-3", WIDTHS[Math.min(columns.length, WIDTHS.length) - 1], className)}>
      {columns.map((column, i) => (
        <Wheel key={column.label} column={column} index={current[i] ?? 0} onIndex={(index) => set(i, index)} layer={layer} />
      ))}
      <Glass
        lens={lens}
        bezel={LENS_RIM}
        tint="light"
        layer={layer + 1}
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-x-2.5 top-1/2 h-12 -translate-y-1/2 rounded-full", mode !== "gl" && "bg-white/12 light:bg-ink/6")}
      />
    </Glass>
  );
}
