"use client";

import { memo, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

export type SelectOption = {
  /** Unique in the list, sent with the form. */
  value: string;
  label: string;
  /** 16 px icon, for example `<Video strokeWidth={1.75} />`. */
  icon?: ReactNode;
  /** Second line, in the list only. */
  description?: string;
  /** Extra search terms, for example `["Holland"]` for "Netherlands". */
  keywords?: string[];
  disabled?: boolean;
};

export type SelectGroup = { label: string; options: SelectOption[] };

type SelectProps = {
  label: string;
  /** Options, or groups of options with a heading. */
  options: Array<SelectOption | SelectGroup>;
  /** Controlled value, `""` for none. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** "Choose…" by default. */
  placeholder?: string;
  /** Help under the field. */
  hint?: string;
  /** Replaces the hint and marks the field as invalid. */
  error?: string;
  /** Adds a search box while open. For more than about ten options. */
  searchable?: boolean;
  /** "Search…" by default. */
  searchPlaceholder?: string;
  /** Displayed when the search finds nothing, "No results" by default. */
  emptyLabel?: string;
  /** Field name in a `<form>`. */
  name?: string;
  /** Blocks the form without a choice and displays the browser's message under the field. */
  required?: boolean;
  disabled?: boolean;
  /** Browser autofill, for example `"country"` or `"language"`. */
  autoComplete?: string;
  /** Tint of the closed field. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur of the closed field, in px. Defaults to the `GlassRoot` value (1.6). */
  frost?: number;
  /** Makes the closed field magnify and bend the background. `true` or a strength. */
  lens?: boolean | number;
  /** Tint of the open list. By default, `dark` on a dark page and `light` on a light one. */
  listTint?: GlassTint;
  /** Background blur of the open list in px. Defaults to 16. */
  listFrost?: number;
  className?: string;
  id?: string;
  "aria-describedby"?: string;
};

const SPOKEN = { results: (count: number) => (count === 1 ? "1 result" : `${count} results`), clear: "Clear the search" };

const FIELD = 48;
const TALLEST = 368;
const CRAMPED = 184;
const EDGE = 8;
const CLOSE_MS = 340;
const EASE = "duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const ICON = "[&>svg]:size-4 [&>svg]:shrink-0";

const isGroup = (entry: SelectOption | SelectGroup): entry is SelectGroup => "options" in entry;
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function rank(option: SelectOption, needle: string): number {
  const label = fold(option.label);
  if (label.startsWith(needle) || label.includes(` ${needle}`)) return 2;
  return label.includes(needle) || option.keywords?.some((word) => fold(word).startsWith(needle)) ? 1 : 0;
}

/**
 * A form select whose glass stretches from the field over its options, with an optional search.
 *
 * @example
 * <Select
 *   label="Country"
 *   name="country"
 *   required
 *   searchable
 *   options={[{ value: "fr", label: "France" }, { value: "pt", label: "Portugal" }]}
 * />
 */
export function Select({
  label,
  options,
  value: controlled,
  defaultValue = "",
  onValueChange,
  placeholder = "Choose…",
  hint,
  error,
  searchable = false,
  searchPlaceholder = "Search…",
  emptyLabel = "No results",
  name,
  required = false,
  disabled = false,
  autoComplete,
  tint,
  frost,
  lens,
  listTint,
  listFrost = 16,
  className,
  id,
  "aria-describedby": describedBy,
}: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const button = useRef<HTMLButtonElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [internal, setInternal] = useState(defaultValue);
  const [missing, setMissing] = useState("");
  const [state, setState] = useState<"closed" | "open" | "closing">("closed");
  const [opening, setOpening] = useState({ typed: "", count: 0 });

  const value = controlled ?? internal;
  const all = options.flatMap((entry) => (isGroup(entry) ? entry.options : entry));
  const chosen = all.find((option) => option.value === value);
  const open = state === "open";
  const wrong = error ?? (value ? "" : missing);
  const note = wrong || hint;
  const noteId = `${fieldId}-note`;

  const show = (text = "") => {
    if (disabled || open) return;
    clearTimeout(timer.current);
    setOpening((last) => ({ typed: text, count: last.count + 1 }));
    setState("open");
  };
  const hide = (focus: boolean) => {
    if (focus) button.current?.focus({ preventScroll: true });
    clearTimeout(timer.current);
    setState((now) => (now === "open" ? "closing" : now));
    timer.current = setTimeout(() => setState((now) => (now === "closing" ? "closed" : now)), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : CLOSE_MS);
  };
  const change = (next: string) => {
    setMissing("");
    if (next === value) return;
    setInternal(next);
    onValueChange?.(next);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const reset = useRef(() => {});
  useEffect(() => {
    reset.current = () => {
      change(defaultValue);
      if (native.current) native.current.value = defaultValue;
    };
  });
  useEffect(() => {
    const form = native.current?.form;
    // `reset` fires before the browser clears the fields.
    const onReset = () => setTimeout(() => reset.current());
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, []);

  const sent = useRef(value);
  useEffect(() => {
    if (sent.current === value) return;
    sent.current = value;
    native.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [value]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.key === "Tab") return;
    const letter = event.key.length === 1 && event.key !== " " && !event.altKey;
    if (!letter && !["ArrowDown", "ArrowUp", " ", "Enter"].includes(event.key)) return;
    event.preventDefault();
    show(letter ? event.key : "");
  };

  const shown = (
    <>
      {chosen?.icon}
      <span className={cn("min-w-0 flex-1 truncate", !chosen && "text-white/60 light:text-ink/65")}>{chosen?.label ?? placeholder}</span>
    </>
  );

  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label
        id={`${fieldId}-label`}
        htmlFor={fieldId}
        onClick={(event) => {
          event.preventDefault();
          button.current?.focus();
        }}
        className="type-label px-1 light:text-ink/90"
      >
        {label}
      </label>
      <PopoverPrimitive.Root open={state !== "closed"} onOpenChange={(next) => !next && open && hide(false)}>
        <div className="relative">
          {/* Hidden native select, for form data, validation and autofill. */}
          <select
            ref={native}
            name={name}
            value={value}
            required={required}
            disabled={disabled}
            autoComplete={autoComplete}
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => change(event.target.value)}
            onFocus={() => button.current?.focus()}
            onInvalid={(event) => {
              event.preventDefault();
              setMissing(event.currentTarget.validationMessage);
              if (event.currentTarget.form?.querySelector(":invalid:not(fieldset)") === event.currentTarget) button.current?.focus();
            }}
            className="pointer-events-none absolute inset-0 -z-1 size-full opacity-0"
          >
            <option value="" />
            {(autoComplete ? all : chosen ? [chosen] : []).map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          <PopoverPrimitive.Anchor {...asChild}>
            <Glass
              tint={tint}
              frost={frost}
              lens={lens}
              liquid={!disabled}
              className={cn(
                "h-12 rounded-[18px] transition-[opacity,box-shadow] delay-[150ms,0ms] duration-150 motion-reduce:transition-none",
                "has-focus-visible:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.32)] light:has-focus-visible:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.24)]",
                wrong && "shadow-[inset_0_0_0_1px_rgb(255_138_125/0.7)] light:shadow-[inset_0_0_0_1px_rgb(118_17_10/0.55)]",
                disabled && "opacity-45",
                open && "opacity-0",
              )}
            >
              <button
                ref={button}
                id={fieldId}
                type="button"
                role="combobox"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? `${fieldId}-list` : undefined}
                aria-labelledby={`${fieldId}-label`}
                aria-describedby={[describedBy, note ? noteId : ""].filter(Boolean).join(" ") || undefined}
                aria-required={required || undefined}
                aria-invalid={wrong ? true : undefined}
                onClick={() => show()}
                onKeyDown={onKeyDown}
                className={cn("flex size-full cursor-default items-center gap-3 px-4 text-left text-[16px] text-white outline-none disabled:cursor-not-allowed light:text-ink", ICON, state !== "closed" && "opacity-0")}
              >
                {shown}
                <ChevronDown aria-hidden="true" strokeWidth={1.75} className="opacity-70" />
              </button>
            </Glass>
          </PopoverPrimitive.Anchor>
        </div>
        <PopoverPrimitive.Portal>
          <OpenField
            key={opening.count}
            id={`${fieldId}-list`}
            field={button}
            open={open}
            label={label}
            options={options}
            value={value}
            typed={opening.typed}
            searchable={searchable}
            searchPlaceholder={chosen?.label ?? searchPlaceholder}
            emptyLabel={emptyLabel}
            tint={listTint}
            frost={listFrost}
            onPick={(next) => {
              change(next);
              hide(true);
            }}
            onClose={hide}
          >
            {shown}
          </OpenField>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
      {note ? (
        <p id={noteId} className={cn("type-meta px-1", wrong ? "text-[#ff8a7d] light:text-[#76110a]" : "text-white/80 light:text-ink/90")}>
          {note}
        </p>
      ) : null}
    </div>
  );
}

type OpenFieldProps = {
  id: string;
  field: RefObject<HTMLElement | null>;
  open: boolean;
  label: string;
  options: Array<SelectOption | SelectGroup>;
  value: string;
  typed: string;
  searchable: boolean;
  searchPlaceholder: string;
  emptyLabel: string;
  tint?: GlassTint;
  frost: number;
  onPick: (value: string) => void;
  onClose: (focus: boolean) => void;
  children: ReactNode;
};

function OpenField({ id, field, open, label, options, value, typed, searchable, searchPlaceholder, emptyLabel, tint, frost, onPick, onClose, children }: OpenFieldProps) {
  const light = useGlassTheme() === "light";
  const box = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const letters = useRef({ text: "", at: 0 });
  const reached = useRef(false);
  const wheeled = useRef(false);
  const [query, setQuery] = useState(searchable ? typed : "");
  const [size, setSize] = useState({ list: 0, full: 0, room: 0 });
  const [side, setSide] = useState<"top" | "bottom">();
  const [mark, setMark] = useState<CSSProperties | null>(null);

  const needle = fold(query.trim());
  const groups = options.reduce<Array<{ label?: string; options: SelectOption[] }>>((out, entry) => {
    if (isGroup(entry)) out.push(entry);
    else if (out.length && out[out.length - 1].label === undefined) out[out.length - 1].options.push(entry);
    else out.push({ options: [entry] });
    return out;
  }, []);
  const place = new Map(groups.flatMap((group) => group.options).map((option, index) => [option.value, index]));
  const visible = needle
    ? groups
        .map((group) => ({ ...group, options: [2, 1].flatMap((wanted) => group.options.filter((option) => rank(option, needle) === wanted)) }))
        .filter((group) => group.options.length)
    : groups;
  const flat = visible.flatMap((group) => group.options);
  const usable = flat.filter((option) => !option.disabled);

  const [active, setActive] = useState<string | undefined>(() => {
    const start = !searchable && typed ? usable.find((option) => fold(option.label).startsWith(fold(typed))) : undefined;
    return (start ?? usable.find((option) => option.value === value) ?? usable[0])?.value;
  });
  const current = usable.find((option) => option.value === active) ?? usable[0];
  const currentValue = current?.value;

  useEffect(() => {
    if (!searchable && typed) {
      letters.current = { text: fold(typed), at: performance.now() };
      reached.current = true;
    }
  }, [searchable, typed]);

  useLayoutEffect(() => {
    const [panel, content] = [box.current, list.current];
    if (!panel || !content) return;
    // The Radix wrapper is as tall as the whole list and would block clicks on the page.
    if (panel.parentElement) panel.parentElement.style.pointerEvents = "none";
    const measure = () =>
      setSize((before) => {
        const next = { list: content.offsetHeight, full: Math.max(before.full, content.offsetHeight), room: before.full ? panel.offsetHeight : 0 };
        return next.list === before.list && next.full === before.full && next.room === before.room ? before : next;
      });
    measure();
    const sizes = new ResizeObserver(() => {
      measure();
      const up = panel.dataset.side === "top";
      const { top, bottom } = panel.getBoundingClientRect();
      const other = up ? (window.visualViewport?.height ?? innerHeight) - bottom + FIELD - EDGE : top + FIELD - EDGE;
      const cramped = panel.offsetHeight < Math.min(CRAMPED, FIELD + content.offsetHeight) && other > panel.offsetHeight + FIELD;
      setSide(up === cramped ? "bottom" : "top");
    });
    sizes.observe(panel);
    sizes.observe(content);
    return () => sizes.disconnect();
  }, []);

  const settled = useRef(false);
  useLayoutEffect(() => {
    const [view, content] = [scroller.current, list.current];
    if (!view || !content) return;
    const row = currentValue === undefined ? null : content.querySelector<HTMLElement>(`[data-value="${CSS.escape(currentValue)}"]`);
    const put = () => setMark(row ? { height: row.offsetHeight, transform: `translateY(${row.offsetTop}px)` } : null);
    put();
    if (!row || !size.room) return;
    if (!settled.current) {
      settled.current = true;
      view.scrollTop = row.offsetTop - (view.clientHeight - row.offsetHeight) / 2;
    } else if (reached.current) {
      const first = row.parentElement?.querySelector("[data-value]") === row;
      const top = first ? (row.parentElement?.offsetTop ?? 0) : row.offsetTop - 6;
      if (top < view.scrollTop) view.scrollTop = top;
      else view.scrollTop = Math.max(view.scrollTop, row.offsetTop + row.offsetHeight + 6 - view.clientHeight);
    }
  }, [currentValue, needle, size]);

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !box.current?.contains(event.target as Node)) close.current(true);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, [open]);

  const reach = (option: SelectOption | undefined) => {
    if (!option) return;
    reached.current = true;
    wheeled.current = false;
    setActive(option.value);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open || event.nativeEvent.isComposing) return;
    const at = current ? usable.indexOf(current) : -1;
    const go = (to: number) => {
      event.preventDefault();
      reach(usable[Math.min(Math.max(to, 0), usable.length - 1)]);
    };
    const pick = () => {
      event.preventDefault();
      if (current) onPick(current.value);
    };
    const spelling = performance.now() - letters.current.at < 700 && letters.current.text !== "";
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") return event.altKey ? pick() : go(at - 1);
    else if (event.key === "PageDown") go(at + 7);
    else if (event.key === "PageUp") go(at - 7);
    else if (event.key === "Enter") pick();
    else if (event.key === "Tab") {
      // Tab moves on from the field, so the focus goes back to it first.
      event.stopPropagation();
      if (reached.current && current) onPick(current.value);
      else onClose(true);
    } else if (searchable || event.ctrlKey || event.metaKey) return;
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(usable.length - 1);
    else if (event.key === " " && !spelling) pick();
    else if (event.key.length === 1) {
      event.preventDefault();
      const text = (spelling ? letters.current.text : "") + fold(event.key);
      letters.current = { text, at: performance.now() };
      const same = [...text].every((letter) => letter === text[0]);
      const from = same ? at + 1 : Math.max(at, 0);
      const wanted = same ? text[0] : text;
      reach([...usable.slice(from), ...usable.slice(0, from)].find((option) => fold(option.label).startsWith(wanted)));
    }
  };

  const under = (event: PointerEvent, force = false) => {
    if (event.pointerType === "touch" || (!force && !wheeled.current)) return;
    const row = (event.target as Element).closest<HTMLElement>("[data-value]");
    if (!row || row.getAttribute("aria-disabled") || row.dataset.value === currentValue) return;
    reached.current = false;
    setActive(row.dataset.value);
  };

  const room = size.room || TALLEST;
  const height = Math.min(FIELD + size.list, room);
  const spread = open && side !== undefined;
  const optionId = (option: SelectOption) => `${id}-${place.get(option.value)}`;
  const keyboard = { "aria-activedescendant": current ? optionId(current) : undefined, onKeyDown };

  return (
    <PopoverPrimitive.Content
      ref={box}
      role={undefined}
      side={side ?? "bottom"}
      sideOffset={-FIELD}
      collisionPadding={EDGE}
      avoidCollisions={side === undefined}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        (input.current ?? scroller.current)?.focus({ preventScroll: true });
      }}
      onCloseAutoFocus={(event) => event.preventDefault()}
      onInteractOutside={(event) => {
        // A press on the field while it closes reopens it, so it is not an outside press.
        if (field.current?.contains(event.target as Node)) event.preventDefault();
      }}
      onEscapeKeyDown={(event) => {
        event.preventDefault();
        onClose(true);
      }}
      className="group/select pointer-events-none z-60 max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) outline-none"
      style={{ height: size.full ? Math.min(FIELD + size.full, TALLEST) : undefined, pointerEvents: "none" }}
    >
      <div
        inert={!open}
        onMouseDown={(event) => {
          if (event.target !== input.current) event.preventDefault();
        }}
        onClick={(event) => {
          // Ignores the second click of a double click, which would close the list.
          if (event.detail < 2 && !searchable) onClose(true);
        }}
        className={cn("absolute inset-x-0 top-0 z-1 flex h-12 cursor-default items-center gap-3 px-4 text-[16px] text-white light:text-ink", open && "pointer-events-auto", "group-data-[side=top]/select:top-auto group-data-[side=top]/select:bottom-0", ICON)}
      >
        {searchable && open ? (
          <input
            ref={input}
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-controls={id}
            aria-autocomplete="list"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            value={query}
            placeholder={searchPlaceholder}
            onChange={(event) => {
              // React would send the search to the `onChange` of a parent form.
              event.stopPropagation();
              setQuery(event.target.value);
              setActive(undefined);
              reached.current = true;
            }}
            {...keyboard}
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-white/60 light:placeholder:text-ink/65"
          />
        ) : (
          <span aria-hidden="true" className={cn("flex min-w-0 flex-1 items-center gap-3", ICON)}>
            {children}
          </span>
        )}
        {searchable && open && query ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={SPOKEN.clear}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setQuery("");
              setActive(value);
            }}
            className={cn("-mr-3 grid size-10 shrink-0 place-items-center opacity-70 transition-opacity hover:opacity-100", ICON)}
          >
            <X aria-hidden="true" strokeWidth={1.75} />
          </button>
        ) : (
          <ChevronDown aria-hidden="true" strokeWidth={1.75} onClick={(event) => searchable && event.detail < 2 && onClose(true)} className={cn("opacity-70 transition-transform", EASE, spread && "rotate-180")} />
        )}
        <span aria-hidden="true" className={cn("absolute inset-x-4 bottom-0 h-px bg-white/12 transition-opacity group-data-[side=top]/select:top-0 group-data-[side=top]/select:bottom-auto light:bg-ink/10", EASE, !spread && "opacity-0")} />
      </div>
      <Glass
        tint={tint ?? (light ? "light" : "dark")}
        frost={frost}
        layer={20}
        inert={!open}
        className={cn(
          "absolute! inset-x-0 top-0 text-white transition-[height,border-radius,opacity] group-data-[side=top]/select:top-auto group-data-[side=top]/select:bottom-0 light:text-ink",
          EASE,
          open ? "pointer-events-auto" : "pointer-events-none",
          spread ? "rounded-[22px] opacity-100 [transition-duration:300ms,300ms,120ms]" : "rounded-[18px] opacity-0 [transition-delay:0ms,0ms,220ms] [transition-duration:300ms,300ms,120ms]",
        )}
        style={{ height: spread ? height : FIELD }}
      >
        <div
          ref={scroller}
          id={id}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          {...(searchable ? {} : keyboard)}
          onMouseDown={(event) => event.preventDefault()}
          onPointerMove={(event) => under(event, true)}
          onPointerOver={(event) => under(event)}
          onWheel={() => {
            wheeled.current = true;
          }}
          onClick={(event) => {
            const row = (event.target as Element).closest<HTMLElement>("[data-value]");
            if (row && !row.getAttribute("aria-disabled")) onPick(row.dataset.value ?? "");
          }}
          className="absolute inset-x-0 top-12 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,#000_12px,#000_calc(100%-16px),transparent)] outline-none [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin] group-data-[side=top]/select:top-auto group-data-[side=top]/select:bottom-12 light:[scrollbar-color:rgb(5_5_7/0.28)_transparent]"
          style={{ height: height - FIELD }}
        >
          <div ref={list} className="relative p-1.5">
            {/* A CSS background or shadow would not stretch with the lens. */}
            <Glass
              as="span"
              tint="light"
              frost={frost}
              liquid
              aria-hidden="true"
              className={cn("absolute! inset-x-1.5 top-0 rounded-[16px]", spread && "transition-[transform,height,opacity]", EASE, !(mark && spread) && "opacity-0")}
              style={mark ?? undefined}
            />
            {visible.map((group, g) => (
              <div key={group.label ?? g} role={group.label ? "group" : "presentation"} aria-label={group.label} className={cn("flex flex-col", g > 0 && "pt-1.5")}>
                {group.label ? (
                  <p aria-hidden="true" className="type-meta px-2.5 pt-1.5 pb-1 text-white/80 light:text-ink/80">
                    {group.label}
                  </p>
                ) : null}
                {group.options.map((option) => (
                  <Row key={option.value} id={optionId(option)} option={option} chosen={option.value === value} active={option.value === currentValue} />
                ))}
              </div>
            ))}
            {flat.length ? null : <p className="px-2.5 py-2.5 text-[15px] leading-5 text-white/70 light:text-ink/70">{emptyLabel}</p>}
          </div>
        </div>
        <p role="status" className="sr-only">
          {needle ? (flat.length ? SPOKEN.results(flat.length) : emptyLabel) : ""}
        </p>
      </Glass>
    </PopoverPrimitive.Content>
  );
}

const Row = memo(function Row({ id, option, chosen, active }: { id: string; option: SelectOption; chosen: boolean; active: boolean }) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={chosen}
      aria-disabled={option.disabled || undefined}
      data-value={option.value}
      className={cn(
        "relative flex min-h-10 shrink-0 cursor-default items-center gap-3 rounded-[16px] px-2.5 py-1.5 text-[15px] leading-5 transition-colors select-none [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-[16px]",
        ICON,
        option.disabled ? "opacity-40" : active || chosen ? "text-white light:text-ink" : "text-white/80 light:text-ink/80",
      )}
    >
      {option.icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{option.label}</span>
        {option.description ? <span className="truncate text-[12px] leading-4 text-white/80 light:text-ink/80">{option.description}</span> : null}
      </span>
      {chosen ? <Check aria-hidden="true" strokeWidth={1.75} /> : null}
    </div>
  );
});
