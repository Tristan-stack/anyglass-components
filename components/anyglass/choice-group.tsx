"use client";

import type { KeyboardEvent } from "react";
import { Glass } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type Choice<V extends string> = { value: V; label: string };

type ChoiceGroupProps<V extends string> = {
  options: Array<Choice<V>>;
  value: V | null;
  onChange: (value: V) => void;
  /** Name of the group for screen readers. */
  label: string;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** `false` turns off the edge reaction to the pointer. */
  liquid?: boolean;
  className?: string;
};

/**
 * A single choice among glass pills that wrap. One tab stop, the arrow keys change the choice.
 *
 * @example
 * <ChoiceGroup label="Mood" options={[{ value: "good", label: "Good" }, …]} value={mood} onChange={setMood} />
 */
export function ChoiceGroup<V extends string>({ options, value, onChange, label, frost, lens, liquid = true, className }: ChoiceGroupProps<V>) {
  const stop = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const pills = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const from = pills.indexOf(event.target as HTMLElement);
    if (!step || from < 0) return;
    event.preventDefault();
    const to = (from + step + pills.length) % pills.length;
    pills[to].focus();
    onChange(options[to].value);
  };

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Glass
            key={option.value}
            as="button"
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === stop ? 0 : -1}
            tint={selected ? "light" : "clear"}
            frost={frost}
            lens={lens}
            liquid={liquid}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-[34px] rounded-full px-3 text-[13px] transition-colors",
              selected ? "text-white light:text-ink" : "text-white/80 hover:text-white light:text-ink/80 light:hover:text-ink",
            )}
          >
            {option.label}
          </Glass>
        );
      })}
    </div>
  );
}
