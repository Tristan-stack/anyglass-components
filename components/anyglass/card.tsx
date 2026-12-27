import type { ComponentProps } from "react";
import { Glass, type GlassTint } from "@anyglass/react";
import { CardLight } from "@/components/anyglass/card-light";
import { cn } from "@/lib/utils";

type CardProps = ComponentProps<"div"> & {
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Index of one of the six `CardLight` presets. */
  light?: number;
};

/**
 * A glass card, composed with `CardHeader`, `CardTitle`, `CardDescription`, `CardContent` and `CardFooter`.
 *
 * @example
 * <Card light={0} className="w-80">
 *   <CardHeader><CardTitle>This week</CardTitle><CardDescription>Steps</CardDescription></CardHeader>
 *   <CardContent>+390</CardContent>
 * </Card>
 */
export function Card({ tint, lens, frost, light, className, children, ...props }: CardProps) {
  return (
    <Glass tint={tint} lens={lens} frost={frost} className={cn("relative flex flex-col gap-5 rounded-[36px] p-6", className)} {...props}>
      {light !== undefined ? <CardLight index={light} /> : null}
      {children}
    </Glass>
  );
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1", className)} {...props} />;
}

export function CardTitle({ className, ...props }: ComponentProps<"h3">) {
  return <h3 className={cn("type-title", className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("type-label light:text-ink/65", className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-3", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex items-center gap-2", className)} {...props} />;
}
