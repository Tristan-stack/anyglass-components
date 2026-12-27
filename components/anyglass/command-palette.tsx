"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

export type CommandItem = {
  /** Unique in the palette. */
  id: string;
  label: string;
  /** 16 px icon, for example `<Settings strokeWidth={1.75} />`. */
  icon?: ReactNode;
  /** Keys displayed at the end of the row, for example `["⌘", ","]`. They are not bound. */
  shortcut?: string[];
  /** Extra search terms, for example `["dark", "light"]` for "Toggle theme". */
  keywords?: string[];
  /** Called on click or Enter, then the palette closes. */
  onSelect?: () => void;
};

export type CommandGroup = { heading: string; items: CommandItem[] };

type CommandPaletteProps = {
  groups: CommandGroup[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
  placeholder?: string;
  /** Key that toggles the palette with ⌘ or Ctrl. Defaults to `"k"`. `false` for none. */
  shortcut?: string | false;
  /** Optional trigger, for example `<CommandPaletteTrigger />`. */
  children?: ReactNode;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
};

const EASE = "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

// The server renders ⌘, corrected after hydration on other platforms.
const subscribeNever = () => () => {};
function useAppleKeyboard() {
  return useSyncExternalStore(
    subscribeNever,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent),
    () => true,
  );
}

