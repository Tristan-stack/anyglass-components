"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { X } from "lucide-react";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type EdgeTabProps = {
  /** Text of the tab, which also names its button. */
  label: string;
  /** 16 px icon, for example `<MessageCircle size={16} strokeWidth={1.75} />`. */
  icon?: ReactNode;
  /** Defaults to `right`. */
  side?: "left" | "right";
  /** Vertical center of the tab, in % from the top. Defaults to 50. */
  offset?: number;
  /** Heading of the panel. Defaults to `label`. */
  title?: string;
  /** One sentence under the title. */
  description?: string;
  /** Panel width in px, 320 by default, limited to the screen. */
  width?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Attached to the window (default), or to the side of its positioned parent. */
  fixed?: boolean;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur of the panel, in px. Defaults to 4. The tab uses a third of it. */
  frost?: number;
  /** Magnifies and bends the background. Defaults to 0.6. `true` or a strength, 0 for flat glass. */
  lens?: boolean | number;
  /** Glass layer. Defaults to 10 (above the page). */
  layer?: number;
  /** Applied to the glass element. */
  className?: string;
  /** Stays mounted while the panel is closed, so a draft is kept. */
  children: ReactNode;
};

const CORNER = [16, 32] as const;
const FLARE = [10, 20] as const;
const RIM = 12;
const MARGIN = 8;
const CLOSE = 40;
const CLOSE_TOP = 13;
const CLOSE_SIDE = 18;
/** A released drag toggles past this share of the way, or above this speed in px/ms. */
const ENOUGH = 0.35;
const FLICK = 0.5;
/** px before a press becomes a drag. */
const SLOP = 5;
const OWN_GESTURE = "input, textarea, select, [role=slider], [contenteditable]";
const OTHERS = "input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

const clamp = (value: number, min = 0, max = 1) => Math.min(Math.max(value, min), max);
const mix = (from: number, to: number, way: number) => from + (to - from) * way;
const never = () => () => {};

