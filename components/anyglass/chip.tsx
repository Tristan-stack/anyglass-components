import type { ReactNode } from "react";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type ChipProps = {
  children: ReactNode;
  /** A 12 to 14 px icon before the text. */
  icon?: ReactNode;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  className?: string;
};

/** A small glass capsule, 30 px high, for a filter, a tag or a status. */
export function Chip({ children, icon, tint, frost, lens, className }: ChipProps) {
  return (
    <Glass
      as="span"
      tint={tint}
      frost={frost}
      lens={lens}
      className={cn("inline-flex h-[30px] items-center gap-1.5 rounded-full px-3 font-mono text-[12px] text-snow light:text-ink/80", className)}
    >
      {icon}
      {children}
    </Glass>
  );
}