function Keys({ keys, className }: { keys: string[]; className?: string }) {
  return (
    <span className={cn("flex shrink-0 gap-1", className)}>
      {keys.map((key, index) => (
        <kbd
          key={index}
          className="grid h-5 min-w-5 place-items-center rounded-[6px] bg-white/10 px-1 font-mono text-[11px] leading-none text-white/60 light:bg-ink/6 light:text-ink/60"
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}

/**
 * A command palette with search, opened with ⌘K or Ctrl K. Built on Radix Dialog.
 *
 * @example
 * <CommandPalette
 *   groups={[{ heading: "Pages", items: [{ id: "docs", label: "Go to docs", icon: <BookOpen />, onSelect: () => router.push("/docs") }] }]}
 * >
 *   <CommandPaletteTrigger />
 * </CommandPalette>
 */
export function CommandPalette({ groups, open, onOpenChange, defaultOpen = false, placeholder = "Type a command or search…", shortcut = "k", children, tint, frost = 16, lens }: CommandPaletteProps) {
  const light = useGlassTheme() === "light";
  const [openState, setOpenState] = useState(defaultOpen);
  const isOpen = open ?? openState;
  const setOpen = (next: boolean) => {
    if (open === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== shortcut.toLowerCase()) return;
      event.preventDefault();
      if (open === undefined) setOpenState(!isOpen);
      onOpenChange?.(!isOpen);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut, isOpen, open, onOpenChange]);

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen}>
      {children ? <DialogPrimitive.Trigger {...asChild}>{children}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-45 bg-ink/50 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in light:bg-ink/20" />
        <DialogPrimitive.Content {...asChild} aria-describedby={undefined}>
          <Glass
            tint={tint ?? (light ? "light" : "dark")}
            frost={frost}
            lens={lens}
            layer={20}
            className="fixed top-[max(16px,14vh)] left-1/2 z-50 flex w-[min(92vw,560px)] -translate-x-1/2 flex-col rounded-[32px] text-white outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in light:text-ink"
          >
            <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
            <PaletteBody groups={groups} placeholder={placeholder} frost={frost} onDone={() => setOpen(false)} />
          </Glass>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function matches(item: CommandItem, query: string) {
  return item.label.toLowerCase().includes(query) || (item.keywords ?? []).some((word) => word.toLowerCase().includes(query));
}

/** Mounted on each opening, so the search starts empty. */
function PaletteBody({ groups, placeholder, frost, onDone }: { groups: CommandGroup[]; placeholder: string; frost: number; onDone: () => void }) {
  const id = useId();
  const listId = `${id}-list`;
  const list = useRef<HTMLDivElement>(null);
  /** Scrolls to the active row after a key press only. */
  const follow = useRef(false);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lens, setLens] = useState<CSSProperties | null>(null);

  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () => groups.map((group) => ({ heading: group.heading, items: needle ? group.items.filter((item) => matches(item, needle)) : group.items })).filter((group) => group.items.length > 0),
    [groups, needle],
  );
  const flat = useMemo(() => visible.flatMap((group) => group.items), [visible]);
  const position = useMemo(() => new Map(flat.map((item, place) => [item.id, place])), [flat]);
  const activeIndex = Math.max(
    0,
    flat.findIndex((item) => item.id === activeId),
  );
  const active = flat[activeIndex];
  const activeKey = active?.id ?? null;
  const optionId = (index: number) => `${id}-option-${index}`;

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const place = () => {
      const row = activeKey === null ? null : el.querySelector<HTMLElement>(`[data-command="${CSS.escape(activeKey)}"]`);
      setLens(row ? { height: row.offsetHeight, transform: `translateY(${row.offsetTop}px)` } : null);
      if (row && follow.current) {
        follow.current = false;
        row.scrollIntoView({ block: "nearest" });
      }
    };
    // The observer also fires on `observe`, which sets the first position.
    const size = new ResizeObserver(place);
    size.observe(el);
    return () => size.disconnect();
  }, [activeKey, needle]);

  const choose = (item: CommandItem) => {
    item.onSelect?.();
    onDone();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!flat.length) return;
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step) {
      event.preventDefault();
      follow.current = true;
      setActiveId(flat[(activeIndex + step + flat.length) % flat.length].id);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (active) choose(active);
    }
  };

  return (
    <>
      <div className="flex h-14 items-center gap-3 px-5">
        <Search size={18} strokeWidth={1.75} className="shrink-0 text-white/60 light:text-ink/60" />
        <input
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active ? optionId(activeIndex) : undefined}
          aria-label="Search commands"
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={placeholder}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveId(null);
          }}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-white outline-none placeholder:text-white/50 light:text-ink light:placeholder:text-ink/60"
        />
        <DialogPrimitive.Close className="rounded-[7px] bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white/55 transition-colors hover:text-white light:bg-ink/6 light:text-ink/60 light:hover:text-ink">
          esc
        </DialogPrimitive.Close>
      </div>
      <div aria-hidden="true" className="mx-5 h-px bg-white/10 light:bg-ink/8" />

      <div id={listId} role="listbox" aria-label="Commands" className="max-h-[min(52vh,380px)] overflow-y-auto overscroll-contain px-2 py-1.5">
        <div ref={list} className="relative">
          {/* A CSS background or shadow would not stretch with the lens. */}
          <Glass
            as="span"
            tint="light"
            frost={frost}
            liquid
            aria-hidden="true"
            className={cn("absolute inset-x-0 top-0 rounded-[16px] transition-[transform,height,opacity]", EASE, !lens && "opacity-0")}
            style={lens ?? undefined}
          />
          {visible.map((group) => (
            <div key={group.heading} role="group" aria-label={group.heading} className="flex flex-col pt-1.5">
              <p aria-hidden="true" className="type-meta px-3 pt-1 pb-1.5 light:text-ink/60">
                {group.heading}
              </p>
              {group.items.map((item) => {
                const isActive = item.id === activeKey;
                return (
                  <div
                    key={item.id}
                    id={optionId(position.get(item.id) ?? 0)}
                    role="option"
                    aria-selected={isActive}
                    data-command={item.id}
                    onPointerMove={() => setActiveId(item.id)}
                    onClick={() => choose(item)}
                    className={cn(
                      "relative flex h-11 shrink-0 cursor-default items-center gap-3 rounded-[16px] px-3 text-[14px] transition-colors select-none [&_svg]:size-4 [&_svg]:shrink-0",
                      isActive ? "text-white light:text-ink" : "text-white/70 light:text-ink/65",
                    )}
                  >
                    {item.icon}
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.shortcut ? <Keys keys={item.shortcut} /> : null}
                  </div>
                );
              })}
            </div>
          ))}
          {flat.length === 0 ? (
            <p className="px-3 py-10 text-center text-[14px] text-white/60 light:text-ink/60">
              No results for <span className="type-serif text-[18px] text-white light:text-ink">“{query.trim()}”</span>
            </p>
          ) : null}
        </div>
      </div>

      <div aria-hidden="true" className="mx-5 h-px bg-white/10 light:bg-ink/8" />
      <p className="type-meta flex items-center gap-2 px-5 py-3 light:text-ink/60">
        <span>↑↓ navigate</span>
        <span className="opacity-50">·</span>
        <span>↵ open</span>
        <span className="opacity-50">·</span>
        <span>esc close</span>
      </p>
    </>
  );
}

type CommandPaletteTriggerProps = ComponentProps<"button"> & {
  label?: string;
  /** Key displayed after ⌘ or Ctrl. Defaults to `"k"`. Match the palette, or `false` to hide it. */
  shortcut?: string | false;
  tint?: GlassTint;
  frost?: number;
  lens?: boolean | number;
};

/** Search button for `CommandPalette`, with its shortcut. Place it inside the palette. */
export function CommandPaletteTrigger({ label = "Search…", shortcut = "k", tint, frost, lens, className, ...props }: CommandPaletteTriggerProps) {
  const apple = useAppleKeyboard();
  return (
    <Glass
      as="button"
      type="button"
      tint={tint}
      frost={frost}
      lens={lens}
      className={cn("flex h-10 w-60 items-center gap-2.5 rounded-full pr-2 pl-3.5 text-[13px] text-white/70 transition-colors hover:text-white light:text-ink/60 light:hover:text-ink", className)}
      {...props}
    >
      <Search size={15} strokeWidth={1.75} className="shrink-0" />
      <span className="flex-1 text-left">{label}</span>
      {shortcut ? <Keys keys={[apple ? "⌘" : "Ctrl", shortcut.toUpperCase()]} /> : null}
    </Glass>
  );
}
