"use client";

import { Aura, Glass, GlassLight, useGlassTheme } from "@anyglass/react";
import { cn } from "@/lib/utils";

type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Read by screen readers. */
  label: string;
  /** Background blur of the track, in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** How much the thumb magnifies and bends what is behind it. Defaults to 0.6. */
  lens?: number;
  className?: string;
};

/** Deeper and wider on a light page, where a soft lime would not show. */
const LIT = {
  dark: { color: "rgb(215 255 63 / 0.85)", spread: 0.7, blur: 14 },
  light: { color: "rgb(152 194 0)", spread: 1, blur: 6 },
} as const;

const AURA = "-top-3 left-1 h-[54px] w-16 transition-opacity duration-300 motion-reduce:transition-none";

/** A 54 × 30 px glass switch, lit in the accent color when it is on. */
export function Switch({ checked, onChange, label, frost, lens = 0.6, className }: SwitchProps) {
  const theme = useGlassTheme();
  const lit = LIT[theme];
  return (
    <Glass
      as="button"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      frost={frost}
      className={cn("relative h-[30px] w-[54px] shrink-0 rounded-full", className)}
    >
      <GlassLight>
        <Aura
          color={lit.color}
          spread={lit.spread}
          blur={lit.blur}
          className={cn(AURA, checked ? "opacity-100" : "opacity-0")}
        />
        {theme === "light" ? (
          <Aura
            color="rgb(60 60 67 / 0.22)"
            spread={1}
            blur={6}
            className={cn(AURA, checked ? "opacity-0" : "opacity-100")}
          />
        ) : null}
      </GlassLight>
      {/* No CSS background or shadow: they would stay rigid while the glass stretches. */}
      <Glass
        as="span"
        liquid
        lens={lens}
        tint="light"
        aria-hidden="true"
        className={cn(
          "absolute top-[3px] left-[3px] h-6 w-[30px] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          checked ? "translate-x-[18px]" : "translate-x-0",
        )}
      />
    </Glass>
  );
}
