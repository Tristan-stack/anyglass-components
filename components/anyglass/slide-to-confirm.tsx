"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Glass, GlassContent, useGlassMode, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type SlideToConfirmProps = {
  /** Shown in the track, for example `"Slide to pay"`. */
  label: string;
  /** Shown once confirmed. Defaults to `"Done"`. */
  doneLabel?: string;
  onConfirm?: () => void;
  /** Resets after this many ms. Without it, it stays confirmed. */
  resetAfter?: number;
  /** An 18 px icon in the handle, an arrow by default. */
  icon?: ReactNode;
  disabled?: boolean;
  /** Tint of the track. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur of the track, in px. Defaults to 6. */
  frost?: number;
  /** How much the handle magnifies and bends the label. Defaults to 1.1. */
  lens?: number;
  /** Glass layer of the track. Defaults to 0 (in the page). The handle uses the next one. */
  layer?: number;
  className?: string;
};

/** px, matches `size-12` and `p-1`. */
const DROP = 48;
const INSET = 4;
/** Releasing past this part of the track confirms. */
const ENOUGH = 0.9;
const STEP = 0.1;
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * A slider that confirms a sensitive action, such as a payment or a deletion.
 * Released too early, it goes back. The arrow keys move it and End confirms.
 *
 * @example
 * <SlideToConfirm label="Slide to pay" doneLabel="Paid" onConfirm={pay} />
 */
export function SlideToConfirm({
  label,
  doneLabel = "Done",
  onConfirm,
  resetAfter,
  icon,
  disabled = false,
  tint,
  frost = 6,
  lens = 1.1,
  layer = 0,
  className,
}: SlideToConfirmProps) {
  const mode = useGlassMode();
  // The engine copies the label with its color, so a theme change needs a new copy.
  const theme = useGlassTheme();
  const way = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: number; x: number; from: number; length: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done || resetAfter === undefined) return;
    const timer = setTimeout(() => {
      setDone(false);
      setProgress(0);
    }, resetAfter);
    return () => clearTimeout(timer);
  }, [done, resetAfter]);

  const confirm = () => {
    setProgress(1);
    setDone(true);
    onConfirm?.();
  };

  const start = (event: PointerEvent<HTMLElement>) => {
    if (disabled || done || event.button !== 0 || !way.current) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    // Measured on screen, like the pointer, so it works inside a scaled page.
    grab.current = { id: event.pointerId, x: event.clientX, from: progress, length: Math.max(way.current.getBoundingClientRect().width, 1) };
    setHeld(true);
  };
  const reached = (event: PointerEvent<HTMLElement>) => {
    const { x, from, length } = grab.current ?? { x: 0, from: 0, length: 1 };
    return Math.min(Math.max(from + (event.clientX - x) / length, 0), 1);
  };
  const release = (confirmed: boolean) => {
    grab.current = null;
    setHeld(false);
    if (confirmed) confirm();
    else setProgress(0);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    if (grab.current?.id === event.pointerId) setProgress(reached(event));
  };
  // Read from the event: a quick swipe can end before the state updates.
  const end = (event: PointerEvent<HTMLElement>) => {
    if (grab.current?.id === event.pointerId) release(!disabled && reached(event) >= ENOUGH);
  };
  // A canceled gesture (a call, a rotation) must never confirm.
  const cancel = (event: PointerEvent<HTMLElement>) => {
    if (grab.current?.id === event.pointerId) release(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (disabled || done) return;
    const step = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP, End: 1, Home: -1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = Math.min(Math.max(progress + step, 0), 1);
    if (next > 1 - STEP / 2) confirm();
    else setProgress(next);
  };

  const settle = held ? "duration-0" : cn("duration-400", EASE);
  return (
    <div className={cn("relative h-14 w-[300px] max-w-full select-none", className)}>
      {/* The engine reads the opacity of the glass itself and ignores its parents. */}
      <Glass tint={tint} frost={frost} layer={layer} aria-hidden="true" className={cn("absolute inset-0 rounded-full", disabled && "opacity-40")} />
      <GlassContent
        key={theme}
        layer={layer}
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 grid w-full place-items-center pl-6 text-[15px] text-white/82 transition-opacity duration-200 light:text-ink/75", disabled && "opacity-40", done && "opacity-0")}
      >
        <span>{label}</span>
      </GlassContent>
      <div
        ref={way}
        className={cn("absolute transition-transform", settle)}
        style={{ top: INSET, bottom: INSET, left: INSET, right: INSET + DROP, transform: `translateX(${done ? 0 : progress * 100}%)` }}
      >
        {/* No CSS background or shadow in WebGL: they would stay rigid while the glass stretches. */}
        <Glass
          lens={done ? lens * 0.4 : lens}
          liquid={!done}
          tint="light"
          layer={layer + 1}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          aria-disabled={disabled || undefined}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((done ? 1 : progress) * 100)}
          aria-valuetext={done ? doneLabel : `${Math.round(progress * 100)}%`}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={cancel}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute inset-y-0 left-0 grid touch-none place-items-center overflow-hidden rounded-full text-white outline-none transition-[width] light:text-ink",
            settle,
            mode === "gl" ? "shadow-none" : "bg-white/16",
            disabled ? "cursor-not-allowed opacity-40" : done ? "cursor-default" : held ? "cursor-grabbing" : "cursor-grab",
            "focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.45)] light:focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.3)]",
          )}
          style={{ width: done ? `calc(100% + ${DROP}px)` : DROP }}
        >
          {done ? (
            <span key="done" className="flex animate-fade-in items-center gap-2 text-[15px] whitespace-nowrap">
              <Check size={17} strokeWidth={1.75} aria-hidden="true" />
              {doneLabel}
            </span>
          ) : (
            <span key="icon" aria-hidden="true" className="transition-opacity duration-150" style={{ opacity: Math.max(0, 1 - progress * 9) }}>
              {icon ?? <ArrowRight size={18} strokeWidth={1.6} />}
            </span>
          )}
        </Glass>
      </div>
    </div>
  );
}
