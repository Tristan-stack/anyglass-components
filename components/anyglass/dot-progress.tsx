import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type DotProgressProps = {
  /** From 0 to 1. */
  value: number;
  /** Accessible name. */
  label: string;
  className?: string;
};

const DOTS = (color: string): CSSProperties => ({
  backgroundImage: `radial-gradient(circle, ${color} 1.5px, transparent 1.9px)`,
  backgroundSize: "7px 4px",
  backgroundRepeat: "repeat-x",
  // Keeps the filled dots aligned with the track, whatever the padding.
  backgroundOrigin: "content-box",
  backgroundClip: "content-box",
});

/** A dotted progress bar. The fill stops on a whole dot where CSS `round()` is supported. */
export function DotProgress({ value, label, className }: DotProgressProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 1000) / 10;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn(
        "relative h-1 w-full [--dot-fill:#ffffff] [--dot-track:rgb(255_255_255/0.26)] light:[--dot-fill:#050507] light:[--dot-track:rgb(5_5_7/0.16)]",
        className,
      )}
      style={DOTS("var(--dot-track)")}
    >
      <div className="h-1 w-(--fill) supports-[width:round(down,10%,7px)]:w-[round(down,var(--fill),7px)]" style={{ "--fill": `${percent}%`, ...DOTS("var(--dot-fill)") } as CSSProperties} />
    </div>
  );
}
