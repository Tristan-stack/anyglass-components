"use client";

import type { ComponentProps } from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { Glass } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

type SliderProps = ComponentProps<typeof SliderPrimitive.Root> & {
  /** Background blur of the track, in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Lens strength of the thumb. Defaults to 0.6. */
  lens?: number;
};

/** A glass slider built on Radix. Pass `defaultValue={[40]}`, or `[20, 80]` for a range, and an `aria-label`. */
export function Slider({ className, defaultValue, value, min = 0, max = 100, frost, lens = 0.6, "aria-label": label, "aria-labelledby": labelledBy, ...props }: SliderProps) {
  const thumbs = (value ?? defaultValue ?? [min]).length;
  const name = { "aria-label": label, "aria-labelledby": labelledBy };
  return (
    <SliderPrimitive.Root
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn("relative flex h-8 w-full touch-none items-center select-none", className)}
      {...(thumbs > 1 && { role: "group", ...name })}
      {...props}
    >
      <SliderPrimitive.Track {...asChild}>
        {/* Opacity is set on each glass, because the opacity of a parent is not applied to it. */}
        <Glass as="span" frost={frost} className="relative h-2.5 w-full grow overflow-hidden rounded-full data-[disabled]:opacity-40">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-white/80 light:bg-ink/45" />
        </Glass>
      </SliderPrimitive.Track>
      {Array.from({ length: thumbs }, (_, index) => (
        // The name goes on the thumb, which has the slider role. Radix names the two thumbs of a range itself.
        <SliderPrimitive.Thumb key={index} {...asChild} {...(thumbs === 1 && name)}>
          {/* No CSS background or shadow: they would not follow the shape of the glass. */}
          <Glass
            as="span"
            liquid
            lens={lens}
            tint="light"
            className="block h-6 w-10 rounded-full outline-none data-[disabled]:opacity-40 focus-visible:shadow-[0_0_0_3px_rgb(255_255_255/0.3)] light:focus-visible:shadow-[0_0_0_3px_rgb(5_5_7/0.18)]"
          />
        </SliderPrimitive.Thumb>
      ))}
    </SliderPrimitive.Root>
  );
}
