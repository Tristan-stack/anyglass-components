"use client";

import { useEffect, useId, useInsertionEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Glass, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Top corner radius, as a share of the sheet height. */
export const SHEET_RADIUS_RATIO = 0.15;

/** Radius of the bottom flare, as a share of the corner radius. */
export const SHEET_FLARE_RATIO = 0.6;

/** Top corner radius for a sheet of this height, in px. */
export function sheetRadius(height: number): number {
  return Math.round(height * SHEET_RADIUS_RATIO);
}

/** Bottom flare for this corner radius, in px. */
export function sheetFlare(radius: number): number {
  return Math.round(radius * SHEET_FLARE_RATIO);
}

const STOPS = "a[href], button, input, select, textarea, [tabindex]";
const reachable = (el: HTMLElement) => el.tabIndex >= 0 && !el.matches(":disabled") && el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";

const never = () => () => {};

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** `true` (default) portals the sheet to the body. `false` places it at the bottom of its positioned parent. */
  fixed?: boolean;
  /** Glass tint. Defaults to `dark`. */
  tint?: GlassTint;
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** In px. The height follows the content by default. */
  minHeight?: number;
  /** Top corner radius in px. Defaults to a share of the height. */
  radius?: number;
  /** Radius of the flare at the bottom edge, in px. Defaults to a share of the corner radius. */
  liquidAngle?: number;
  /** Classes of the backdrop. `hidden` keeps the page usable around the sheet. */
  backdropClassName?: string;
  /** Called on pointer down inside the sheet. */
  onSelect?: () => void;
  children: ReactNode;
};

/**
 * A bottom sheet that closes on Escape or a tap on the backdrop, and restores the focus. It is modal unless
 * its backdrop is hidden.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  fixed = true,
  tint = "dark",
  frost,
  lens,
  minHeight,
  radius,
  liquidAngle,
  backdropClassName,
  onSelect,
  children,
}: SheetProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const [height, setHeight] = useState(0);
  const [modal, setModal] = useState(true);
  // Portaled because the glass canvas would cover the content inside an isolated parent.
  const body = useSyncExternalStore(never, () => document.body, () => null);
  const shown = open && body !== null;

  useEffect(() => {
    if (!shown) return;
    const onKey = (event: KeyboardEvent) => {
      const sheet = ref.current;
      // Leave the key to a dialog or a menu opened from the sheet.
      const front = document.activeElement?.closest("[role=dialog], [role=alertdialog]");
      if (event.defaultPrevented || !sheet || (front && front !== sheet)) return;
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !modal) return;
      const stops = [...sheet.querySelectorAll<HTMLElement>(STOPS)].filter(reachable);
      if (event.shiftKey) stops.reverse();
      const at = document.activeElement;
      if (sheet.contains(at) && at !== sheet && at !== stops[stops.length - 1]) return;
      event.preventDefault();
      (stops[0] ?? sheet).focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown, modal, onClose]);

  // An insertion effect runs before `autoFocus` moves the focus.
  useInsertionEffect(() => {
    if (shown) opener.current = document.activeElement;
  }, [shown]);
  useEffect(() => {
    const sheet = ref.current;
    if (!shown || !sheet) return;
    if (!sheet.contains(document.activeElement)) sheet.focus({ preventScroll: true });
    return () => {
      if (!sheet.isConnected && document.activeElement === document.body && opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
    };
  }, [shown]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!shown || !element) return;
    const observer = new ResizeObserver(() => {
      setHeight(element.offsetHeight);
      setModal(!!backdrop.current?.getClientRects().length);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [shown]);

  if (!shown) return null;
  const position = fixed ? "fixed" : "absolute";
  const corner = radius ?? sheetRadius(height || minHeight || 330);
  const smoked = tint === "dark";
  const sheet = (
    <>
      <div ref={backdrop} aria-hidden="true" onClick={onClose} className={cn(position, "inset-0 z-45 animate-fade-in bg-ink/60 light:bg-ink/30", backdropClassName)} />
      <div className={cn(position, "pointer-events-none inset-x-0 bottom-0 z-50 flex justify-center")}>
        <Glass
          ref={ref}
          tint={tint}
          frost={frost}
          lens={lens}
          layer={20}
          attach="bottom"
          liquidAngle={liquidAngle ?? sheetFlare(corner)}
          role="dialog"
          aria-modal={modal || undefined}
          aria-labelledby={titleId}
          tabIndex={-1}
          onPointerDown={onSelect}
          style={{ minHeight, borderTopLeftRadius: corner, borderTopRightRadius: corner }}
          className={cn(
            "pointer-events-auto flex w-full max-w-[480px] animate-sheet-in flex-col gap-5 px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))]",
            "relative isolate text-white outline-none",
            !smoked && "light:text-ink",
          )}
        >
          {/* Smoked glass turns gray over a bright page, so darken it behind the text. */}
          {smoked ? <span aria-hidden="true" className="absolute inset-0 -z-10 rounded-[inherit] bg-ink/62 mask-b-from-[calc(100%-72px)] in-data-[glass-mode=gl]:bg-ink/34" /> : null}
          <span aria-hidden="true" className={cn("mx-auto h-1 w-9 rounded-full bg-white/24", !smoked && "light:bg-ink/20")} />
          <div className="flex flex-col gap-1 px-1">
            <h2 id={titleId} className="type-title">
              {title}
            </h2>
            {description ? <p className={cn("type-label", smoked ? "light:text-white/88" : "light:text-ink/65")}>{description}</p> : null}
          </div>
          {children}
        </Glass>
      </div>
    </>
  );
  return fixed ? createPortal(sheet, body) : sheet;
}
