"use client";

import { useId, useState } from "react";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type CodeFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Defaults to 6. */
  length?: number;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends what is behind each cell. `true` or a strength. */
  lens?: boolean | number;
  className?: string;
};

/** A one-time code input in glass cells. A single hidden input receives the typing, so SMS autofill works. */
export function CodeField({ label, value, onChange, length = 6, tint, frost, lens, className }: CodeFieldProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");
  const current = Math.min(value.length, length - 1);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="type-label px-1 light:text-ink/90">
        {label}
      </label>
      <div className="relative">
        <div aria-hidden="true" className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
          {digits.map((digit, index) => (
            <Glass
              key={index}
              tint={tint}
              frost={frost}
              lens={lens}
              className={cn(
                "flex h-14 items-center justify-center rounded-[18px] num-thin text-[26px] transition-shadow",
                focused && index === current && "shadow-[inset_0_0_0_1px_rgb(255_255_255/0.4)] light:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.3)]",
              )}
            >
              {digit}
            </Glass>
          ))}
        </div>
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, length))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          inputMode="numeric"
          autoComplete="one-time-code"
          className="absolute inset-0 text-[16px] opacity-0"
        />
      </div>
    </div>
  );
}
