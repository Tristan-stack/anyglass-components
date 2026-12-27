"use client";

import { useId, type ComponentPropsWithoutRef } from "react";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type AmountFieldProps = {
  label: string;
  /** Symbol shown before the amount. */
  currency: string;
  hint?: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  className?: string;
} & Omit<ComponentPropsWithoutRef<"input">, "className" | "type" | "inputMode">;

/**
 * An amount field with large figures and a currency symbol. Opens the number pad on phones.
 *
 * @example
 * <AmountField label="Amount" currency="$" value={amount} onChange={…} />
 */
export function AmountField({ label, currency, hint, tint, frost, lens, className, id, ...input }: AmountFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={fieldId} className="type-label px-1 light:text-ink/90">
        {label}
      </label>
      <Glass
        tint={tint}
        frost={frost}
        lens={lens}
        className="flex h-[68px] items-baseline gap-1.5 rounded-[24px] px-5 pt-3.5 transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.32)] light:focus-within:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.24)]"
      >
        <span className="num-thin text-[24px] text-white/56 light:text-ink/60">{currency}</span>
        <input
          id={fieldId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          {...input}
          aria-describedby={[input["aria-describedby"], hintId].filter(Boolean).join(" ") || undefined}
          className="num-thin w-full min-w-0 bg-transparent text-[36px] leading-10 text-white outline-none placeholder:text-white/40 light:text-ink light:placeholder:text-ink/45"
        />
      </Glass>
      {hint ? (
        <p id={hintId} className="type-meta px-1 text-white/80 light:text-ink/90">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
