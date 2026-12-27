"use client";

import { useState, type CSSProperties } from "react";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type SegmentOption<V extends string> = { value: V; label: string };

type SegmentedControlProps<V extends string> = {
  /** Two or three short choices. */
  options: Array<SegmentOption<V>>;
  value?: V;
  /** Initial choice, the first one by default. */
  defaultValue?: V;
  onChange?: (value: V) => void;
  /** Name of the group for screen readers, for example "Leaderboard period". */
  label: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer, in the page by default. Over another glass, use the next layer. */
  layer?: number | undefined;
  className?: string;
};

/** px, same as `gap-0.5`. */
const GAP = 2;

/** A 30 px capsule of choices, with a lens that slides to the active one. */
export function SegmentedControl<V extends string>({ options, value, defaultValue, onChange, label, tint, frost, lens, layer, className }: SegmentedControlProps<V>) {
  const [internal, setInternal] = useState<V | undefined>(defaultValue ?? options[0]?.value);
  const current = value ?? internal;
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === current),
  );
  const count = Math.max(options.length, 1);
  const indicator: CSSProperties = {
    width: `calc((100% - 6px - ${GAP * (count - 1)}px) / ${count})`,
    transform: `translateX(calc(${index} * (100% + ${GAP}px)))`,
  };

  return (
    <Glass
      role="group"
      aria-label={label}
      tint={tint}
      frost={frost}
      lens={lens}
      layer={layer}
      className={cn("relative inline-grid h-[30px] grid-flow-col auto-cols-fr gap-0.5 rounded-full p-[3px]", className)}
    >
      {/* A CSS background or shadow would not stretch with the lens. */}
      <Glass
        as="span"
        tint="light"
        liquid
        layer={layer}
        aria-hidden="true"
        className="absolute top-[3px] bottom-[3px] left-[3px] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={indicator}
      />
      {options.map((option) => {
        const active = option.value === current;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              setInternal(option.value);
              onChange?.(option.value);
            }}
            className={cn(
              "relative h-6 min-w-[61px] rounded-full px-3 text-[12px] transition-colors",
              // 44 px touch target.
              "[@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:-inset-y-2.5",
              active ? "text-white light:text-ink" : "text-white/70 hover:text-white light:text-ink/70 light:hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </Glass>
  );
}
