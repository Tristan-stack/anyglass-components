"use client";

import { useState, type ReactNode } from "react";
import { ChevronUp, X } from "lucide-react";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  /** Display text, such as "now" or "12m". */
  time: string;
  /** Image URL, or an 18 px icon shown in a small disc. */
  icon?: ReactNode | string;
};

type NotificationStackProps = {
  /** Newest first. */
  items: NotificationItem[];
  /** Called after a notification fades out. The stack removes it on its own. */
  onDismiss?: (id: string) => void;
  /** Called by "Clear all". Without it, `onDismiss` is called for each notification. */
  onClearAll?: () => void;
  /** Cards shown when open. Defaults to 5. Closed, the stack shows up to 3. */
  max?: number;
  /** Open or closed (controlled). Hover and focus are then ignored. */
  expanded?: boolean;
  /** Initial state when uncontrolled. */
  defaultExpanded?: boolean;
  /** Called when a click opens or closes the stack. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Tint of the cards. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur of the cards, in px. Defaults to 18. */
  frost?: number;
  /** Magnifies and bends what is behind the cards. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer. Defaults to 0 (in the page). For a floating stack, use `layer={10}` inside a `z-40` container. */
  layer?: number;
  className?: string;
};

/** px */
const CARD = 82;
const PEEK = 10;
const NARROWER = 16;
/** Shorter than `CARD`: the rim of a full card would show through the glass in front. */
const BEHIND = PEEK + 20;
const GAP = 8;
const HEADER = 40;
/** ms */
const FADE = 200;

const MOTION = "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * A stack of glass notifications. It opens into a list on hover, focus or click.
 *
 * @example
 * <NotificationStack items={notifications} onDismiss={(id) => remove(id)} />
 */