function useGlide(target: number, { held = false, ms, delay = 0, jump = false, size = false }: { held?: boolean; ms: number; delay?: number; jump?: boolean; size?: boolean }) {
  const [value, setValue] = useState(target);
  const at = useRef(target);
  const place = (next: number) => {
    at.current = next;
    setValue(next);
  };
  useEffect(() => {
    const from = at.current;
    if (held || from === target) return;
    const still = jump || (size && from === 0) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now() + delay;
    let frame = requestAnimationFrame(function step(now) {
      const t = still ? 1 : clamp((now - start) / ms);
      at.current = t === 1 ? target : mix(from, target, 1 - (1 - t) ** 5);
      // Synchronous, so the glass and its content move in the same frame.
      flushSync(() => setValue(at.current));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, held, ms, delay, jump, size]);
  return [value, place] as const;
}

type Sizes = { railWidth: number; railHeight: number; tabWidth: number; tabHeight: number; panelWidth: number; panelHeight: number };

/**
 * A tab on the edge of the window that opens into a non-modal panel, by click or drag. Escape
 * closes it.
 *
 * @example
 * <EdgeTab label="Feedback" icon={<MessageCircle size={16} strokeWidth={1.75} />} title="How is it going?">
 *   …
 * </EdgeTab>
 */
export function EdgeTab({
  label,
  icon,
  side = "right",
  offset = 50,
  title = label,
  description,
  width = 320,
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  fixed = true,
  tint,
  frost = 4,
  lens = 0.6,
  layer = 10,
  className,
  children,
}: EdgeTabProps) {
  const light = useGlassTheme() === "light";
  const id = useId();
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLButtonElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLElement>(null);
  const grab = useRef<{ id: number; x: number; y: number; from: number; way: number; moving: boolean; lastX: number; lastTime: number; speed: number } | null>(null);
  const dragged = useRef(false);
  const [internal, setInternal] = useState(defaultOpen);
  const [held, setHeld] = useState(false);
  const [sizes, setSizes] = useState<Sizes | null>(null);
  const open = controlled ?? internal;
  const right = side === "right";

  const [way, placeWay] = useGlide(open ? 1 : 0, { held, ms: 340, delay: open ? 0 : 50 });
  const [shown, placeShown] = useGlide(open ? 1 : 0, { held, ms: open ? 300 : 120, delay: open ? 90 : 0 });
  const [gliding] = useGlide(sizes?.panelHeight ?? 0, { ms: 300, jump: !open, size: true });

  // Rendered on the body. In an isolated parent, the glass canvas would cover the content.
  const body = useSyncExternalStore(never, () => document.body, () => null);
  const mounted = !fixed || body !== null;

  const change = (next: boolean) => {
    if (next === open) return;
    setInternal(next);
    onOpenChange?.(next);
  };

  useLayoutEffect(() => {
    const [rail, front, back] = [root.current, face.current, panel.current];
    if (!mounted || !rail || !front || !back) return;
    const measure = () =>
      setSizes({
        railWidth: rail.offsetWidth,
        railHeight: rail.offsetHeight,
        tabWidth: front.offsetWidth,
        tabHeight: front.offsetHeight,
        panelWidth: back.offsetWidth,
        panelHeight: back.offsetHeight,
      });
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [rail, front, back]) observer.observe(element);
    return () => observer.disconnect();
  }, [mounted]);

  const was = useRef(open);
  useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    const active = document.activeElement;
    if (open) panel.current?.focus({ preventScroll: true });
    else if (!active || active === document.body || panel.current?.contains(active)) tab.current?.focus({ preventScroll: true });
  }, [open]);

  const latest = useRef(change);
  useEffect(() => {
    latest.current = change;
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const active = document.activeElement;
      if (active?.closest(OTHERS) && !root.current?.contains(active)) return;
      latest.current(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const start = (event: PointerEvent<HTMLElement>) => {
    dragged.current = false;
    if (event.button !== 0 || !sizes || grab.current?.moving) return;
    const target = event.target as HTMLElement;
    if (open) {
      if (event.pointerType === "mouse" ? !target.closest("[data-handle]") : target.closest(OWN_GESTURE)) return;
    } else {
      // Captured by the button, which would not receive the click otherwise.
      tab.current?.setPointerCapture(event.pointerId);
    }
    grab.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: way, way, moving: false, lastX: event.clientX, lastTime: event.timeStamp, speed: 0 };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const drag = grab.current;
    if (drag?.id !== event.pointerId || !sizes) return;
    const inwards = right ? -1 : 1;
    if (!drag.moving) {
      if (Math.abs(event.clientX - drag.x) < SLOP || Math.abs(event.clientX - drag.x) < Math.abs(event.clientY - drag.y)) return;
      drag.moving = true;
      drag.x = event.clientX;
      dragged.current = true;
      if (open) event.currentTarget.setPointerCapture(event.pointerId);
      setHeld(true);
    }
    drag.way = clamp(drag.from + ((event.clientX - drag.x) * inwards) / Math.max(sizes.panelWidth - sizes.tabWidth, 1));
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) {
      drag.speed = mix(drag.speed, ((event.clientX - drag.lastX) * inwards) / elapsed, 0.6);
      drag.lastX = event.clientX;
      drag.lastTime = event.timeStamp;
    }
    placeWay(drag.way);
    placeShown(clamp((drag.way - 0.5) / 0.4));
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    const drag = grab.current;
    if (drag?.id !== event.pointerId) return;
    grab.current = null;
    if (!drag.moving) return;
    setHeld(false);
    // The click fires after `pointerup`, so reset in the next task.
    setTimeout(() => {
      dragged.current = false;
    });
    if (event.type === "pointercancel") return;
    const speed = event.timeStamp - drag.lastTime < 80 ? drag.speed : 0;
    change(Math.abs(speed) > FLICK ? speed > 0 : drag.way > (open ? 1 - ENOUGH : ENOUGH));
  };

  const corner = mix(CORNER[0], CORNER[1], way);
  const flare = Math.round(mix(FLARE[0], FLARE[1], way));
  const inset = [FLARE[0] + MARGIN, FLARE[1] + MARGIN];
  const box = sizes && {
    tab: clamp(Math.round((sizes.railHeight * offset) / 100 - sizes.tabHeight / 2), inset[0], Math.max(sizes.railHeight - inset[0] - sizes.tabHeight, inset[0])),
    height: gliding || sizes.panelHeight,
  };
  const panelTop =
    sizes && box ? clamp(Math.round(box.tab + sizes.tabHeight / 2 - box.height / 2), inset[1], Math.max(sizes.railHeight - inset[1] - box.height, inset[1])) : 0;
  const top = box ? mix(box.tab, panelTop, way) : 0;
  const glass: CSSProperties = {
    ...(sizes && box
      ? { top, width: mix(sizes.tabWidth, sizes.panelWidth, way), height: mix(sizes.tabHeight, box.height, way) }
      : { top: `${offset}%`, transform: "translateY(-50%)" }),
    [right ? "borderTopLeftRadius" : "borderTopRightRadius"]: corner,
    [right ? "borderBottomLeftRadius" : "borderBottomRightRadius"]: corner,
  };
  const still = (y: number): CSSProperties => ({ position: "absolute", top: y - top, [side]: 0 });
  const notch = fixed ? `env(safe-area-inset-${side}, 0px)` : "0px";
  const visible = open || held || shown > 0;
  const printed = 1 - clamp(way / 0.22);

  const element = (
    <div
      ref={root}
      className={cn(
        "pointer-events-none z-40",
        fixed ? "fixed inset-x-0 top-[env(safe-area-inset-top,0px)] bottom-[env(safe-area-inset-bottom,0px)]" : "absolute inset-0",
      )}
    >
      <Glass
        tint={tint ?? (light ? "light" : "dark")}
        frost={way < 0.3 ? frost / 3 : frost}
        lens={lens}
        bezel={lens ? RIM : undefined}
        layer={layer}
        liquid={way === 0 && !held}
        attach={side}
        liquidAngle={flare}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        // `detail` is 0 for keyboard clicks, which are never the end of a drag.
        onClickCapture={(event) => {
          if (dragged.current && event.detail > 0) event.stopPropagation();
        }}
        style={glass}
        className={cn("pointer-events-auto absolute touch-pan-y text-white light:text-ink", right ? "right-0" : "left-0", (!open || held) && "select-none", className)}
      >
        <span
          ref={face}
          aria-hidden="true"
          className="flex w-max flex-col items-center gap-2.5 py-4 select-none"
          style={{
            ...(box ? still(box.tab) : null),
            [right ? "paddingLeft" : "paddingRight"]: 11,
            [right ? "paddingRight" : "paddingLeft"]: `calc(11px + ${notch})`,
            opacity: printed,
            visibility: printed > 0 ? "visible" : "hidden",
          }}
        >
          {icon}
          <span className={cn("text-[13px] leading-[18px] tracking-[0.01em] whitespace-nowrap [writing-mode:vertical-rl]", right && "rotate-180")}>{label}</span>
        </span>

        <button
          ref={tab}
          type="button"
          aria-label={label}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => change(!open)}
          className={cn(
            "absolute z-10 touch-pan-y outline-none focus-visible:outline-2 focus-visible:outline-white/60 light:focus-visible:outline-ink/45",
            open ? "rounded-full -outline-offset-2" : cn("inset-0 -outline-offset-5", right ? "rounded-l-[16px] rounded-r-[8px]" : "rounded-l-[8px] rounded-r-[16px]", held ? "cursor-grabbing" : "cursor-pointer"),
          )}
          style={open && sizes ? { ...crossPlace(right, sizes.panelWidth, notch), top: panelTop - top + CLOSE_TOP, width: CLOSE, height: CLOSE } : undefined}
        />

        <section
          ref={panel}
          id={id}
          aria-labelledby={titleId}
          tabIndex={-1}
          inert={!open}
          className="flex flex-col gap-5 p-5 outline-none"
          style={{
            ...still(panelTop),
            width: `calc(${sizes ? Math.min(width, sizes.railWidth - FLARE[1]) : width}px + ${notch})`,
            maxHeight: sizes ? sizes.railHeight - 2 * inset[1] : undefined,
            [right ? "paddingRight" : "paddingLeft"]: `calc(20px + ${notch})`,
            visibility: visible ? "visible" : "hidden",
          }}
        >
          <Fading shown={shown}>
            <span data-handle="" aria-hidden="true" className={cn("absolute inset-y-0 grid w-3.5 cursor-grab place-items-center active:cursor-grabbing", right ? "left-0" : "right-0")}>
              <span className="h-8 w-[3px] rounded-full bg-white/24 light:bg-ink/20" />
            </span>
            <Glass as="span" aria-hidden="true" className="absolute grid size-9 place-items-center rounded-full" style={{ top: CLOSE_TOP + 2, right: `calc(${CLOSE_SIDE + 2}px + ${right ? notch : "0px"})` }}>
              <X size={16} strokeWidth={1.75} />
            </Glass>
            <div data-handle="" className="flex cursor-grab flex-col gap-1 pr-11 select-none active:cursor-grabbing">
              <h2 id={titleId} className="type-title">
                {title}
              </h2>
              {description ? <p className="type-label light:text-ink/65">{description}</p> : null}
            </div>
            <div className="-mx-5 -mt-1 -mb-5 min-h-0 touch-pan-y overflow-y-auto overscroll-contain px-5 pt-1 pb-5">{children}</div>
          </Fading>
        </section>
      </Glass>
    </div>
  );
  if (!fixed) return element;
  return body ? createPortal(element, body) : null;
}

function crossPlace(right: boolean, panelWidth: number, notch: string): CSSProperties {
  return right ? { right: `calc(${CLOSE_SIDE}px + ${notch})` } : { left: panelWidth - CLOSE_SIDE - CLOSE };
}

/** The engine ignores the opacity of parent elements, so each glass fades on its own. */
function Fading({ shown, children }: { shown: number; children: ReactNode }) {
  return (
    <div
      className={cn(
        "contents",
        shown < 1 &&
          "[&_.glass]:animate-fade-in [&_.glass]:[animation-delay:calc(var(--shown)*-1s)] [&_.glass]:[animation-duration:1s] [&_.glass]:[animation-fill-mode:both] [&_.glass]:[animation-play-state:paused] [&_.glass]:[animation-timing-function:linear] [&>*:not(.glass)]:opacity-(--shown)",
      )}
      style={{ "--shown": shown } as CSSProperties}
    >
      {children}
    </div>
  );
}
