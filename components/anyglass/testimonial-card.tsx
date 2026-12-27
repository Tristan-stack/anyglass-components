import type { ReactNode } from "react";
import { Aura, Glass, GlassLight, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type TestimonialCardProps = {
  /** Without quotation marks. The card adds the opening one. */
  quote: ReactNode;
  name: string;
  /** Role or company, under the name. */
  role?: string;
  /** Image URL. */
  avatar?: string;
  /** Color of the light inside the card. */
  light?: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 4. */
  frost?: number;
  layer?: number;
  className?: string;
};

/**
 * A testimonial in a glass card with a wide refracting rim.
 *
 * @example
 * <TestimonialCard
 *   quote="We plan the whole week in ten minutes now."
 *   name="Mia Laurent"
 *   role="Design lead, Northwind"
 *   avatar="/avatar.jpg"
 * />
 */
export function TestimonialCard({ quote, name, role, avatar, light = "rgb(255 120 160 / 0.8)", tint = "clear", lens, frost, layer, className }: TestimonialCardProps) {
  return (
    <Glass as="figure" tint={tint} lens={lens} frost={frost ?? 4} bezel={30} layer={layer} className={cn("relative flex w-[420px] max-w-full flex-col gap-6 rounded-[44px] p-8", className)}>
      <GlassLight>
        <Aura color={light} spread={0.7} drift="breathe" className="-top-[110px] -right-[70px] h-[240px] w-[270px]" />
      </GlassLight>
      <blockquote className="relative flex flex-col">
        <span aria-hidden="true" className="type-serif -mb-5 h-12 text-[64px] leading-none text-white/40 light:text-ink/30">
          “
        </span>
        <p className="type-serif text-[24px] leading-[1.28] tracking-normal text-white light:text-ink">{quote}</p>
      </blockquote>
      <figcaption className="mt-auto flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {avatar ? <img src={avatar} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" /> : null}
        <div className="min-w-0">
          <p className="truncate text-[14px] text-white light:text-ink">{name}</p>
          {role ? <p className="type-meta truncate light:text-ink/72">{role}</p> : null}
        </div>
      </figcaption>
    </Glass>
  );
}
