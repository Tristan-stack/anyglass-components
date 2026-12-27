import { Glass } from "@anyglass/react";
import { cn } from "@/lib/utils";

type AvatarProps = {
  /** One or two letters. */
  initials: string;
  /** `highlight` is a milky glass, meant for the current user. */
  tone?: "glass" | "highlight";
  /** `sm`: 28 px (default). `md`: 36 px. `lg`: 48 px. */
  size?: "sm" | "md" | "lg";
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  className?: string;
};

const SIZES = {
  sm: "size-7 text-[10px]",
  md: "size-9 text-[12px]",
  lg: "size-12 text-[15px]",
} as const;

/** A round glass badge with initials. */
export function Avatar({ initials, tone = "glass", size = "sm", frost, lens, className }: AvatarProps) {
  return (
    <Glass
      as="span"
      tint={tone === "highlight" ? "light" : "clear"}
      frost={frost}
      lens={lens}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full tracking-[0.02em]",
        SIZES[size],
        tone === "highlight" ? "text-white light:text-ink" : "text-white/88 light:text-ink/80",
        className,
      )}
    >
      {initials}
    </Glass>
  );
}
