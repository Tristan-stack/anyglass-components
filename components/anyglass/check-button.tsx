"use client";

import { Check } from "lucide-react";
import { Glass } from "@anyglass/react";
import { cn } from "@/lib/utils";

type CheckButtonProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Read by screen readers. */
  label: string;
  /** Background blur of the checked glass, in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends what is behind the checked glass. `true` or a strength. */
  lens?: boolean | number;
  /** `false` keeps the edge of the checked glass still under the pointer. */
  liquid?: boolean;
  className?: string;
};

// 40 px touch area around the 28 px circle.
const SHAPE = "relative inline-flex size-7 shrink-0 items-center justify-center rounded-full before:absolute before:-inset-1.5 before:content-['']";

/** A round 28 px checkbox: a dashed ring, then milky glass once checked. */
export function CheckButton({ checked, onChange, label, frost, lens, liquid = true, className }: CheckButtonProps) {
  if (checked) {
    return (
      <Glass
        as="button"
        type="button"
        tint="light"
        frost={frost}
        lens={lens}
        liquid={liquid}
        aria-pressed="true"
        aria-label={label}
        onClick={() => onChange(false)}
        className={cn(SHAPE, "text-white light:text-ink", className)}
      >
        <Check size={14} strokeWidth={2} aria-hidden="true" />
      </Glass>
    );
  }
  return (
    <button
      type="button"
      aria-pressed="false"
      aria-label={label}
      onClick={() => onChange(true)}
      className={cn(
        SHAPE,
        "border border-dashed border-white/40 text-transparent transition-colors hover:border-white/70 light:border-ink/30 light:hover:border-ink/55",
        className,
      )}
    >
      <Check size={14} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
