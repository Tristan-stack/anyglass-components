"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { Minus, Plus } from "lucide-react";
import { Glass, GlassMerge, useGlassMode, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type NumberFieldProps = {
  /** Shown next to the field and read by screen readers. */
  label: string;
  /** `top` (default), `side` for a full-width row, `hidden` for screen readers only. */
  labelPosition?: "top" | "side" | "hidden";
  /** Help text under the field, or under the label with `side`. */
  hint?: string;
  value?: number;
  /** Initial value when uncontrolled. Defaults to `min`. */
  defaultValue?: number;
  /** Called on each step, and when a typed number is confirmed. */
  onValueChange?: (value: number) => void;
  /** 0 by default. The minus button merges into the field there. */
  min?: number;
  /** No limit by default. The plus button merges into the field there. */
  max?: number;
  /** 1 by default. Typed numbers are rounded to the nearest step. */
  step?: number;
  /** Formats the value: `(value) => value + " kg"`. The digits are set larger than the text. */
  format?: (value: number) => string;
  /** Form field name, submitted as a plain number. */
  name?: string;
  disabled?: boolean;
  /** `md`: 48 px, the height of a `TextField` (default). `lg`: 64 px. */
  size?: "md" | "lg";
  /** Glass tint. Defaults to `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 6. */
  frost?: number;
  /** Magnifies and bends what is behind the field and its buttons. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  id?: string;
  "aria-describedby"?: string;
  className?: string;
};

const WORDS = { less: "Decrease", more: "Increase", lowest: "minimum", highest: "maximum" };

const SIZES = {
  md: { tall: 48, drop: 40, gap: 9, icon: 16, field: "min-w-18 px-5", figures: "num-thin text-[20px] leading-6", words: "text-[14px] [word-spacing:0.15em]", typed: "num-thin text-[20px]" },
  lg: { tall: 64, drop: 52, gap: 11, icon: 18, field: "min-w-30 px-7", figures: "num-dot text-[34px] leading-10", words: "text-[15px]", typed: "num-dot text-[34px]" },
};
const NECK = 0.55;

/** Hold to repeat, in ms: first delay, then slowest and fastest interval. */
const WAIT = 420;
const SLOW = 150;
const FAST = 45;
/** Repeats before the value moves ten steps at a time. */
const LONG = 24;
/** px */
const SLOP = 5;

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const RING = "shadow-[inset_0_0_0_1px_rgb(255_255_255/0.6)] light:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.55)]";

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
/** Removes floating point noise: 0.1 + 0.2 gives 0.3. */
const tidy = (value: number) => Number(value.toPrecision(12));
const decimals = (value: number) => {
  const [figures, power = "0"] = String(value).split("e");
  return clamp((figures.split(".")[1]?.length ?? 0) - Number(power), 0, 12);
};

/** Accepts "12.5", "12,5" and "1 200". With `whole`, "$1,200" and "1.200" are both 1200. */
function parse(text: string, whole: boolean): number | null {
  const figures = text.replace(/[−–]/g, "-").replace(/[^\d.,-]/g, "");
  const grouped = whole || /[.,].*[.,]/.test(figures) ? /[.,](?=\d{3}(?!\d))/g : /(?!)/g;
  const value = Number.parseFloat(figures.replace(grouped, "").replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

function cut(text: string): [before: string, figures: string, after: string] {
  const [, before = "", figures = "", after = ""] = text.match(/^([^\d]*?)([-−]?\d(?:[\d.,:\s]*\d)?)(.*)$/) ?? [];
  return figures ? [before, figures, after] : ["", "", text];
}

/**
 * A number input between two glass buttons, which merge into it at `min` and `max`.
 * Hold a button to repeat, drag the number sideways, or click it to type.
 *
 * @example
 * <NumberField label="Guests" min={1} max={8} value={guests} onValueChange={setGuests} />
 */
export function NumberField({
  label,
  labelPosition = "top",
  hint,
  value: controlled,
  defaultValue,
  onValueChange,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  format,
  name,
  disabled = false,
  size = "md",
  tint = "light",
  frost = 6,
  lens,
  layer,
  id,
  "aria-describedby": describedBy,
  className,
}: NumberFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const mode = useGlassMode();
  const input = useRef<HTMLInputElement>(null);

  const base = Number.isFinite(min) ? min : 0;
  const first = defaultValue ?? clamp(base, min, max);
  const [internal, setInternal] = useState(first);
  const value = clamp(controlled ?? internal, min, max);
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [last, setLast] = useState({ value, way: 0 });
  if (last.value !== value) setLast({ value, way: Math.sign(value - last.value) });

  const places = Math.max(decimals(step), decimals(base));
  const write = format ?? ((number: number) => number.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places }));
  const atMin = value <= min;
  const atMax = value >= max;

  const now = useRef(value);
  useEffect(() => {
    now.current = value;
  }, [value]);
  const [touched, setTouched] = useState(false);

  const change = (next: number) => {
    const to = clamp(tidy(next), min, max);
    setTouched(true);
    setDraft(null);
    if (to === now.current) return;
    now.current = to;
    setInternal(to);
    onValueChange?.(to);
  };
  const stepped = (from: number, by: number) => {
    const at = tidy((from - base) / step);
    return base + ((by > 0 ? Math.floor(at) : Math.ceil(at)) + by) * step;
  };
  const go = (by: number) => change(stepped(now.current, by));
  const typed = () => {
    const number = draft === null ? null : parse(draft, Number.isInteger(step) && Number.isInteger(base));
    return number === null ? null : clamp(base + Math.round((number - base) / step) * step, min, max);
  };
  const keep = () => {
    const number = typed();
    if (number === null) setDraft(null);
    else change(number);
  };

  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const reset = () => {
      setInternal(first);
      setDraft(null);
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [first]);

  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });
  const held = useRef<{ timer: ReturnType<typeof setTimeout> | undefined; repeated: boolean }>({ timer: undefined, repeated: false });
  useEffect(() => {
    const { current } = held;
    const stop = () => clearTimeout(current.timer);
    // On the window: a button that gets disabled while pressed receives no pointerup.
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
    addEventListener("blur", stop);
    return () => {
      stop();
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
      removeEventListener("blur", stop);
    };
  }, [disabled]);
  const press = (way: 1 | -1) => (event: PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    clearTimeout(held.current.timer);
    held.current.repeated = false;
    if (event.button !== 0 || disabled) return;
    now.current = value;
    if (draft !== null) keep();
    let count = 0;
    const again = () => {
      const limit = way > 0 ? max : min;
      const left = Math.abs(limit - now.current) / step;
      held.current.repeated = true;
      latest.current(way * (count > LONG && left > 50 ? 10 : 1));
      count++;
      if (now.current !== limit) held.current.timer = setTimeout(again, Math.max(FAST, SLOW * 0.9 ** count));
    };
    held.current.timer = setTimeout(again, WAIT);
  };
  const click = (way: 1 | -1) => (event: MouseEvent<HTMLButtonElement>) => {
    // Skips the click that ends a long press. Clicks from a screen reader have a `detail` of 0.
    if (event.detail > 0 && held.current.repeated) return;
    const start = typed() ?? value;
    const next = clamp(tidy(stepped(start, way)), min, max);
    // The button is about to be disabled, which would drop the focus.
    if (next === (way > 0 ? max : min) && document.activeElement === event.currentTarget) input.current?.focus();
    now.current = value;
    change(next);
  };

  const hand = useRef<{ id: number; x: number; from: number; pace: number; moving: boolean } | null>(null);
  const dragged = useRef(false);
  const down = (event: PointerEvent<HTMLDivElement>) => {
    dragged.current = false;
    if (disabled || event.button !== 0 || draft !== null || hand.current) return;
    event.stopPropagation();
    const steps = (max - min) / step;
    hand.current = { id: event.pointerId, x: event.clientX, from: value, pace: Number.isFinite(steps) ? clamp(260 / steps, 3, 14) : 10, moving: false };
    now.current = value;
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const grip = hand.current;
    if (grip?.id !== event.pointerId) return;
    const way = event.clientX - grip.x;
    if (!grip.moving) {
      if (Math.abs(way) < SLOP) return;
      grip.moving = true;
      grip.x += Math.sign(way) * SLOP;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const by = Math.trunc((event.clientX - grip.x) / grip.pace);
    const to = by === 0 ? grip.from : stepped(grip.from, by);
    change(to);
    if (to < min || to > max) Object.assign(grip, { x: event.clientX, from: clamp(to, min, max) });
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (hand.current?.id !== event.pointerId) return;
    dragged.current = hand.current.moving;
    hand.current = null;
  };
  const type = () => {
    if (disabled || draft !== null || dragged.current) return;
    setDraft(String(value));
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Enter") return keep();
    if (event.key === "Escape") {
      if (draft === null) return;
      event.stopPropagation();
      return setDraft(null);
    }
    if (draft === null && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return setDraft(String(value));
    const by = { ArrowUp: event.shiftKey ? 10 : 1, ArrowDown: event.shiftKey ? -10 : -1, PageUp: 10, PageDown: -10 }[event.key];
    const end = draft === null ? { Home: min, End: max }[event.key] : undefined;
    if (by === undefined && !Number.isFinite(end ?? Number.NaN)) return;
    event.preventDefault();
    now.current = value;
    change(by === undefined ? end! : stepped(typed() ?? value, by));
  };

  useLayoutEffect(() => {
    if (focused && draft === null) input.current?.select();
  }, [focused, draft, value]);

  const limit = atMin ? WORDS.lowest : atMax ? WORDS.highest : "";
  const said = !touched || draft !== null ? "" : focused ? limit : [`${label}: ${write(value)}`, limit].filter(Boolean).join(", ");
  const [heard, setHeard] = useState("");
  useEffect(() => {
    const wait = setTimeout(() => setHeard(said), 500);
    return () => clearTimeout(wait);
  }, [said]);

  const look = SIZES[size];
  const shown = write(value);
  const [before, figures, after] = cut(shown);
  const top = Number.isFinite(max) ? max : base + 99 * step;
  const bottom = Number.isFinite(min) ? min : -99 * step;
  const widest = [...new Set([bottom, stepped(bottom, 1), stepped(top, -1), top, value].map((number) => write(clamp(tidy(number), min, max))))];
  const quiet = cn(look.words, "whitespace-pre text-white/88 light:text-ink/90");
  const typing = draft !== null;

  const drop = (way: 1 | -1) => {
    const melted = way > 0 ? atMax : atMin;
    const Icon = way > 0 ? Plus : Minus;
    const travel = -way * (look.gap + look.drop / 2 + look.tall / 2);
    return (
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled || melted}
        aria-label={`${way > 0 ? WORDS.more : WORDS.less} ${label}`}
        aria-controls={fieldId}
        onPointerDown={press(way)}
        onMouseDown={(event) => event.preventDefault()}
        onContextMenu={(event) => event.preventDefault()}
        onClick={click(way)}
        className="relative shrink-0 touch-manipulation rounded-full outline-none [-webkit-touch-callout:none] enabled:cursor-pointer [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-0.5 [@media(pointer:coarse)]:after:-inset-y-1.5"
        style={{ width: look.drop, height: look.drop }}
      >
        <Glass
          as="span"
          liquid
          tint={tint}
          frost={frost}
          lens={lens}
          layer={layer}
          aria-hidden="true"
          className={cn("absolute inset-0 rounded-full motion-reduce:!transition-none", mode !== "gl" && "bg-white/14 light:bg-ink/6")}
          style={{
            transform: melted ? `translateX(${travel}px)` : "none",
            opacity: melted ? 0 : disabled ? 0.4 : 1,
            transition: `transform 320ms ${EASE}, opacity ${melted ? "120ms ease-out 180ms" : "80ms ease-out"}`,
          }}
        />
        <span aria-hidden="true" className={cn("absolute inset-0 grid place-items-center text-white transition-opacity duration-300 light:text-ink", (melted || disabled) && "opacity-30")}>
          <Icon size={look.icon} strokeWidth={1.6} />
        </span>
      </button>
    );
  };

  const words = labelPosition === "hidden" ? null : (
    <label htmlFor={fieldId} className={labelPosition === "side" ? "text-[15px] leading-5 text-white light:text-ink" : "type-label px-1 light:text-ink/90"}>
      {label}
    </label>
  );
  const help = hint ? (
    <p id={hintId} className={labelPosition === "side" ? "text-[13px] leading-[18px] text-white/74 light:text-ink/80" : "px-1 text-[12px] leading-4 text-white/80 light:text-ink/90"}>
      {hint}
    </p>
  ) : null;

  return (
    <div className={cn(labelPosition === "side" ? "flex w-full flex-wrap items-center gap-x-3 gap-y-2" : "flex w-fit max-w-full flex-col gap-2", className)}>
      {labelPosition === "side" ? (
        <div className="flex flex-1 basis-20 flex-col gap-0.5">
          {words}
          {help}
        </div>
      ) : (
        words
      )}
      <div className="flex shrink-0 items-center select-none" style={{ gap: look.gap }}>
        <GlassMerge distance={look.gap / NECK}>
          {drop(-1)}
          <div
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={release}
            onPointerCancel={release}
            onMouseDown={(event) => {
              if (!typing) event.preventDefault();
            }}
            onClick={type}
            className={cn("relative grid touch-pan-y place-items-center", look.field, disabled ? "cursor-default" : typing ? "cursor-text" : "cursor-ew-resize")}
            style={{ height: look.tall }}
          >
            <Glass
              aria-hidden="true"
              tint={tint}
              frost={frost}
              lens={lens}
              layer={layer}
              className={cn("absolute inset-0 rounded-full", disabled && "opacity-40", mode !== "gl" && "bg-white/14 light:bg-ink/6")}
            />
            <span aria-hidden="true" className={cn("pointer-events-none absolute inset-[3px] rounded-full transition-opacity duration-200", RING, focused ? "opacity-100" : "opacity-0")} />
            {widest.map((text) => {
              const parts = cut(text);
              return (
                <span key={text} aria-hidden="true" className="invisible col-start-1 row-start-1 flex items-baseline whitespace-pre">
                  <span className={look.words}>{parts[0]}</span>
                  <span className={look.figures}>{parts[1]}</span>
                  <span className={look.words}>{parts[2]}</span>
                </span>
              );
            })}
            <span
              aria-hidden="true"
              className={cn("pointer-events-none relative col-start-1 row-start-1 flex items-baseline text-white light:text-ink", typing && "invisible", disabled && "opacity-40")}
            >
              <span className={quiet}>{before}</span>
              <span className={cn("flex whitespace-pre", look.figures)}>
                {[...figures].map((figure, i) => (
                  // Keyed from the right, so the units keep their key when a digit is added.
                  <Figure key={figures.length - i} figure={figure} way={last.way} />
                ))}
              </span>
              <span className={quiet}>{after}</span>
            </span>
            <input
              ref={input}
              id={fieldId}
              type="text"
              // The decimal keypad of iOS has no minus sign.
              inputMode={min < 0 ? "text" : "decimal"}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              role="spinbutton"
              aria-label={labelPosition === "hidden" ? label : undefined}
              aria-valuenow={value}
              aria-valuemin={Number.isFinite(min) ? min : undefined}
              aria-valuemax={Number.isFinite(max) ? max : undefined}
              aria-valuetext={shown}
              aria-describedby={[describedBy, hintId].filter(Boolean).join(" ") || undefined}
              disabled={disabled}
              value={draft ?? String(value)}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false);
                keep();
              }}
              onKeyDown={onKeyDown}
              className={cn(
                "absolute inset-0 w-full rounded-full bg-transparent px-3 text-center outline-none select-text [cursor:inherit]",
                look.typed,
                typing ? "text-white selection:bg-white/25 light:text-ink light:selection:bg-ink/15" : "text-transparent caret-transparent selection:bg-transparent selection:text-transparent",
              )}
            />
          </div>
          {drop(1)}
        </GlassMerge>
        {name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
        <span role="status" className="sr-only">
          {heard}
        </span>
      </div>
      {labelPosition === "side" ? null : help}
    </div>
  );
}

function Figure({ figure, way }: { figure: string; way: number }) {
  const [turn, setTurn] = useState({ now: figure, before: "", way });
  if (turn.now !== figure) setTurn({ now: figure, before: turn.now, way });
  const entering = useRef<HTMLSpanElement>(null);
  const leaving = useRef<HTMLSpanElement>(null);
  const since = useRef(0);

  useLayoutEffect(() => {
    if (turn.way === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const clock = performance.now();
    const timing = { duration: clock - since.current < 170 ? 110 : 280, easing: EASE };
    since.current = clock;
    const runs = [
      entering.current?.animate([{ transform: `translateY(${turn.way * 40}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], timing),
      leaving.current?.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${turn.way * -40}%)`, opacity: 0 }], timing),
    ];
    return () => runs.forEach((run) => run?.cancel());
  }, [turn]);

  return (
    <span className="relative inline-block">
      <span ref={entering} className="inline-block">
        {figure}
      </span>
      <span ref={leaving} className="absolute inset-0 opacity-0">
        {turn.before}
      </span>
    </span>
  );
}
