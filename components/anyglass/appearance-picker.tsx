"use client";

import { useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Glass, GlassImage, GlassWorld, useGlassMode } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type Appearance = "light" | "auto" | "dark";

type AppearancePickerProps = {
  value?: Appearance;
  /** Defaults to `auto`. */
  defaultValue?: Appearance;
  onValueChange?: (value: Appearance) => void;
  /** Accessible name. Defaults to "Appearance". */
  label?: string;
  /** A daytime photo. The dark side renders a night version of it. */
  image?: string;
  /** Shown on both sides, for example a clock or a title. */
  children?: ReactNode;
  /** Visible labels of the three options, for translation. */
  names?: Record<Appearance, string>;
  /** Lens strength of the handle. Defaults to 1. */
  lens?: number;
  /** Glass layer of the handle. Defaults to 0. */
  layer?: number;
  className?: string;
};

const NAMES: Record<Appearance, string> = { light: "Light", auto: "Auto", dark: "Dark" };
/** Resting position of the handle, from 0 to 1. */
const SEAM: Record<Appearance, number> = { dark: 0, auto: 0.5, light: 1 };
const ORDER: Appearance[] = ["dark", "auto", "light"];

const WIDTH = 320;
const RADIUS = 32;
const DROP = 68;
/** px, keeps the handle inside the panel */
const INSET = 42;
const EASE = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * A light, dark or auto theme picker: drag the handle across a split preview, or pick a label.
 *
 * @example
 * <AppearancePicker image="/sky.jpg" value={appearance} onValueChange={setAppearance}>
 *   <p className="num-thin text-[40px]">9:41</p>
 * </AppearancePicker>
 */
export function AppearancePicker({ value: controlled, defaultValue = "auto", onValueChange, label = "Appearance", image, children, names = NAMES, lens = 1, layer, className }: AppearancePickerProps) {
  const mode = useGlassMode();
  const id = useId();
  const [internal, setInternal] = useState(defaultValue);
  const value = controlled ?? internal;
  const [held, setHeld] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const hand = useRef(0);
  const part = held ?? SEAM[value];
  const x = part * WIDTH;

  const choose = (next: Appearance) => {
    if (next === value) return;
    setInternal(next);
    onValueChange?.(next);
  };

  const across = (event: PointerEvent<HTMLElement>) => {
    const box = panel.current?.getBoundingClientRect();
    return box ? Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) : part;
  };
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    hand.current = event.pointerId;
    setHeld(across(event));
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (held !== null && event.pointerId === hand.current) setHeld(across(event));
  };
  // Read from the event, because a quick swipe can end before the last position is rendered.
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (held === null || event.pointerId !== hand.current) return;
    const to = across(event);
    setHeld(null);
    choose(to < 0.25 ? "dark" : to > 0.75 ? "light" : "auto");
  };

  const eased = held === null ? EASE : "duration-0";
  const night: CSSProperties = { left: x, borderRadius: `${Math.max(RADIUS - x, 0)}px ${RADIUS}px ${RADIUS}px ${Math.max(RADIUS - x, 0)}px` };
  const content = children ? <div className="absolute inset-x-0 top-6 flex justify-center">{children}</div> : null;

  return (
    <fieldset className={cn("flex w-[320px] flex-col gap-3", className)}>
      <legend className="sr-only">{label}</legend>
      <div
        ref={panel}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={(event) => event.pointerId === hand.current && setHeld(null)}
        className={cn("relative isolate h-[176px] touch-none select-none", held === null ? "cursor-grab" : "cursor-grabbing")}
      >
        {image ? <GlassImage src={image} alt="" width={WIDTH} height={176} night draggable={false} className="absolute inset-0 size-full rounded-[32px] object-cover" /> : null}
        <GlassWorld theme="light" className="absolute inset-0 rounded-[32px]">
          {content}
        </GlassWorld>
        <GlassWorld theme="dark" aria-hidden="true" className={cn("absolute inset-y-0 right-0 overflow-hidden transition-[left,border-radius]", eased)} style={night}>
          <div className="absolute inset-y-0 right-0" style={{ width: WIDTH }}>
            {content}
          </div>
        </GlassWorld>
        <Glass
          lens={lens}
          bezel={DROP * 0.42}
          frost={0.6}
          liquid
          layer={layer}
          aria-hidden="true"
          className={cn("absolute top-[66%] left-0 rounded-full transition-transform", eased, mode === "gl" && "shadow-none")}
          style={{ width: DROP, height: DROP, marginTop: -DROP / 2, transform: `translateX(${Math.min(Math.max(x, INSET), WIDTH - INSET) - DROP / 2}px)` }}
        />
      </div>
      {/* Always `ltr`, because the handle positions are physical. */}
      <div dir="ltr" className="flex justify-between text-[13px]">
        {ORDER.map((name) => (
          <label key={name} className="group w-[84px] cursor-pointer text-center">
            <input type="radio" name={id} value={name} checked={value === name} onChange={() => choose(name)} className="peer sr-only" />
            <span className="rounded-full px-2.5 py-1 text-white/62 transition-colors duration-200 group-hover:text-white peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-white/50 light:text-ink/62 light:group-hover:text-ink light:peer-checked:text-ink light:peer-focus-visible:ring-ink/35">
              {names[name]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
