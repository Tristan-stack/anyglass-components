"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowDown, CircleAlert, SmilePlus } from "lucide-react";
import { Glass, GlassContent, GlassMerge, useGlassTheme, type GlassTint } from "@anyglass/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/anyglass/popover";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

export type ChatReaction = {
  emoji: string;
  /** 1 by default, displayed from 2. */
  count?: number;
  /** Picked by the current user. */
  mine?: boolean;
};

export type ChatMessage = {
  /** Must stay the same from "sending" to "sent", or the message appears twice. */
  id: string;
  /** Author id, as used in `me`, `names` and `typing`. */
  from: string;
  /** URLs in a string become links. */
  text: ReactNode;
  /** Displayed as is, for example "9:41". */
  time?: string;
  /** Separator above the message, for example "Today". */
  day?: string;
  /** For your own messages. Displayed under the last one and under failed ones. */
  status?: "sending" | "sent" | "read" | "failed";
  /** Reason displayed instead of "Not sent". */
  error?: string;
  reactions?: ChatReaction[];
};

type ChatBubblesProps = {
  /** Oldest first. */
  messages: ChatMessage[];
  /** Id of the current user, whose messages are on the right. */
  me: string;
  /** Names by id. Displayed when the thread has at least two other people. */
  names?: Record<string, string>;
  /** Id of the person typing. */
  typing?: string | null;
  /** Called to add or remove a reaction. Without it, reactions are read-only. */
  onReact?: (id: string, emoji: string) => void;
  /** Called by the retry button of a failed message. Without it, no button. */
  onRetry?: (id: string) => void;
  /** Called near the top. Prepend older messages, the scroll position is kept. */
  onOlder?: () => void;
  emojis?: readonly string[];
  /** Overrides for the visible text, for example to translate it. */
  labels?: Partial<typeof LABELS>;
  /** Name of the thread for screen readers. */
  label?: string;
  /** Tint of the other bubbles. By default, `dark` on a dark page and `light` on a light one. */
  tint?: GlassTint;
  /** Tint of your bubbles. By default, `light` on a dark page and `dark` on a light one. */
  mineTint?: GlassTint;
  /** Background blur in px. Defaults to 14. */
  frost?: number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  /** Sets the size of the scroll area. Defaults to `h-[460px] w-[400px]`. */
  className?: string;
};

const LABELS = { sending: "Sending", sent: "Sent", read: "Read", failed: "Not sent", retry: "Retry" };
const SAYS = {
  you: "You",
  writing: (name: string) => `${name} is writing`,
  failed: "Your message was not sent",
  react: (name: string) => `React to the message from ${name}`,
  latest: (count: number) => (count ? `${count} new ${count > 1 ? "messages" : "message"}, go to the latest` : "Go to the latest message"),
};
const EMOJIS = ["👍", "❤️", "😂", "😮", "🙏"] as const;

/** Distance in px under which two bubbles merge. */
const MERGE = 14;
const LINE = 36;
const SMOKED = "text-white [text-shadow:0_0_3px_rgb(5_5_7/0.6),0_0_7px_rgb(5_5_7/0.7),0_0_12px_rgb(5_5_7/0.8),0_0_20px_rgb(5_5_7/0.8)]";
const DOT = 14;
const DOTS = [12, 32, 52];
const CLOSE = 24;
const FIRST: readonly [number, number] = [0, 23];
const TYPING = "typing";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const together = (a: ChatMessage | undefined, b: ChatMessage | undefined) => Boolean(a && b && a.from === b.from && !b.day && a.status !== "failed" && b.status !== "failed");