export function NotificationStack({
  items,
  onDismiss,
  onClearAll,
  max = 5,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  tint,
  frost = 18,
  lens,
  layer = 0,
  className,
}: NotificationStackProps) {
  const light = useGlassTheme() === "light";
  const [pinned, setPinned] = useState(defaultExpanded);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [gone, setGone] = useState<string[]>([]);

  const visible = items.filter((item) => !gone.includes(item.id));
  const shown = visible.slice(0, Math.max(1, max));
  const open = expanded ?? (pinned || hovered || focused);
  const pin = (next: boolean) => {
    setPinned(next);
    onExpandedChange?.(next);
  };

  const leave = (ids: string[], done: () => void) => {
    setLeaving((list) => [...list, ...ids]);
    window.setTimeout(() => {
      setGone((list) => [...list, ...ids]);
      done();
    }, FADE);
  };
  const dismiss = (id: string) => leave([id], () => onDismiss?.(id));
  const clearAll = () => {
    const ids = visible.map((item) => item.id);
    leave(ids, () => (onClearAll ? onClearAll() : ids.forEach((id) => onDismiss?.(id))));
  };

  if (!visible.length) return null;

  const height = open ? HEADER + shown.length * CARD + (shown.length - 1) * GAP : CARD + PEEK * (Math.min(shown.length, 3) - 1);
  const more = visible.length - 1;

  return (
    <section
      aria-label="Notifications"
      onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onClick={() => {
        // Touch screens have no hover, so a tap opens the stack.
        if (!open && expanded === undefined) pin(true);
      }}
      className={cn("relative w-[360px] max-w-full text-white transition-[height] light:text-ink", MOTION, className)}
      style={{ height }}
    >
      <header
        className={cn("absolute inset-x-0 top-0 flex h-8 items-center gap-2 pl-2 transition-opacity", MOTION, open ? "opacity-100" : "pointer-events-none opacity-0")}
        aria-hidden={!open}
      >
        <p className="type-label flex-1 light:text-ink/72">Notifications</p>
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          onClick={(event) => {
            event.stopPropagation();
            clearAll();
          }}
          className="h-7 rounded-full px-2.5 text-[12px] text-white/60 transition-colors hover:text-white light:text-ink/72 light:hover:text-ink"
        >
          Clear all
        </button>
        {pinned && expanded === undefined ? (
          <Glass
            as="button"
            type="button"
            layer={layer + 1}
            aria-label="Show less"
            onClick={(event) => {
              event.stopPropagation();
              pin(false);
            }}
            className="grid size-7 place-items-center rounded-full"
          >
            <ChevronUp size={14} strokeWidth={1.75} />
          </Glass>
        ) : null}
      </header>

      <ol aria-live="polite" className="relative h-full">
        {/* The front card comes last: glass is drawn in DOM order. */}
        {shown
          .map((item, index) => ({ item, index }))
          .reverse()
          .map(({ item, index }) => {
            const depth = Math.min(index, 2);
            const behind = !open && depth > 0;
            const cardHeight = behind ? BEHIND : CARD;
            const y = open ? HEADER + index * (CARD + GAP) : behind ? CARD + depth * PEEK - BEHIND : 0;
            const inset = open ? 0 : depth * NARROWER;
            const out = leaving.includes(item.id);
            const seen = (open || index < 3) && !out;
            const readable = open || index === 0;
            return (
              <Glass
                as="li"
                key={item.id}
                tint={tint ?? (light ? "light" : "dark")}
                frost={frost}
                lens={lens}
                layer={layer}
                aria-hidden={!readable}
                className={cn("group absolute top-0 rounded-[24px] transition-[transform,left,right,height,opacity]", MOTION, seen ? "opacity-100" : "pointer-events-none opacity-0")}
                style={{ height: cardHeight, left: inset, right: inset, transform: `translate(${out ? 24 : 0}px, ${y}px)` }}
              >
                {/* Hidden, or the text of the cards behind would show through the glass in front. */}
                <div className={cn("flex items-start gap-3 p-3.5 transition-opacity", MOTION, readable ? "opacity-100" : "pointer-events-none opacity-0")} style={{ height: CARD }}>
                  <NotificationIcon icon={item.icon} visible={readable && seen} layer={layer + 1} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 truncate text-[13px] leading-[18px] font-medium">{item.title}</p>
                      {index === 0 && !open && more > 0 ? (
                        <button
                          type="button"
                          aria-label={`Show ${more} more notification${more > 1 ? "s" : ""}`}
                          aria-expanded={open}
                          onClick={(event) => {
                            event.stopPropagation();
                            pin(true);
                          }}
                          className="shrink-0 rounded-full bg-white/14 px-1.5 font-mono text-[10px] leading-4 text-white/80 light:bg-ink/8 light:text-ink/72"
                        >
                          +{more}
                        </button>
                      ) : null}
                      <span className={cn("type-meta shrink-0 transition-opacity light:text-ink/72", MOTION, readable && seen && "group-hover:opacity-0")}>{item.time}</span>
                    </div>
                    <p className="line-clamp-2 text-[13px] leading-[18px] text-white/70 light:text-ink/72">{item.body}</p>
                  </div>
                </div>
                {/* The engine reads the opacity of the glass itself and ignores its parents. */}
                <Glass
                  as="button"
                  type="button"
                  layer={layer + 1}
                  aria-label={`Dismiss ${item.title}`}
                  tabIndex={readable ? 0 : -1}
                  onClick={(event) => {
                    event.stopPropagation();
                    dismiss(item.id);
                  }}
                  className={cn(
                    "absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full opacity-0 transition-opacity",
                    MOTION,
                    readable && seen ? "group-hover:opacity-100 focus-visible:opacity-100" : "pointer-events-none",
                  )}
                >
                  <X size={12} strokeWidth={2} />
                </Glass>
              </Glass>
            );
          })}
      </ol>
    </section>
  );
}

function NotificationIcon({ icon, visible, layer }: { icon: NotificationItem["icon"]; visible: boolean; layer: number }) {
  if (!icon) return null;
  if (typeof icon === "string") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={icon} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full object-cover" />;
  }
  return (
    <Glass
      tint="light"
      layer={layer}
      aria-hidden="true"
      className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-opacity [&_svg]:size-[17px]", MOTION, visible ? "opacity-100" : "opacity-0")}
    >
      {icon}
    </Glass>
  );
}
