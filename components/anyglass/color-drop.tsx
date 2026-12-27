"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Aura, Glass, GlassImage, GlassLight, useGlassMode } from "@anyglass/react";
import { cn } from "@/lib/utils";

type ColorDropProps = {
  /** Name for screen readers, for example `"Accent color"`. */
  label: string;
  /** Controlled value, a hex color of the palette. */
  value?: string;
  /** Initial color in hex, rounded to the closest one of the palette. */
  defaultValue?: string;
  onValueChange?: (color: string) => void;
  /** Displays the hex value under the field. Defaults to `true`. */
  showValue?: boolean;
  /** Lens strength. Defaults to 1.2. */
  lens?: number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  className?: string;
};

const COLUMNS = 15;
const ROWS = 7;
const CELL = 20;
const DOT = 4.6;
const DROP = 60;
const WIDTH = COLUMNS * CELL;
const HEIGHT = ROWS * CELL;

/** OKLCH to linear sRGB. */
function rgb(l: number, c: number, h: number): number[] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
}

/** Reduces the chroma until the color fits in sRGB. */
function hex(l: number, h: number, chroma: number): string {
  let c = chroma;
  let color = rgb(l, c, h);
  while (c > 0 && color.some((v) => v < -0.0005 || v > 1.0005)) color = rgb(l, (c = Math.max(0, c - 0.005)), h);
  return `#${color
    .map((v) => Math.min(Math.max(v, 0), 1))
    .map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

const COLORS = Array.from({ length: COLUMNS * ROWS }, (_, i) => {
  const column = i % COLUMNS;
  const row = Math.floor(i / COLUMNS);
  const l = 0.93 - row * 0.095;
  return column === 0 ? hex(1 - row * 0.145, 0, 0) : hex(l, 12 + (column - 1) * (360 / (COLUMNS - 1)), 0.05 + 0.11 * Math.sin((Math.PI * (row + 0.6)) / ROWS));
});

/** An image, so the engine can refract it. Three times its size to stay sharp in the lens. */
const FIELD = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * 3}" height="${HEIGHT * 3}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${COLORS.map(
    (color, i) => `<circle cx="${((i % COLUMNS) + 0.5) * CELL}" cy="${(Math.floor(i / COLUMNS) + 0.5) * CELL}" r="${DOT}" fill="${color}"/>`,
  ).join("")}</svg>`,
)}`;

const channels = (color: string) => {
  const digits = color.replace("#", "");
  const full = digits.length < 6 ? [...digits].map((digit) => digit + digit).join("") : digits;
  return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16) || 0);
};

function closest(color: string): number {
  const exact = COLORS.indexOf(color.toLowerCase());
  if (exact >= 0) return exact;
  const wanted = channels(color);
  const far = COLORS.map((candidate) => channels(candidate).reduce((sum, v, i) => sum + (v - wanted[i]) ** 2, 0));
  return far.indexOf(Math.min(...far));
}

const clamp = (value: number, high: number) => Math.min(Math.max(value, 0), high);

/**
 * A color picker with a glass drop that moves over a grid of dots, by pointer or arrow keys.
 *
 * @example
 * <ColorDrop label="Accent color" value={accent} onValueChange={setAccent} />
 */
export function ColorDrop({ label, value, defaultValue = "#ff7a9c", onValueChange, showValue = true, lens = 1.2, layer = 0, className }: ColorDropProps) {
  const mode = useGlassMode();
  const [internal, setInternal] = useState(() => closest(value ?? defaultValue));
  const at = value === undefined ? internal : closest(value);
  const [held, setHeld] = useState<[number, number] | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const hand = useRef(0);
  const color = COLORS[at];
  const [x, y] = held ?? [((at % COLUMNS) + 0.5) * CELL, (Math.floor(at / COLUMNS) + 0.5) * CELL];

  const choose = (column: number, row: number) => {
    const next = clamp(row, ROWS - 1) * COLUMNS + clamp(column, COLUMNS - 1);
    if (next === at) return;
    setInternal(next);
    onValueChange?.(COLORS[next]);
  };
  const follow = (event: PointerEvent<HTMLElement>) => {
    const box = field.current?.getBoundingClientRect();
    if (!box) return;
    // Converted to field px, since the page can be scaled or zoomed.
    const px = clamp(((event.clientX - box.left) / box.width) * WIDTH, WIDTH);
    const py = clamp(((event.clientY - box.top) / box.height) * HEIGHT, HEIGHT);
    choose(Math.floor(px / CELL), Math.floor(py / CELL));
    return [px, py] as [number, number];
  };
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    hand.current = event.pointerId;
    follow(event);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== hand.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const to = follow(event);
    if (to) setHeld(to);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === hand.current) setHeld(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step) return;
    event.preventDefault();
    choose((at % COLUMNS) + step[0], Math.floor(at / COLUMNS) + step[1]);
  };

  return (
    <div className={cn("flex w-[300px] flex-col gap-3", className)}>
      <div
        ref={field}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        className={cn("relative touch-none select-none", held ? "cursor-grabbing" : "cursor-pointer")}
        style={{ width: WIDTH, height: HEIGHT }}
      >
        <GlassImage src={FIELD} alt="" width={WIDTH} height={HEIGHT} draggable={false} className="pointer-events-none absolute inset-0 size-full" />
        <Glass
          lens={lens}
          bezel={DROP * 0.24}
          liquid
          layer={layer}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-roledescription="color field"
          aria-valuemin={0}
          aria-valuemax={COLORS.length - 1}
          aria-valuenow={at}
          aria-valuetext={color}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute top-0 left-0 rounded-full outline-none focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.5)] light:focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.35)]",
            held ? "cursor-grabbing" : "cursor-grab transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            mode === "gl" && "shadow-none",
          )}
          style={{ width: DROP, height: DROP, transform: `translate(${x - DROP / 2}px, ${y - DROP / 2}px)` }}
        >
          <GlassLight>
            <Aura color={color} spread={1} blur={6} className="inset-[-22%] opacity-45" />
          </GlassLight>
        </Glass>
      </div>
      {showValue ? (
        <p aria-hidden="true" className="flex items-center gap-2.5 text-white light:text-ink">
          <span className="size-3 rounded-full transition-colors duration-200" style={{ background: color }} />
          <span className="num-dot text-[17px] leading-none">{color}</span>
        </p>
      ) : null}
    </div>
  );
}