function rowAt(rows: HTMLElement[], y: number): number {
  let [low, high] = [0, rows.length - 1];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (rows[middle].offsetTop + rows[middle].offsetHeight < y) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Offsets are measured from the end of the thread, which does not move when older messages load. */
type Book = {
  ready: boolean;
  width: number;
  tops: Map<string, number>;
  known: Set<string>;
  anchor: string;
  stuck: boolean;
  near: readonly [number, number];
  writing?: string | null;
  asked: string;
};

/**
 * A chat thread where consecutive messages from one person merge into a single glass shape. It scrolls
 * in its own frame and follows new messages only while it is at the end.
 *
 * @example
 * <ChatBubbles messages={messages} me={user.id} names={{ ana: "Ana" }} typing={typing} onReact={react} onRetry={send} className="h-full w-full" />
 */
export function ChatBubbles({
  messages,
  me,
  names = {},
  typing,
  onReact,
  onRetry,
  onOlder,
  emojis = EMOJIS,
  labels,
  label = "Conversation",
  tint,
  mineTint,
  frost = 14,
  layer = 0,
  className,
}: ChatBubblesProps) {
  const light = useGlassTheme() === "light";
  const frame = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const book = useRef<Book>({ ready: false, width: 0, tops: new Map(), known: new Set(), anchor: "", stuck: true, near: FIRST, asked: "" });
  const [near, setNear] = useState(FIRST);
  const [left, setLeft] = useState<string | null>(null);
  const [current, setCurrent] = useState<string | null>(null);

  const nameOf = (id: string) => (id === me ? SAYS.you : (names[id] ?? id));
  const crowd = Object.keys(names).filter((id) => id !== me).length > 1;
  const last = messages.at(-1);
  const unseen = left === null ? 0 : messages.slice(messages.findIndex((message) => message.id === left) + 1).filter((message) => message.from !== me).length;
  const failed = messages.some((message) => message.status === "failed");
  const tabStop = messages.some((message) => message.id === current) ? current : last?.id;
  const lastMine = messages.findLast((message) => message.from === me && message.status !== "failed")?.id;

  const look = (rows: HTMLElement[], sync: boolean) => {
    const [box, thread, notes] = [frame.current, list.current, book.current];
    if (!box || !thread || !rows.length) return;
    const end = thread.offsetHeight;
    const view = box.clientHeight;
    const bottom = end + box.scrollTop;
    const [from, to] = [rowAt(rows, bottom - 2 * view), rowAt(rows, bottom + view)];
    notes.anchor = rows[rowAt(rows, bottom - view)].dataset.row ?? "";
    notes.tops = new Map(rows.slice(from, to + 1).map((row) => [row.dataset.row ?? "", row.offsetTop - end]));
    for (const row of rows.slice(from, to + 1)) {
      const bubble = row.querySelector<HTMLElement>("[data-edge]");
      if (!bubble) continue;
      const top = row.offsetTop + bubble.offsetTop - (bottom - view);
      const shown = Math.min(top + bubble.offsetHeight, view) - Math.max(top, 0);
      const part = Math.min(Math.max(shown / Math.min(bubble.offsetHeight, 72), 0), 1).toFixed(2);
      if (bubble.style.getPropertyValue("--edge") !== part) bubble.style.setProperty("--edge", part);
    }
    const count = rows.length - 1;
    const [low, high] = [rowAt(rows, bottom + view / 4), rowAt(rows, bottom - view * 1.25)].map((row) => count - row);
    if (low >= notes.near[0] && high <= notes.near[1]) return;
    notes.near = [count - to, count - from];
    if (sync) flushSync(() => setNear(notes.near));
    else setNear(notes.near);
  };

  const rowsOf = () => [...(list.current?.children ?? [])] as HTMLElement[];

  const settle = (sync: boolean) => {
    const [box, thread, notes] = [frame.current, list.current, book.current];
    if (!box || !thread) return;
    const rows = rowsOf();
    const end = thread.offsetHeight;
    const ids = rows.map((row) => row.dataset.row ?? "");
    const drops = notes.tops.get(TYPING);
    const fresh = new Set<string>();
    for (let i = ids.length - 1; i >= 0 && !notes.known.has(ids[i]); i--) if (ids[i] !== TYPING) fresh.add(ids[i]);
    const another = notes.known.size > 0 && !ids.some((id) => notes.known.has(id));
    const still = !notes.ready || another || fresh.size > 4 || thread.offsetWidth !== notes.width || calm();
    const sent = rows.some((row) => fresh.has(row.dataset.row ?? "") && row.dataset.mine !== undefined);
    let shift = 0;
    let jumped = false;
    if (another || (sent && !notes.stuck)) {
      jumped = !notes.stuck;
      notes.stuck = true;
      box.scrollTop = 0;
    } else if (!notes.stuck) {
      const row = rows[ids.indexOf(notes.anchor)];
      const before = notes.tops.get(notes.anchor);
      if (row && before !== undefined) shift = row.offsetTop - end - before;
      if (shift) box.scrollTop += shift;
    }
    if (!still) {
      const slide = (el: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions = {}) => el?.animate(frames, { duration: 420, easing: EASE, ...options });
      const move = (row: HTMLElement, y: number) => Math.abs(y) >= 1 && slide(row, [{ transform: `translateY(${y}px)` }, { transform: "translateY(0)" }], { composite: "add" });
      const added = rows.reduce((sum, row, i) => sum + (fresh.has(ids[i]) ? row.offsetHeight : 0), 0);
      rows.forEach((row, i) => {
        const before = notes.tops.get(ids[i]);
        const top = row.offsetTop - end;
        if (fresh.has(ids[i])) {
          if (!notes.stuck) return;
          const glass = row.querySelector<HTMLElement>("[data-bubble]");
          const [w, h] = [glass?.offsetWidth ?? 0, glass?.offsetHeight ?? 0];
          const mine = row.dataset.mine !== undefined;
          if (drops !== undefined && !mine && row.dataset.from === notes.writing) {
            move(row, drops - top);
            const y = (LINE - DOT) / 2;
            slide(glass, [{ inset: `${y}px ${w - DOTS[2] - DOT}px ${h - y - DOT}px ${DOTS[0]}px`, borderRadius: "18px" }, {}]);
          } else {
            move(row, added + 28);
            slide(glass, [{ inset: `${h - 30}px ${mine ? 0 : w - 30}px 0 ${mine ? w - 30 : 0}px`, borderRadius: "18px" }, {}]);
          }
          row.querySelectorAll("[data-ink]").forEach((ink) => slide(ink, [{ opacity: 0 }, {}], { duration: 260, delay: 100, easing: "ease-out", fill: "backwards" }));
        } else if (before !== undefined && !jumped) move(row, before - top + shift);
        else if (ids[i] === TYPING && notes.stuck) move(row, row.offsetHeight + 12);
      });
    }
    notes.ready = true;
    notes.writing = typing;
    notes.width = thread.offsetWidth;
    notes.known = new Set(ids.filter((id) => id !== TYPING));
    look(rows, sync);
  };

  const older = () => {
    const [box, notes] = [frame.current, book.current];
    const oldest = messages[0]?.id ?? "";
    if (box && onOlder && oldest && notes.asked !== oldest && box.scrollHeight + box.scrollTop < box.clientHeight * 2) {
      notes.asked = oldest;
      onOlder();
    }
  };

  const again = useRef(settle);
  useLayoutEffect(() => {
    again.current = settle;
    settle(false);
    older();
  });

  useEffect(() => {
    const observer = new ResizeObserver(() => again.current(true));
    if (list.current) observer.observe(list.current);
    if (frame.current) observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const onScroll = () => {
    const [box, notes] = [frame.current, book.current];
    if (!box) return;
    notes.stuck = -box.scrollTop < CLOSE;
    if (notes.stuck !== (left === null)) setLeft(notes.stuck ? null : (last?.id ?? ""));
    look(rowsOf(), true);
    older();
  };

  const toLatest = () => {
    const box = frame.current;
    if (!box) return;
    // Limits the smooth scroll to one view.
    if (-box.scrollTop > box.clientHeight) box.scrollTop = -box.clientHeight;
    box.scrollTo({ top: 0, behavior: calm() ? "instant" : "smooth" });
    box.focus({ preventScroll: true });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    const button = (event.target as HTMLElement).closest<HTMLElement>("[data-react]");
    if (!step || !button || button.getAttribute("aria-expanded") === "true") return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-react]")];
    event.preventDefault();
    buttons[buttons.indexOf(button) + step]?.focus();
  };

  const mineGlass = mineTint ?? (light ? "dark" : "light");
  const theirGlass = tint ?? (light ? "light" : "dark");

  return (
    <div className={cn("relative h-[460px] w-[400px] max-w-full text-white light:text-ink", className)}>
      {/* Reversed column, so the thread is at the bottom on first paint, before hydration. */}
      <div
        ref={frame}
        role="log"
        aria-label={label}
        aria-relevant="additions"
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        className="absolute inset-0 flex flex-col-reverse overflow-x-hidden overflow-y-auto overscroll-contain rounded-[20px] outline-none [overflow-anchor:none] [scrollbar-color:rgb(255_255_255/0.24)_transparent] [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-white/60 light:[scrollbar-color:rgb(5_5_7/0.24)_transparent] light:focus-visible:ring-ink/45"
      >
        <GlassMerge distance={MERGE}>
          <ol ref={list} className="relative w-full shrink-0 px-2 pt-2 pb-3">
            {messages.map((message, i) => {
              const back = messages.length - 1 - i;
              const mine = message.from === me;
              const next = messages[i + 1];
              const starts = !together(messages[i - 1], message);
              const loose = Boolean(messages[i - 1]?.reactions?.length);
              const ends = next ? !together(message, next) : !(typing === message.from && message.status !== "failed");
              return (
                <Row
                  key={message.id}
                  message={message}
                  name={nameOf(message.from)}
                  title={crowd && !mine && starts}
                  mine={mine}
                  first={i === 0}
                  starts={starts}
                  ends={ends}
                  loose={loose}
                  seen={back >= near[0] - 1 && back <= near[1] + 1}
                  status={message.id === lastMine}
                  tint={mine ? mineGlass : theirGlass}
                  frost={frost}
                  layer={layer}
                  dark={mine && light && mineGlass === "dark"}
                  labels={labels}
                  emojis={emojis}
                  tabStop={message.id === tabStop}
                  onCurrent={setCurrent}
                  onReact={onReact}
                  onRetry={onRetry}
                />
              );
            })}
            {typing ? <Typing joined={last?.from === typing && last.status !== "failed"} first={!last} glass={{ frost, layer, tint: typing === me ? mineGlass : theirGlass }} mine={typing === me} /> : null}
          </ol>
        </GlassMerge>
      </div>
      {left === null ? null : (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-40 flex justify-center">
          {/* On the front canvas, so the thread does not show through the button. */}
          <Glass
            as="button"
            type="button"
            tint={light ? "light" : "dark"}
            frost={16}
            layer={Math.max(layer + 2, 10)}
            aria-label={SAYS.latest(unseen)}
            onClick={toLatest}
            className="pointer-events-auto flex h-10 min-w-10 animate-fade-in items-center justify-center gap-1.5 rounded-full px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-white/60 light:focus-visible:ring-ink/45"
          >
            <GlassContent>
              <ArrowDown size={16} strokeWidth={1.75} />
            </GlassContent>
            {unseen ? <GlassContent className="num-dot text-[17px] leading-none text-glass-accent light:text-ink">{unseen}</GlassContent> : null}
          </Glass>
        </div>
      )}
      <p role="status" className="sr-only">
        {typing ? SAYS.writing(nameOf(typing)) : failed ? SAYS.failed : ""}
      </p>
    </div>
  );
}

type Look = { tint: GlassTint; frost: number; layer: number };

type RowProps = Look & {
  message: ChatMessage;
  name: string;
  title: boolean;
  mine: boolean;
  first: boolean;
  starts: boolean;
  ends: boolean;
  loose: boolean;
  seen: boolean;
  status: boolean;
  dark: boolean;
  labels?: Partial<typeof LABELS>;
  emojis: readonly string[];
  tabStop: boolean;
  onCurrent: (id: string) => void;
  onReact?: (id: string, emoji: string) => void;
  onRetry?: (id: string) => void;
};

const Row = memo(function Row({ message, name, title, mine, first, starts, ends, loose, seen, status, tint, frost, layer, dark, labels, emojis, tabStop, onCurrent, onReact, onRetry }: RowProps) {
  const { id, text, time, day, error, reactions = [] } = message;
  const glass = { tint, frost, layer };
  const words = { ...LABELS, ...labels };
  const [picking, setPicking] = useState(false);
  const failed = message.status === "failed";
  const state = status && message.status ? words[message.status] : "";
  const [above, below] = [!starts && !loose, !ends && !reactions.length];
  const corners = cn("rounded-[18px]", above && (mine ? "rounded-tr-[4px]" : "rounded-tl-[4px]"), below && (mine ? "rounded-br-[4px]" : "rounded-bl-[4px]"));
  const quiet = "text-[11px] leading-4 text-white/88 light:text-ink light:[text-shadow:0_0_8px_rgb(245_245_247/0.6)]";

  const onTap = (event: MouseEvent) => {
    if (!onReact || !matchMedia("(hover: none)").matches || (event.target as HTMLElement).closest("a, button") || !getSelection()?.isCollapsed) return;
    setPicking(true);
  };

  return (
    <li data-row={id} data-mine={mine ? "" : undefined} data-from={message.from} className={cn("relative flex flex-col", mine ? "items-end" : "items-start", first ? "" : starts ? "mt-[18px]" : "mt-[2px]")}>
      {day ? <p className={cn(quiet, "w-full pt-1 pb-4 text-center")}>{day}</p> : null}
      {title ? (
        <p aria-hidden="true" data-ink="" className={cn(quiet, "px-3.5 pb-1")}>
          {name}
        </p>
      ) : null}
      <div data-edge="" className={cn("group/bubble relative max-w-[80%] min-w-9", reactions.length > 0 && "mb-4")}>
        {seen ? (
          <Glass
            {...glass}
            aria-hidden="true"
            data-bubble=""
            className={cn(
              "absolute inset-0 opacity-(--edge,1) transition-[border-radius] duration-300 motion-reduce:transition-none",
              corners,
              message.status === "sending" && "opacity-[calc(var(--edge,1)*0.55)]",
            )}
          />
        ) : null}
        <div data-ink="" dir="auto" onClick={onTap} className={cn("relative px-3.5 py-2 opacity-(--edge,1) text-[14px] leading-5 [overflow-wrap:anywhere] whitespace-pre-wrap", dark && SMOKED)}>
          <span className="sr-only select-none">{`${name}${time ? `, ${time}` : ""}: `}</span>
          {typeof text === "string" ? linked(text) : text}
        </div>
        <div className={cn("absolute top-1/2 flex -translate-y-1/2", mine ? "right-full mr-1" : "left-full ml-1")}>
          {onReact && (seen || tabStop) ? (
            <Popover open={picking} onOpenChange={setPicking}>
              <PopoverTrigger {...asChild}>
                <button
                  type="button"
                  data-react=""
                  tabIndex={tabStop ? 0 : -1}
                  aria-label={SAYS.react(name)}
                  onFocus={() => onCurrent(id)}
                  className="grid size-9 place-items-center rounded-full text-white/88 opacity-0 transition-opacity outline-none group-hover/bubble:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white/60 data-[state=open]:opacity-100 light:text-ink/90 light:focus-visible:ring-ink/45"
                >
                  <SmilePlus size={17} strokeWidth={1.6} />
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" sideOffset={4} collisionPadding={8} align={mine ? "end" : "start"} aria-label={SAYS.react(name)} className="w-auto flex-row gap-0 rounded-full p-1">
                {emojis.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-pressed={reactions.some((reaction) => reaction.emoji === emoji && reaction.mine)}
                    onClick={() => {
                      setPicking(false);
                      onReact(id, emoji);
                    }}
                    className="grid size-10 place-items-center rounded-full text-[19px] leading-none transition-colors outline-none hover:bg-white/14 focus-visible:ring-2 focus-visible:ring-white/60 aria-pressed:bg-white/14 light:hover:bg-ink/8 light:focus-visible:ring-ink/45 light:aria-pressed:bg-ink/8"
                  >
                    {emoji}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          ) : null}
        </div>
        {reactions.length ? (
          <div className={cn("absolute -bottom-4 flex", mine ? "-left-2.5" : "-right-2.5")}>
            <div className="relative flex h-[26px] items-center rounded-full px-1 transition-[translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none starting:-translate-y-3">
              {seen ? <Glass {...glass} aria-hidden="true" className="absolute inset-0 rounded-full opacity-(--edge,1)" /> : null}
              {reactions.map(({ emoji, count = 1, mine: picked }) => {
                const inside = (
                  <>
                    {emoji}
                    {count > 1 ? <span className={cn("text-[11px] tabular-nums", dark && "text-white")}>{count}</span> : null}
                  </>
                );
                const look = "relative flex opacity-(--edge,1) h-[26px] items-center gap-1 px-1 text-[13px] leading-none";
                return onReact ? (
                  <button
                    key={emoji}
                    type="button"
                    aria-pressed={Boolean(picked)}
                    aria-label={`${emoji} ${count}`}
                    onClick={() => onReact(id, emoji)}
                    className={cn(look, "rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/60 light:focus-visible:ring-ink/45 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-1 [@media(pointer:coarse)]:after:-inset-y-2")}
                  >
                    {inside}
                  </button>
                ) : (
                  <span key={emoji} className={look}>
                    {inside}
                  </span>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
      {failed ? (
        <div data-ink="" className={cn(quiet, "flex max-w-full items-center gap-1.5 px-3.5 pt-1")}>
          <CircleAlert size={13} strokeWidth={2} aria-hidden="true" className="shrink-0 text-[#ff8a7d] light:text-[#8f150c]" />
          <span className="min-w-0">{error ?? words.failed}</span>
          {onRetry ? (
            <button
              type="button"
              onClick={(event) => {
                // The button is about to unmount, so move the focus to the thread.
                event.currentTarget.closest<HTMLElement>("[role=log]")?.focus({ preventScroll: true });
                onRetry(id);
              }}
              className="relative ml-0.5 shrink-0 rounded-full underline decoration-white/40 underline-offset-3 outline-none after:absolute after:-inset-x-2 after:-inset-y-3 focus-visible:ring-2 focus-visible:ring-white/60 light:decoration-ink/40 light:focus-visible:ring-ink/45"
            >
              {words.retry}
            </button>
          ) : null}
        </div>
      ) : (ends && time) || state ? (
        <p data-ink="" className={cn(quiet, "px-3.5 pt-1 tabular-nums")}>
          {ends && time ? <span aria-hidden="true">{state ? `${time} · ` : time}</span> : null}
          {state}
        </p>
      ) : null}
    </li>
  );
});

function Typing({ joined, first, mine, glass }: { joined: boolean; first: boolean; mine: boolean; glass: Look }) {
  const row = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const drops = [...(row.current?.querySelectorAll("[data-drop]") ?? [])];
    if (calm() || drops.length < 3) return;
    const near = (x: number, from: number) => [
      { transform: "translateX(0)", offset: 0, easing: "ease-in-out" },
      { transform: "translateX(0)", offset: from, easing: "ease-in-out" },
      { transform: `translateX(${x}px)`, offset: from + 0.22, easing: "ease-in-out" },
      { transform: "translateX(0)", offset: from + 0.5, easing: "ease-in-out" },
      { transform: "translateX(0)", offset: 1 },
    ];
    const timing = { duration: 1500, iterations: Infinity };
    const moves = [drops[0].animate(near(8, 0), timing), drops[2].animate(near(-8, 0.45), timing)];
    return () => moves.forEach((move) => move.cancel());
  }, []);

  return (
    <li ref={row} data-row={TYPING} aria-hidden="true" className={cn("flex", mine ? "justify-end" : "justify-start", first ? "" : joined ? "mt-[2px]" : "mt-[18px]")}>
      <div className="relative" style={{ height: LINE, width: DOTS[2] + DOT + DOTS[0] }}>
        <GlassMerge distance={8}>
          {DOTS.map((x) => (
            <Glass key={x} {...glass} data-drop="" className="absolute animate-fade-in rounded-full" style={{ left: x, top: (LINE - DOT) / 2, width: DOT, height: DOT }}>
              <span className="absolute inset-[5px] rounded-full bg-white/80 light:bg-ink/65" />
            </Glass>
          ))}
        </GlassMerge>
      </div>
    </li>
  );
}

/** Turns URLs into links and leaves out the punctuation that follows them. */
function linked(text: string): ReactNode {
  return text.split(/(https?:\/\/[^\s<>"]*[^\s<>"'.,:;!?)\]])/g).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="nofollow ugc noopener noreferrer" className="rounded-sm underline decoration-current/40 underline-offset-3 transition-colors outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-current/60">
        {part.replace(/^https?:\/\/(www\.)?/, "")}
      </a>
    ) : (
      part
    ),
  );
}
