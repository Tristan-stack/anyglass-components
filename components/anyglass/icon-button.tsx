import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Glass, GlassLink } from "@anyglass/react";
import { cn } from "@/lib/utils";

type IconButtonBase = {
  /** Read by screen readers. */
  label: string;
  /** `md`: 40 px (default). `sm`: 34 px. */
  size?: "sm" | "md";
  /** `light` is a milky glass, for the main action of a card. Defaults to `glass`. */
  tone?: "glass" | "light";
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** `false` keeps the edge still under the pointer. */
  liquid?: boolean;
  className?: string;
  /** The icon, for example `<Share size={16} strokeWidth={1.5} />` from lucide-react. */
  children: ReactNode;
};

type IconButtonAsButton = IconButtonBase & { href?: undefined } & Omit<ComponentPropsWithoutRef<"button">, keyof IconButtonBase>;
type IconButtonAsLink = IconButtonBase & { href: string } & Omit<ComponentPropsWithoutRef<"a">, keyof IconButtonBase | "href">;

export type IconButtonProps = IconButtonAsButton | IconButtonAsLink;

const SIZES = { sm: "size-[34px]", md: "size-10" } as const;

/**
 * A round glass button with a single icon. With `href`, it renders a link.
 *
 * @example
 * <IconButton label="Back" href="/"><ArrowLeft size={18} strokeWidth={1.5} /></IconButton>
 * <IconButton label="Share" onClick={share}><Share size={16} strokeWidth={1.5} /></IconButton>
 */
export function IconButton(props: IconButtonProps) {
  const { label, size = "md", tone = "glass", frost, lens, liquid = true, className, children, ...rest } = props;
  const tint = tone === "light" ? "light" : "clear";
  const common = {
    "aria-label": label,
    className: cn(
      "inline-flex shrink-0 items-center justify-center rounded-full outline-offset-2",
      SIZES[size],
      tone === "light" ? "text-white" : "text-snow",
      "light:text-ink",
      className,
    ),
    children,
  };

  if (rest.href !== undefined) {
    const link = rest as Omit<IconButtonAsLink, keyof IconButtonBase>;
    return <GlassLink {...link} tint={tint} frost={frost} lens={lens} liquid={liquid} {...common} />;
  }
  const button = rest as Omit<IconButtonAsButton, keyof IconButtonBase>;
  return <Glass as="button" type="button" {...button} tint={tint} frost={frost} lens={lens} liquid={liquid} {...common} />;
}
