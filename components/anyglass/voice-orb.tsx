"use client";

import type { CSSProperties } from "react";
import { Aura, Glass, GlassContent, GlassLight, useGlassTheme } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type VoiceOrbState = "idle" | "listening" | "thinking" | "speaking";

type VoiceOrbProps = {
  state?: VoiceOrbState;
  /** Voice level from 0 to 1, used while listening or speaking. */
  level?: number;
  /** Diameter of the sphere in px, without the dots around it. Defaults to 168. */
  size?: number;
  /** Colors of the light inside the sphere. */
  colors?: readonly [string, string, string];
  /** Name for screen readers, followed by the state. */
  label?: string;
  /** Glass layer. Defaults to 0 (in the page). From 10 up, the dots float with the sphere. */
  layer?: number;
  className?: string;
};

const PINK_SKY = ["#ff9f78", "#ff7aa8", "#9d8cff"] as const;

const CELLS = 25;
const FIELD = 1.72;

const DOTS = (() => {
  const dots: Array<{ x: number; y: number; r: number; o: number }> = [];
  for (let row = 0; row < CELLS; row++) {
    for (let column = 0; column < CELLS; column++) {
      const x = column + (row % 2 ? 0.75 : 0.25);
      const y = row + 0.5;
      const away = Math.hypot(x - CELLS / 2, y - CELLS / 2) / (CELLS / 2);
      if (away > 0.98) continue;
      const near = 1 - Math.max(0, away - 0.42) / 0.56;
      dots.push({ x: Math.round(x * 100) / 100, y, r: Math.round((0.06 + 0.13 * near) * 1000) / 1000, o: Math.round(near * near * 100) / 100 });
    }
  }
  return dots;
})();

const REST: Record<VoiceOrbState, { light: number; field: number; opacity: number }> = {
  idle: { light: 0.86, field: 0.86, opacity: 0.34 },
  listening: { light: 0.94, field: 0.92, opacity: 0.62 },
  thinking: { light: 0.9, field: 0.84, opacity: 0.44 },
  speaking: { light: 0.98, field: 0.94, opacity: 0.72 },
};
const SAYS: Record<VoiceOrbState, string> = { idle: "ready", listening: "listening", thinking: "thinking", speaking: "speaking" };

/**
 * A glass sphere for a voice interface, with a light and a field of dots that react to the voice level.
 *
 * @example
 * <VoiceOrb state="listening" level={0.6} />
 */
export function VoiceOrb({ state = "idle", level = 0, size = 168, colors = PINK_SKY, label = "Assistant", layer = 0, className }: VoiceOrbProps) {
  // The engine copies the dots with their color, so they need a new copy when the theme changes.
  const theme = useGlassTheme();
  const heard = state === "listening" || state === "speaking" ? Math.min(Math.max(level, 0), 1) : 0;
  const rest = REST[state];
  const floats = layer >= 10;
  const vars = {
    width: size,
    height: size,
    "--light": rest.light + heard * 0.42,
    "--field": rest.field + heard * 0.16,
    "--dots": Math.min(rest.opacity + heard * 0.3, 1),
  } as CSSProperties;

  return (
    <div role="img" aria-label={`${label}, ${SAYS[state]}`} className={cn("relative shrink-0", className)} style={vars}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 scale-(--field) transition-[scale] duration-300 ease-out motion-reduce:transition-none"
        style={{ width: size * FIELD, height: size * FIELD, marginLeft: (-size * FIELD) / 2, marginTop: (-size * FIELD) / 2 }}
      >
        <GlassContent
          key={theme}
          layer={floats ? layer : -1}
          className="block size-full text-white opacity-(--dots) transition-opacity duration-500 ease-out motion-reduce:transition-none light:text-ink"
        >
          <svg width="100%" height="100%" viewBox={`0 0 ${CELLS} ${CELLS}`} fill="currentColor">
            {DOTS.map((dot) => (
              <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r={dot.r} opacity={dot.o} />
            ))}
          </svg>
        </GlassContent>
      </div>
      <Glass lens={0.55} bezel={size * 0.19} frost={1.2} layer={floats ? layer + 1 : layer} aria-hidden="true" className="absolute inset-0 rounded-full">
        <GlassLight>
          <span className={cn("absolute inset-0", state === "thinking" && "animate-[spin_2.4s_cubic-bezier(0.45,0,0.35,1)_infinite] motion-reduce:animate-none")}>
            <span className="absolute inset-0 origin-bottom scale-(--light) transition-[scale] duration-200 ease-out motion-reduce:transition-none">
              <Aura color={colors[0]} spread={0.7} blur={size * 0.1} drift="glide" className="bottom-[-40%] left-[-20%] h-[78%] w-[78%]" />
              <Aura color={colors[1]} spread={0.7} blur={size * 0.1} drift="wander" className="right-[-22%] bottom-[-38%] h-[78%] w-[82%]" />
              <Aura color={colors[2]} spread={0.66} blur={size * 0.11} drift="breathe" className="bottom-[2%] left-[20%] h-[46%] w-[60%]" />
            </span>
          </span>
        </GlassLight>
      </Glass>
    </div>
  );
}
