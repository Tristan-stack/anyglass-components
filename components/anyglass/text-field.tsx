"use client";

import { useId, type ComponentPropsWithoutRef } from "react";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type TextFieldProps = {
  label: string;
  /** Help under the field. */
  hint?: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  className?: string;
} & Omit<ComponentPropsWithoutRef<"input">, "className">;

/**
 * A glass text field with its label. iOS zooms in on fields with text under 16 px, so keep that size.
 *
 * @example
 * <TextField label="Name" placeholder="Your name" value={name} onChange={…} />
 */
export function TextField({ label, hint, tint, frost, lens, className, id, ...input }: TextFieldProps) {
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
        className="flex h-12 items-center rounded-[18px] px-4 transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.32)] light:focus-within:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.24)]"
      >
        <input
          id={fieldId}
          {...input}
          aria-describedby={[input["aria-describedby"], hintId].filter(Boolean).join(" ") || undefined}
          className="w-full min-w-0 bg-transparent text-[16px] text-white outline-none placeholder:text-white/50 light:text-ink light:placeholder:text-ink/60"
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
