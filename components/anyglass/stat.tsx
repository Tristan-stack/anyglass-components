import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatProps = {
  label?: string;
  value: ReactNode;
  /** Shown after the value: "pts", "$". */
  unit?: string;
  /** `xl` is 38 px (default), `lg` 30 px, `md` 20 px, `sm` 15 px. */
  size?: "sm" | "md" | "lg" | "xl";
  align?: "start" | "center" | "end";
  className?: string;
};

const VALUE_SIZES = {
  sm: "text-[15px] leading-5",
  md: "text-[20px] leading-6",
  lg: "text-[30px] leading-[34px]",
  xl: "text-[38px] leading-10",
} as const;

const ALIGN = { start: "items-start", center: "items-center", end: "items-end" } as const;

/** A key figure with a label, a value and an optional unit. */
export function Stat({ label, value, unit, size = "xl", align = "start", className }: StatProps) {
  return (
    <div className={cn("flex flex-col gap-1", ALIGN[align], className)}>
      {label ? <p className="type-label light:text-ink/72">{label}</p> : null}
      <p className="flex items-baseline gap-1.5">
        <span className={cn("num-thin", VALUE_SIZES[size])}>{value}</span>
        {unit ? <span className="type-meta text-white/74 light:text-ink/72">{unit}</span> : null}
      </p>
    </div>
  );
}
