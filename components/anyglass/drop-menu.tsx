"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { Glass, GlassMerge, useGlassMode, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type DropMenuItem = {
  label: string;
  /** 18 px icon, for example `<Camera size={18} strokeWidth={1.6} />`. */
  icon: ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
};

type DropMenuProps = {
  /** Two to five actions, the closest to the button first. */
  items: DropMenuItem[];
  /** Name of the menu for screen readers, for example `"Create"`. */
  label: string;
  /** 20 px icon of the button. By default, a plus that turns into a cross. */
  icon?: ReactNode;
  /** Opening direction. Defaults to `up`. */
  direction?: "up" | "right" | "down" | "left";
  /** Side of the labels when `direction` is `up` or `down`. Defaults to `right`. */
  labelSide?: "left" | "right";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Glass tint. Defaults to `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 3. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer. Defaults to 0 (in the page). For a fixed menu, use `layer={10}` inside a `z-40` container. */
  layer?: number;
  className?: string;
};

/** px */
const BUTTON = 56;
const DROP = 48;
const GAP = 18;
const PART = "cubic-bezier(0.55, 0, 0.1, 1)";
const OPEN_MS = 460;
const CLOSE_MS = 320;
const STAGGER_MS = 34;

const AXIS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] } as const;

/**
 * A round button that splits into one glass drop per action. Arrow keys move between them, Escape closes.
 *
 * @example
 * <DropMenu
 *   label="Create"
 *   items={[
 *     { label: "Note", icon: <FileText size={18} strokeWidth={1.6} />, onSelect: newNote },
 *     { label: "Photo", icon: <Camera size={18} strokeWidth={1.6} />, onSelect: newPhoto },
 *   ]}
 * />
 */
export function DropMenu({
  items,
  label,
  icon,
  direction = "up",
  labelSide = "right",
  open: controlled,
  onOpenChange,
  tint = "light",
  frost = 3,
  lens,
  layer,
  className,
}: DropMenuProps) {
  const mode = useGlassMode();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const drops = useRef<Array<HTMLButtonElement | null>>([]);
  const byKeyboard = useRef(false);
  const [internal, setInternal] = useState(false);
  const open = controlled ?? internal;
  const vertical = direction === "up" || direction === "down";
  const [ax, ay] = AXIS[direction];

  const change = (next: boolean) => {
    setInternal(next);
    onOpenChange?.(next);
  };
  const close = () => {
    change(false);
    button.current?.focus({ preventScroll: true });
  };

  const latest = useRef(change);
  useEffect(() => {
    latest.current = change;
  });
  useEffect(() => {
    if (!open) return;
    if (byKeyboard.current) drops.current.find((drop) => drop && !drop.disabled)?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) latest.current(false);
    };
    // Capture phase, since draggable components stop the event from bubbling.
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    const list = drops.current.filter((drop): drop is HTMLButtonElement => !!drop && !drop.disabled);
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const away = { up: "ArrowUp", right: "ArrowRight", down: "ArrowDown", left: "ArrowLeft" }[direction];
    const back = { up: "ArrowDown", right: "ArrowLeft", down: "ArrowUp", left: "ArrowRight" }[direction];
    const to = event.key === away ? at + 1 : event.key === back ? at - 1 : event.key === "Home" ? 0 : event.key === "End" ? list.length - 1 : null;
    if (to === null) return;
    event.preventDefault();
    if (to < 0) button.current?.focus();
    else list[Math.min(to, list.length - 1)]?.focus();
  };

  return (
    <div ref={root} onKeyDown={onKeyDown} className={cn("relative size-14 shrink-0", className)}>
      <GlassMerge distance={GAP}>
        <div id={id} role="menu" aria-label={label} aria-hidden={!open}>
          {items.map((item, i) => {
            const way = BUTTON / 2 + GAP + DROP / 2 + i * (DROP + GAP);
            const delay = (open ? i : items.length - 1 - i) * STAGGER_MS;
            const duration = open ? OPEN_MS : CLOSE_MS;
            const drop: CSSProperties = {
              transform: open ? `translate(${ax * way}px, ${ay * way}px)` : "none",
              visibility: open ? "visible" : "hidden",
              transition: `transform ${duration}ms ${PART} ${delay}ms, visibility 0s linear ${open ? 0 : duration + delay}ms`,
            };
            const shown = (opacity: number): CSSProperties => ({ opacity: open ? opacity : 0, transition: `opacity ${open ? 240 : 120}ms ease-out ${open ? delay + 170 : 0}ms` });
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                ref={(node) => {
                  drops.current[i] = node;
                }}
                tabIndex={open ? 0 : -1}
                disabled={item.disabled}
                onClick={() => {
                  // Still clickable while closing, so ignore the second click of a double click.
                  if (!open) return;
                  item.onSelect?.();
                  close();
                }}
                className="group absolute top-1 left-1 size-12 rounded-full text-white outline-none motion-reduce:!transition-none light:text-ink"
                style={drop}
              >
                <Glass
                  as="span"
                  liquid
                  tint={tint}
                  frost={frost}
                  lens={lens}
                  layer={layer}
                  aria-hidden="true"
                  className={cn(
                    "grid size-full place-items-center rounded-full group-focus-visible:ring-2 group-focus-visible:ring-white/60 light:group-focus-visible:ring-ink/40",
                    mode !== "gl" && "bg-white/14 light:bg-ink/6",
                    // Set on the glass because the engine ignores the opacity of parent elements.
                    item.disabled && "opacity-40",
                  )}
                >
                  <span style={shown(1)} className="motion-reduce:!transition-none">
                    {item.icon}
                  </span>
                </Glass>
                {/* Outside the glass, which clips its content. */}
                <span
                  style={shown(item.disabled ? 0.4 : 1)}
                  className={cn(
                    "absolute whitespace-nowrap motion-reduce:!transition-none",
                    vertical ? cn("inset-y-0 flex items-center text-[13px]", labelSide === "right" ? "left-full pl-3.5" : "right-full pr-3.5") : "top-full left-1/2 -translate-x-1/2 pt-2 text-[12px]",
                  )}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
        <Glass
          as="button"
          type="button"
          ref={button}
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={id}
          tint={tint}
          frost={frost}
          lens={lens}
          layer={layer}
          onClick={(event) => {
            byKeyboard.current = event.detail === 0;
            // Safari does not focus a clicked button, and the menu keys need the focus.
            event.currentTarget.focus({ preventScroll: true });
            change(!open);
          }}
          className={cn(
            "absolute inset-0 grid place-items-center rounded-full text-white outline-none light:text-ink",
            "focus-visible:ring-2 focus-visible:ring-white/60 light:focus-visible:ring-ink/40",
            mode !== "gl" && "bg-white/14 light:bg-ink/6",
          )}
        >
          <span
            aria-hidden="true"
            className={cn("transition-transform duration-400 ease-[cubic-bezier(0.55,0,0.1,1)] motion-reduce:transition-none", open && !icon && "rotate-45")}
          >
            {icon ?? <Plus size={20} strokeWidth={1.5} />}
          </span>
        </Glass>
      </GlassMerge>
    </div>
  );
}
