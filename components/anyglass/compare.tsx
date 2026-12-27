"use client";

import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { Glass, GlassImage, GlassMerge, useGlassMode, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type CompareImage = ComponentProps<typeof GlassImage> & { src: string; alt: string };

type CompareProps = {
  /** Left or top version: image props, or an element the engine draws, such as `GlassVideo`. */
  before: CompareImage | ReactNode;
  /** Right or bottom version. Use the same framing as `before`. */
  after: CompareImage | ReactNode;
  /** `"Before"` by default, `null` to hide it. */
  beforeLabel?: string | null;
  /** `"After"` by default, `null` to hide it. */
  afterLabel?: string | null;
  /** Position of the seam, from 0 to 100 (controlled). */
  value?: number;
  /** Initial position when uncontrolled. Defaults to 50. */
  defaultValue?: number;
  /** Called while the seam moves, with a value from 0 to 100 rounded to one decimal. */
  onValueChange?: (value: number) => void;
  /** Direction the seam moves in. Defaults to `horizontal`. */
  orientation?: "horizontal" | "vertical";
  /** CSS aspect ratio of the frame. Defaults to `"3 / 2"`. */
  aspectRatio?: string | number;
  disabled?: boolean;
  /** Read by screen readers. Defaults to `"Before and after"`. */
  label?: string;
  /** Tint of the seam and its handle. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur of the seam, in px. Defaults to 0. */
  frost?: number;
  /** How much the seam bends the images. Defaults to 1. */
  lens?: number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  className?: string;
};

/** px */
const SEAM = 18;
const DROP = 52;
/** Weak lens on a wide rim: a strong one would misalign the images near the ends of a tall seam. */
const FLAT = 0.25;
const INSET = DROP / 2 + 8;
const STEP = 2;
const PAGE = 10;
/** ms */
const JOIN = 300;
const EASE = "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

const clamp = (value: number) => Math.min(Math.max(value, 0), 100);
const rounded = (value: number) => Math.round(value * 10) / 10;

function Side({ children: side }: { children: CompareImage | ReactNode }) {
  if (typeof side !== "object" || side === null || !("src" in side)) return side;
  return <GlassImage draggable={false} {...side} className={cn("absolute inset-0 size-full object-cover", side.className)} />;
}

/**
 * A before/after slider for two images or videos, split by a glass seam. Drag, tap or use the arrow keys.
 *
 * @example
 * <Compare before={{ src: "/raw.jpg", alt: "The raw photo" }} after={{ src: "/graded.jpg", alt: "The same photo, graded" }} />
 */
export function Compare({
  before,
  after,
  beforeLabel = "Before",
  afterLabel = "After",
  value: controlled,
  defaultValue = 50,
  onValueChange,
  orientation = "horizontal",
  aspectRatio = "3 / 2",
  disabled = false,
  label = "Before and after",
  tint,
  frost = 0,
  lens = 1,
  layer = 0,
  className,
}: CompareProps) {
  const mode = useGlassMode();
  const vertical = orientation === "vertical";
  const [internal, setInternal] = useState(() => clamp(defaultValue));
  const value = controlled === undefined ? internal : clamp(controlled);
  const [held, setHeld] = useState<number | null>(null);
  const seam = held ?? value;
  const [byHand, setByHand] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: number; x: number; y: number; grip: number; to: number; gap: number; since: number; tick: number; moving: boolean; scrolls: boolean } | null>(null);
  const told = useRef(rounded(value));

  const change = (next: number) => {
    setInternal(next);
    if (rounded(next) === told.current) return;
    told.current = rounded(next);
    onValueChange?.(rounded(next));
  };
  useEffect(() => {
    told.current = rounded(value);
  }, [value]);
  useEffect(() => () => cancelAnimationFrame(grab.current?.tick ?? 0), []);

  const reached = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return 100 * (vertical ? (event.clientY - box.top) / Math.max(box.height, 1) : (event.clientX - box.left) / Math.max(box.width, 1));
  };
  function follow() {
    const hand = grab.current;
    if (!hand) return;
    const left = 1 - Math.min((performance.now() - hand.since) / JOIN, 1);
    const next = clamp(hand.to + hand.gap * left ** 4);
    hand.tick = left > 0 ? requestAnimationFrame(follow) : 0;
    setHeld(next);
    change(next);
  }
  const hold = (event: PointerEvent<HTMLElement>) => {
    const hand = grab.current;
    if (!hand) return;
    hand.moving = true;
    setByHand(true);
    hand.to = clamp(reached(event) + hand.grip);
    hand.gap = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : seam - hand.to;
    hand.since = performance.now();
    drop.current?.focus({ preventScroll: true });
    follow();
  };

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0 || grab.current) return;
    event.stopPropagation();
    // The press would take the focus away from the handle.
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const onDrop = drop.current?.contains(event.target as Node) ?? false;
    const touch = event.pointerType === "touch";
    grab.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      grip: onDrop ? seam - reached(event) : 0,
      to: seam,
      gap: 0,
      since: 0,
      tick: 0,
      moving: false,
      scrolls: touch && vertical && !onDrop,
    };
    // On touch, wait for a move along the axis: the finger may be scrolling the page.
    if (!touch) hold(event);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    if (hand?.id !== event.pointerId) return;
    if (!hand.moving) {
      const [x, y] = [Math.abs(event.clientX - hand.x), Math.abs(event.clientY - hand.y)];
      if (!hand.scrolls && (vertical ? y > x : x > y)) hold(event);
      return;
    }
    hand.to = clamp(reached(event) + hand.grip);
    if (!hand.tick) follow();
  };
  const release = () => {
    cancelAnimationFrame(grab.current?.tick ?? 0);
    grab.current = null;
    setHeld(null);
  };
  // Read from the event: a quick swipe can end before the state updates.
  const end = (event: PointerEvent<HTMLDivElement>) => {
    const hand = grab.current;
    if (hand?.id !== event.pointerId) return;
    release();
    if (hand.moving || Math.hypot(event.clientX - hand.x, event.clientY - hand.y) < 10) change(clamp(reached(event) + hand.grip));
  };
  const cancel = (event: PointerEvent<HTMLDivElement>) => {
    if (grab.current?.id === event.pointerId) release();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (disabled) return;
    const step = event.shiftKey ? PAGE : STEP;
    const to = {
      ArrowRight: value + step,
      ArrowLeft: value - step,
      ArrowUp: value + (vertical ? -step : step),
      ArrowDown: value + (vertical ? step : -step),
      PageUp: value + (vertical ? -PAGE : PAGE),
      PageDown: value + (vertical ? PAGE : -PAGE),
      Home: 0,
      End: 100,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setByHand(false);
    change(clamp(to));
  };

  const shift = (by: string) => ({ transform: vertical ? `translateY(${by})` : `translateX(${by})` });
  const moving = cn("absolute inset-0 transition-transform", held === null ? EASE : "duration-0");
  const [Back, Forth] = vertical ? [ChevronUp, ChevronDown] : [ChevronLeft, ChevronRight];
  // Flattened near the sides, where a strong lens would show what is outside the frame.
  const flat = Math.min(seam / 7, (100 - seam) / 7, 1) ** 2;
  const part = Math.round(seam);
  const names = [beforeLabel || "Before", afterLabel || "After"];

  return (
    <div
      ref={frame}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={cancel}
      className={cn(
        "relative isolate w-full touch-pan-y overflow-hidden rounded-[28px] select-none",
        disabled ? "cursor-default" : held === null ? (vertical ? "cursor-ns-resize" : "cursor-ew-resize") : "cursor-grabbing",
        className,
      )}
      style={{ aspectRatio }}
    >
      {/* Window and content slide by opposite amounts, so only the cut moves. The 1px overlap hides the joint. */}
      <div className={cn(moving, "overflow-hidden")} style={shift(`calc(${seam - 100}% + 1px)`)}>
        <div className={moving} style={shift(`calc(${100 - seam}% - 1px)`)}>
          <Side>{before}</Side>
        </div>
      </div>
      <div className={cn(moving, "overflow-hidden")} style={shift(`${seam}%`)}>
        <div className={moving} style={shift(`${-seam}%`)}>
          <Side>{after}</Side>
        </div>
      </div>

      <Tag side="before" vertical={vertical} seam={seam} layer={layer}>
        {beforeLabel}
      </Tag>
      <Tag side="after" vertical={vertical} seam={seam} layer={layer}>
        {afterLabel}
      </Tag>

      <GlassMerge distance={26}>
        <div
          className={cn(moving, "pointer-events-none")}
          style={shift(`calc(${seam}% - max(0px, ${SEAM / 2}px - ${seam}%) + max(0px, ${SEAM / 2}px - ${100 - seam}%))`)}
        >
          <Glass
            lens={lens * FLAT * flat}
            bezel={26}
            tint={tint}
            frost={frost}
            layer={layer}
            aria-hidden="true"
            className={cn("absolute rounded-full", vertical ? "-inset-x-8 top-0 -translate-y-1/2" : "-inset-y-8 left-0 -translate-x-1/2", disabled && "opacity-40")}
            style={vertical ? { height: SEAM } : { width: SEAM }}
          />
        </div>
        <div className={cn(moving, "pointer-events-none")} style={shift(`clamp(${INSET}px, ${seam}%, calc(100% - ${INSET}px))`)}>
          <Glass
            ref={drop}
            lens={lens}
            bezel={6}
            liquid
            tint={tint}
            frost={frost}
            layer={layer}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-disabled={disabled || undefined}
            aria-orientation={orientation}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={part}
            aria-valuetext={`${names[0]} ${part}%, ${names[1]} ${100 - part}%`}
            onKeyDown={onKeyDown}
            onBlur={() => setByHand(false)}
            className={cn(
              "pointer-events-auto absolute flex items-center justify-center gap-2 rounded-full text-white outline-none",
              "[&_svg]:[filter:drop-shadow(0_0_1px_rgb(5_5_7/0.8))_drop-shadow(0_0_3px_rgb(5_5_7/0.45))]",
              !byHand && "focus-visible:ring-2 focus-visible:ring-white/70",
              vertical ? "top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 touch-none flex-col gap-1.5" : "top-1/2 left-0 -translate-x-1/2 -translate-y-1/2",
              mode !== "gl" && "bg-white/14",
              disabled && "opacity-40",
            )}
            style={{ width: DROP, height: DROP }}
          >
            <Back size={15} strokeWidth={1.75} aria-hidden="true" />
            <Forth size={15} strokeWidth={1.75} aria-hidden="true" />
          </Glass>
        </div>
      </GlassMerge>
    </div>
  );
}

