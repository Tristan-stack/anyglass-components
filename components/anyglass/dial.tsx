"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Aura, Glass, GlassLight, GlassMerge, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type DialProps = {
  /** Shown under the value and used as the accessible name. */
  label: string;
  value?: number;
  /** Defaults to `min`. */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** `min`, `max` and `step` default to 0, 100 and 1. */
  min?: number;
  max?: number;
  step?: number;
  /** Shown after the value: `"%"`, `"°"`. */
  unit?: string;
  /** Diameter in px, dots included. Defaults to 220. */
  size?: number;
  /** Color of the light inside the knob. */
  light?: string;
  disabled?: boolean;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 6. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  className?: string;
};

/** Length of the arc, in degrees. */
const SPAN = 270;
const START = -SPAN / 2;
/** Overshoot tracked past each end, in degrees. Half of the gap. */
const SLACK = (360 - SPAN) / 2;

const COUNT = 41;
const DOTS = Array.from({ length: COUNT }, (_, i) => {
  const angle = ((START + (SPAN * i) / (COUNT - 1)) * Math.PI) / 180;
  const round = (value: number) => Math.round(value * 100) / 100;
  return { x: round(100 + 96.5 * Math.sin(angle)), y: round(100 - 96.5 * Math.cos(angle)) };
});

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/**
 * A rotary slider for a level, a temperature or a volume.
 *
 * @example
 * <Dial label="Focus" unit="%" value={focus} onValueChange={setFocus} />
 */
export function Dial({
  label,
  value: controlled,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  unit,
  size = 220,
  light = "rgb(255 150 118 / 0.8)",
  disabled = false,
  tint,
  frost = 6,
  lens,
  layer,
  className,
}: DialProps) {
  const root = useRef<HTMLDivElement>(null);
  const [internal, setInternal] = useState(defaultValue ?? min);
  const [held, setHeld] = useState<number | null>(null);
  const hand = useRef({ id: 0, angle: 0, turned: 0 });
  const value = clamp(controlled ?? internal, min, max);
  const part = held === null ? (value - min) / (max - min || 1) : clamp(held / SPAN, 0, 1);

  const set = (next: number) => {
    // `toFixed` removes floating point noise such as 0.30000000000000004.
    const stepped = Number(clamp(min + Math.round((next - min) / step) * step, min, max).toFixed(6));
    if (stepped === value) return;
    setInternal(stepped);
    onValueChange?.(stepped);
  };
  const turnTo = (degrees: number) => {
    hand.current.turned = degrees;
    setHeld(degrees);
    set(min + clamp(degrees / SPAN, 0, 1) * (max - min));
  };

  const pointer = (knob: HTMLElement, at: { clientX: number; clientY: number }) => {
    const box = knob.getBoundingClientRect();
    const x = at.clientX - box.left - box.width / 2;
    const y = at.clientY - box.top - box.height / 2;
    return { angle: (Math.atan2(x, -y) * 180) / Math.PI, away: Math.hypot(x, y) / (box.width / 2) };
  };
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const { angle, away } = pointer(event.currentTarget, event);
    hand.current = { id: event.pointerId, angle, turned: part * SPAN };
    if (away < 0.74) setHeld(part * SPAN);
    else turnTo(clamp(angle - START, 0, SPAN));
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (held === null || disabled || event.pointerId !== hand.current.id) return;
    // The angle needs every coalesced point: a fast turn can cover 180 degrees in one frame.
    const path = event.nativeEvent.getCoalescedEvents?.() ?? [];
    let turned = hand.current.turned;
    for (const at of path.length > 0 ? path : [event]) {
      const { angle } = pointer(event.currentTarget, at);
      // Shortest signed difference, because the angle jumps from 180 to -180 at the bottom.
      const by = ((angle - hand.current.angle + 540) % 360) - 180;
      hand.current.angle = angle;
      turned = clamp(turned + by, -SLACK, SPAN + SLACK);
    }
    turnTo(turned);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === hand.current.id) setHeld(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const next = {
      ArrowUp: value + step,
      ArrowRight: value + step,
      ArrowDown: value - step,
      ArrowLeft: value - step,
      PageUp: value + step * 10,
      PageDown: value - step * 10,
      Home: min,
      End: max,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    set(next);
  };

  const angle = START + part * SPAN;
  const eased = held === null ? "duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" : "duration-0";
  const around: CSSProperties = { rotate: `${angle}deg` };
  const upright: CSSProperties = { rotate: `${-angle}deg` };
  const knob = size * 0.68;
  const drop = size * 0.135;
  // Set on each glass, because the opacity of a parent is not applied to it.
  const faded = disabled && "opacity-40";

  return (
    <div
      ref={root}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value}${unit ?? ""}`}
      aria-disabled={disabled || undefined}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative shrink-0 touch-none rounded-full outline-none select-none",
        disabled ? "cursor-not-allowed" : held === null ? "cursor-grab" : "cursor-grabbing",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg aria-hidden="true" viewBox="0 0 200 200" fill="currentColor" className={cn("absolute inset-0 size-full text-white light:text-ink", faded)}>
        {DOTS.map((dot, i) => {
          const lit = clamp(part * (COUNT - 1) - i + 1, 0, 1);
          return <circle key={i} cx={dot.x} cy={dot.y} r={1.6} opacity={Math.round((0.2 + 0.72 * lit) * 100) / 100} />;
        })}
      </svg>
      <GlassMerge distance={size * 0.1}>
        <Glass
          tint={tint}
          frost={frost}
          lens={lens}
          layer={layer}
          bezel={size * 0.09}
          aria-hidden="true"
          className={cn(
            "absolute top-1/2 left-1/2 flex flex-col items-center justify-center rounded-full text-white group-focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.45)] light:text-ink light:group-focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.3)]",
            faded,
          )}
          style={{ width: knob, height: knob, marginLeft: -knob / 2, marginTop: -knob / 2 }}
        >
          <GlassLight>
            <span className={cn("absolute inset-0 transition-[rotate]", eased)} style={around}>
              <span className="absolute top-[-22%] left-1/2 size-[96%] -translate-x-1/2">
                <span className={cn("block size-full transition-[rotate]", eased)} style={upright}>
                  <Aura color={light} spread={0.7} blur={size * 0.09} className="inset-0" style={{ opacity: 0.4 + 0.6 * part }} />
                </span>
              </span>
            </span>
          </GlassLight>
          <span className="flex items-baseline gap-0.5">
            <span className="num-dot leading-none" style={{ fontSize: size * 0.2 }}>
              {value}
            </span>
            {unit ? <span className="text-[13px] text-white/74 light:text-ink/65">{unit}</span> : null}
          </span>
          <span className="type-label mt-1 light:text-ink/65">{label}</span>
        </Glass>
        <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 transition-[rotate]", eased)} style={around}>
          <div className="absolute left-1/2" style={{ width: drop, height: drop, marginLeft: -drop / 2, top: (size - knob) / 2 - drop * 0.64 }}>
            <Glass
              tint={tint}
              frost={frost}
              lens={lens}
              layer={layer}
              liquid={false}
              className={cn("size-full rounded-full transition-[rotate]", eased, faded)}
              style={upright}
            />
          </div>
        </div>
      </GlassMerge>
    </div>
  );
}
