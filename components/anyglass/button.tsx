import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Glass, GlassLink } from "@anyglass/react";
import { cn } from "@/lib/utils";

type ButtonBase = {
  children: ReactNode;
  /** Shown after the text. 14 px with `strokeWidth={1.75}` fits best. */
  icon?: ReactNode;
  /** `primary` for the main action, `glass` for secondary ones. */
  variant?: "primary" | "glass";
  /** `sm` is 34 px high, `lg` is 50 px. */
  size?: "sm" | "lg";
  /** Only needed next to floating glass. Inside a sheet or a dialog, the button rises above it by itself. */
  layer?: number;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** `false` turns off the edge reaction to the pointer. */
  liquid?: boolean;
  className?: string;
};

type ButtonAsButton = ButtonBase & { href?: undefined } & Omit<ComponentPropsWithoutRef<"button">, keyof ButtonBase>;
type ButtonAsLink = ButtonBase & { href: string };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

const SIZES = {
  sm: "h-[34px] gap-1.5 px-3.5 text-[13px]",
  lg: "h-[50px] gap-2 px-6 text-[15px]",
} as const;

/**
 * A glass button. With `href`, it renders a link.
 *
 * @example
 * <Button href="/signup" icon={<ArrowRight size={13} strokeWidth={1.75} />}>Get started</Button>
 * <Button variant="glass" onClick={share}>Share</Button>
 */
export function Button(props: ButtonProps) {
  const { children, icon, variant = "primary", size = "sm", layer, frost, lens, liquid = true, className, ...rest } = props;
  const tint = variant === "primary" ? "light" : "clear";
  const classes = cn(
    "inline-flex shrink-0 items-center justify-center rounded-full whitespace-nowrap transition-[color,opacity] disabled:pointer-events-none disabled:opacity-40",
    SIZES[size],
    variant === "primary" ? "text-white" : "text-snow",
    "light:text-ink",
    className,
  );
  const content = (
    <>
      {children}
      {icon}
    </>
  );

  if (rest.href !== undefined) {
    return (
      <GlassLink href={rest.href} tint={tint} layer={layer} frost={frost} lens={lens} liquid={liquid} className={classes}>
        {content}
      </GlassLink>
    );
  }
  const button = rest as Omit<ButtonAsButton, keyof ButtonBase>;
  return (
    <Glass as="button" type="button" tint={tint} layer={layer} frost={frost} lens={lens} liquid={liquid} {...button} className={classes}>
      {content}
    </Glass>
  );
}