function Tag({ side, vertical, seam, layer, children }: { side: "before" | "after"; vertical: boolean; seam: number; layer: number; children?: string | null }) {
  const mode = useGlassMode();
  const tag = useRef<HTMLDivElement>(null);
  const [reach, setReach] = useState(side === "before" ? 0 : 100);

  useEffect(() => {
    const el = tag.current;
    const box = el?.offsetParent as HTMLElement | null | undefined;
    if (!el || !box) return;
    const measure = () => {
      const [from, size, whole] = vertical ? [el.offsetTop, el.offsetHeight, box.clientHeight] : [el.offsetLeft, el.offsetWidth, box.clientWidth];
      setReach((100 * (side === "before" ? from + size + SEAM : from - SEAM)) / Math.max(whole, 1));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(box);
    return () => observer.disconnect();
  }, [side, vertical, children]);

  if (!children) return null;
  const covered = side === "before" ? seam < reach : seam > reach;
  return (
    <Glass
      ref={tag}
      tint="dark"
      frost={10}
      layer={layer}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute flex h-6 items-center rounded-full px-2.5 text-[12px] whitespace-nowrap text-white transition-opacity duration-200 motion-reduce:transition-none",
        side === "before" ? (vertical ? "top-3 left-3" : "bottom-3 left-3") : vertical ? "bottom-3 left-3" : "right-3 bottom-3",
        mode === "gl" ? "bg-ink/30" : "bg-ink/60",
        covered && "opacity-0",
      )}
    >
      {children}
    </Glass>
  );
}
