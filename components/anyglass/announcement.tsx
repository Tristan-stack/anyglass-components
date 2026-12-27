import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Aura, Glass, GlassLight, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type AnnouncementProps = {
  /** Makes the whole capsule a link. */
  href?: string;
  /** Small label on the left. Defaults to "New", `null` hides it. */
  badge?: ReactNode;
  children: ReactNode;
  /** Call to action on the right. Defaults to "Read more", `null` hides it. */
  cta?: ReactNode;
  /** Color of the light that drifts inside the capsule. */
  light?: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** `false` turns off the edge reaction to the pointer. */
  liquid?: boolean;
  /** Glass layer of the capsule. The badge uses the next one. */
  layer?: number;
  className?: string;
};

/**
 * A one-line glass announcement to place above a headline, with a badge and a call to action.
 *
 * @example
 * <Announcement href="/changelog">Version 2 is out</Announcement>
 */
export function Announcement({
  href,
  badge = "New",
  children,
  cta = "Read more",
  light = "rgb(165 135 255 / 0.9)",
  tint,
  frost,
  lens,
  liquid,
  layer,
  className,
}: AnnouncementProps) {
  const above = layer === undefined ? undefined : layer + 1;
  const glass = {
    tint,
    frost,
    lens,
    liquid,
    layer,
    className: cn("group relative inline-flex h-9 max-w-full items-center gap-2.5 rounded-full pr-3.5 pl-1.5 text-[13px] text-white light:text-ink", badge === null && "pl-3.5", className),
  };
  const content = (
    <>
      <GlassLight>
        <Aura color={light} spread={0.66} drift="glide" className="-top-8 left-[14%] h-[100px] w-[170px]" />
      </GlassLight>
      {badge === null ? null : (
        <Glass as="span" tint="light" layer={above} className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-glass-accent light:bg-glass-accent-deep" />
          {badge}
        </Glass>
      )}
      <span className="min-w-0 truncate">{children}</span>
      {cta === null ? null : (
        <>
          <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-white/24 light:bg-ink/16" />
          <span className="inline-flex shrink-0 items-center gap-1 text-white/74 transition-colors group-hover:text-white light:text-ink/62 light:group-hover:text-ink">
            {cta}
            <ArrowRight
              aria-hidden="true"
              size={14}
              strokeWidth={1.75}
              className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </span>
        </>
      )}
    </>
  );
  return href ? (
    <Glass as="a" href={href} {...glass}>
      {content}
    </Glass>
  ) : (
    <Glass {...glass}>{content}</Glass>
  );
}
