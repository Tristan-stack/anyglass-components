"use client";

import { useEffect, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Glass, GlassContent, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type PrivacyGlassProps = {
  /** Shown above the text and used in the accessible name. */
  label: string;
  /** The hidden text, on one line. */
  children: string;
  /** `hold` (default) reveals the text while pressed, `toggle` switches it on each press. */
  reveal?: "hold" | "toggle";
  /** With `toggle`, delay in ms before the text is hidden again. */
  hideAfter?: number;
  onReveal?: () => void;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Blur that hides the text, in px. Defaults to 7. Increase it for larger text. */
  frost?: number;
  /** Lens strength once revealed. Defaults to 0.5. */
  lens?: number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  className?: string;
};

/**
 * Hides a short text under frosted glass until it is pressed, for screen readers too.
 *
 * @example
 * <PrivacyGlass label="Balance">$12,480.50</PrivacyGlass>
 */
export function PrivacyGlass({ label, children, reveal = "hold", hideAfter, onReveal, tint, frost = 7, lens = 0.5, layer, className }: PrivacyGlassProps) {
  // Used as a `key`: `GlassContent` copies the text color, so it has to remount when the theme changes.
  const theme = useGlassTheme();
  const [shown, setShown] = useState(false);
  const hold = reveal === "hold";

  useEffect(() => {
    if (!shown || hold || hideAfter === undefined) return;
    const timer = setTimeout(() => setShown(false), hideAfter);
    return () => clearTimeout(timer);
  }, [shown, hold, hideAfter]);

  const show = (next: boolean) => {
    if (next && !shown) onReveal?.();
    setShown(next);
  };
  const key = (event: KeyboardEvent, down: boolean) => {
    if (!hold || (event.key !== " " && event.key !== "Enter")) return;
    event.preventDefault();
    show(down);
  };

  return (
    <div className={cn("relative h-[76px] w-[300px] max-w-full", className)}>
      <Glass
        as="button"
        type="button"
        tint={tint}
        frost={shown ? 0 : frost}
        lens={shown ? lens : 0}
        bezel={8}
        layer={layer}
        aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        onPointerDown={hold ? (event) => event.button === 0 && show(true) : undefined}
        onPointerUp={hold ? () => show(false) : undefined}
        onPointerLeave={hold ? () => show(false) : undefined}
        onPointerCancel={hold ? () => show(false) : undefined}
        onBlur={hold ? () => show(false) : undefined}
        onKeyDown={(event) => key(event, true)}
        onKeyUp={(event) => key(event, false)}
        // Assistive technologies send a click without pointer events (`detail` is 0), so toggle instead of hold.
        onClick={(event) => (!hold || event.detail === 0) && show(!shown)}
        className="absolute inset-0 touch-manipulation rounded-[24px] text-white outline-none select-none focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.45)] light:text-ink light:focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.3)]"
      >
        <span className="absolute top-3.5 left-5 text-[12px] leading-4 text-white/74 light:text-ink/65">{label}</span>
        <span aria-hidden="true" className="absolute top-1/2 right-5 -translate-y-1/2 text-white/74 light:text-ink/65">
          {shown ? <EyeOff size={17} strokeWidth={1.5} /> : <Eye size={17} strokeWidth={1.5} />}
        </span>
      </Glass>
      <GlassContent
        key={theme}
        layer={-1}
        aria-hidden={!shown}
        className={cn(
          "num-thin pointer-events-none absolute bottom-3 left-5 [&[data-glass-drawn]]:left-(--under-lens) text-[22px] leading-7 whitespace-nowrap text-white select-none light:text-ink",
          // CSS fallback while the text is not rendered in WebGL.
          !shown && "[&:not([data-glass-drawn])]:blur-[9px]",
        )}
        // Offsets the magnification of the lens (18% at strength 1), so the revealed text lines up with the label.
        style={{ "--under-lens": `calc(50% - (50% - 1.25rem) / ${1 + 0.18 * lens})` } as CSSProperties}
      >
        {children}
      </GlassContent>
    </div>
  );
}
