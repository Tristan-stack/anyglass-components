"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Glass } from "@anyglass/react";
import { cn } from "@/lib/utils";

type ToastProps = {
  message: ReactNode | null;
  /** Background blur in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number | undefined;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number | undefined;
};

export type ToastGlass = Pick<ToastProps, "frost" | "lens">;

/** Keeps white text readable over a light page. */
const READABLE = "bg-ink/62 in-data-[glass-mode=gl]:bg-ink/30";

const never = () => () => {};

/** A notification at the top of the screen. Set `--toast-top` on `:root` to move it (14px by default). */
export function Toast({ message, frost, lens }: ToastProps) {
  // Rendered on the body. In an isolated parent, the glass canvas would cover the text.
  const body = useSyncExternalStore(never, () => document.body, () => null);
  if (!body) return null;
  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(var(--toast-top,14px)+env(safe-area-inset-top))] z-40 flex justify-center px-5"
    >
      {message ? (
        <Glass
          tint="dark"
          frost={frost}
          lens={lens}
          layer={10}
          className={cn("flex h-10 animate-toast-in items-center gap-2 rounded-full px-4 text-[13px] text-white", READABLE)}
        >
          {message}
        </Glass>
      ) : null}
    </div>,
    body,
  );
}

/**
 * Returns the toast to render and the function that shows it. `duration` is in ms.
 *
 * @example
 * const { toast, show } = useToast();
 * show("Saved");
 * return <main>…{toast}</main>;
 */
export function useToast(duration = 2500, glass: ToastGlass = {}) {
  const [message, setMessage] = useState<ReactNode | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback(
    (next: ReactNode) => {
      window.clearTimeout(timer.current);
      setMessage(next);
      timer.current = window.setTimeout(() => setMessage(null), duration);
    },
    [duration],
  );
  // Next.js can keep a hidden page mounted, and the toast would stay in it.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      setMessage(null);
    },
    [],
  );
  return { toast: <Toast message={message} frost={glass.frost} lens={glass.lens} />, show };
}
