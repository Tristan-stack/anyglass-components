"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import { Aura, Glass, GlassLight, GlassMerge, useGlassMode, useGlassTheme, type GlassTint } from "@anyglass/react";
import { Button } from "@/components/anyglass/button";
import { cn } from "@/lib/utils";

type DropTimerProps = {
  /** In seconds. Changing it restarts the timer. */
  duration: number;
  /** Shown under the time and used as the accessible name. */
  label?: string;
  /** Controlled mode. Set back to `true` after the end to restart. */
  running?: boolean;
  /** `true` starts the timer on mount. */
  defaultRunning?: boolean;
  /** Called by the buttons, and with `false` at the end. */
  onRunningChange?: (running: boolean) => void;
  /** Seconds already elapsed on mount. Defaults to 0. */
  defaultElapsed?: number;
  /** Called once, when the time is up. */
  onEnd?: () => void;
  /** Called by the restart button. Change `duration` in it to alternate work and breaks. */
  onTurnOver?: () => void;
  /** Width in px. Defaults to 176. Below 120, the label is only read by screen readers. */
  size?: number;
  /** Shows the start and restart buttons. Defaults to `true`. */
  controls?: boolean;
  /** Text of the restart button. Defaults to "Turn over". */
  turnLabel?: string;
  /** Color of the light in the falling drop. */
  light?: string;
  /** Glass tint. Defaults to `light`. */
  tint?: GlassTint;
  /** Lens strength. Defaults to 0.9. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 4. */
  frost?: number;
  /** Glass layer. Defaults to 0 (in the page). */
  layer?: number;
  className?: string;
};

/** Screen reader strings. */
const SAYS = {
  start: "Start",
  pause: "Pause",
  again: "Start again",
  started: (label: string, time: string) => `${label} started. ${time}.`,
  half: (time: string) => `Half way. ${time} left.`,
  minute: "1 minute left.",
  end: (label: string) => `${label}: time is up.`,
  left: (label: string, time: string) => `${label}, ${time} left`,
  units: [
    ["hour", "hours"],
    ["minute", "minutes"],
    ["second", "seconds"],
  ],
} as const;

/** Animation state. `left` is in ms, the rest goes from 0 to 1. */
type Frame = {
  low: number;
  left: number;
  hang: number;
  thread: readonly [number, number];
  fall: number | null;
  text: number;
  turn: { from: number; at: number } | null;
};

/** All durations in ms. */
const EVERY = 5000;
const FALL = 1100;
const TURN = 760;
const HANG = 620;
const THREAD = 340;
const CROSS = 420;
/** Number of steps with reduced motion. */
const STEPS = 20;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const mix = (from: number, to: number, at: number) => from + (to - from) * at;
const settle = (at: number) => 1 - (1 - clamp(at)) ** 4;
const carry = (at: number) => (clamp(at) < 0.5 ? 4 * clamp(at) ** 3 : 1 - (-2 * clamp(at) + 2) ** 3 / 2);

function clockOf(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const two = (value: number) => String(value).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}:${two(seconds % 60)}` : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(seconds % 60)}`;
}

function spoken(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const said = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].flatMap((count, i) => (count > 0 ? `${count} ${SAYS.units[i][count > 1 ? 1 : 0]}` : []));
  return said.join(" ") || `0 ${SAYS.units[2][1]}`;
}

function still(total: number, gone: number, running: boolean): Frame {
  const low = clamp(gone / total);
  return { low, left: total - gone, hang: 1, thread: running && low > 0 ? [0, 1] : [1, 1], fall: null, text: low >= 0.5 ? 1 : 0, turn: null };
}

function shapeOf({ low, hang, thread, fall, turn }: Frame, size: number) {
  const full = size / 2;
  const gap = size * 0.21;
  const height = 2 * Math.SQRT2 * full + gap;
  // Radii use square roots to keep the total area constant.
  const at = (share: number) => {
    const top = full * Math.sqrt(1 - share);
    const bottom = full * Math.sqrt(share);
    const start = (height - 2 * (top + bottom) - gap) * share;
    return { top: { y: start + top, r: top }, bottom: { y: start + 2 * top + gap * hang + bottom, r: bottom } };
  };
  let { top, bottom } = at(turn ? turn.from : low);
  if (turn) {
    const share = mix(turn.from, turn.from >= 0.5 ? 1 : 0, turn.at);
    top = { y: turn.from >= 0.5 ? top.y : mix(top.y, full, turn.at), r: full * Math.sqrt(1 - share) };
    bottom = { y: mix(bottom.y, full, turn.at), r: full * Math.sqrt(share) };
  }
  const from = top.y + top.r;
  const to = bottom.y - bottom.r;
  const wide = Math.max(4, size * 0.028);
  const line = to > from && thread[1] > thread[0] ? { y: mix(from, to, thread[0]) - 3, h: (to - from) * (thread[1] - thread[0]) + 6, wide } : null;
  const bead = size * 0.036;
  const drop = fall === null ? null : { r: bead * settle(fall / 0.5), y: mix(from - bead * 1.2, to + bead * 1.4, clamp((fall - 0.2) / 0.8) ** 2) };
  const lit = drop && line ? clamp((drop.y - from) / (bead * 2)) * clamp((to - drop.y) / (bead * 2)) : 0;
  return { height, top, bottom, line, drop, lit };
}

/**
 * An hourglass timer made of two glass drops, with the remaining time in the larger one. It stays accurate in
 * a background tab.
 *
 * @example
 * <DropTimer duration={25 * 60} label="Focus" onEnd={ring} />
 */
export function DropTimer({
  duration,
  label = "Timer",
  running: controlled,
  defaultRunning = false,
  onRunningChange,
  defaultElapsed = 0,
  onEnd,
  onTurnOver,
  size = 176,
  controls = true,
  turnLabel = "Turn over",
  light,
  tint = "light",
  lens = 0.9,
  frost = 4,
  layer,
  className,
}: DropTimerProps) {
  const gl = useGlassMode() === "gl";
  const theme = useGlassTheme();
  const total = Math.max(1, duration) * 1000;
  const [internal, setInternal] = useState(defaultRunning);
  const running = controlled ?? internal;
  const [frame, setFrame] = useState(() => still(total, Math.min(defaultElapsed * 1000, total), running));
  const [said, setSaid] = useState("");
  const [turns, setTurns] = useState(0);
  /** `since` is `null` while paused. `turn`, `hang`, `thread`, `fall` and `text` hold animation start times. */
  const clock = useRef({
    gone: Math.min(defaultElapsed * 1000, total),
    since: null as number | null,
    total,
    ran: running,
    fresh: defaultElapsed <= 0,
    ended: defaultElapsed * 1000 >= total,
    low: 0,
    left: 0,
    turn: null as { at: number; from: number; left: number } | null,
    hang: null as number | null,
    thread: null as { at: number; opens: boolean } | null,
    fall: null as number | null,
    text: null as { at: number; to: 0 | 1 } | null,
  });

  const calls = useRef({ onRunningChange, onEnd });
  useEffect(() => {
    calls.current = { onRunningChange, onEnd };
  });

  const turnClock = () => {
    const now = Date.now();
    const c = clock.current;
    c.turn ??= c.low > 0 ? { at: now, from: c.low, left: c.left } : null;
    c.gone = 0;
    c.fresh = true;
    c.ended = false;
    c.fall = null;
    if (c.since !== null) c.since = now;
  };
  const change = (next: boolean) => {
    setInternal(next);
    if (next !== running) onRunningChange?.(next);
  };
  const turnOver = () => {
    turnClock();
    setTurns(turns + 1);
    change(true);
    onTurnOver?.();
  };

  useEffect(() => {
    const c = clock.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let request = 0;
    const start = Date.now();

    if (c.total !== total) {
      if (!c.turn) turnClock();
      c.total = total;
      c.gone = 0;
      c.fresh = true;
    }
    if (running) {
      if (!c.ran && c.gone >= total) turnClock();
      if (c.fresh && !c.turn) c.hang = start;
      else if (!c.ran && !c.turn) c.thread = { at: start, opens: true };
      if (c.fresh) setSaid(SAYS.started(label, spoken(total)));
      c.fresh = false;
      c.since = start;
    } else if (c.ran && !c.ended) {
      c.thread = { at: start, opens: false };
    }
    c.ran = running;

    const step = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(request);
      const now = Date.now();
      const moves = !calm.matches;
      const before = c.gone;
      if (c.since !== null) {
        c.gone = Math.min(c.gone + Math.max(0, now - c.since), total);
        c.since = now;
      }
      const { gone } = c;
      const left = total - gone;

      if (c.since !== null) {
        const past = (mark: number) => before < mark && gone >= mark;
        if (gone >= total) setSaid(SAYS.end(label));
        else if (total > 120_000 && past(total - 60_000)) setSaid(SAYS.minute);
        else if (total >= 20_000 && past(total / 2)) setSaid(SAYS.half(spoken(left)));
      }

      const way = (at: number | null | undefined, ms: number) => (at == null || !moves || now - at >= ms ? null : Math.max(0, now - at) / ms);

      const turning = way(c.turn?.at, TURN);
      if (c.turn && turning === null) {
        c.turn = null;
        c.hang = c.since === null ? null : now;
        c.text = null;
        c.thread = null;
      }
      const hanging = c.turn ? null : way(c.hang, HANG);
      const hang = hanging === null ? 1 : settle(hanging);
      const share = gone / total;
      const low = moves ? share * hang : gone >= total ? 1 : Math.floor(share * STEPS) / STEPS;

      if (gone >= total && c.since !== null) c.thread = { at: now, opens: false };
      const threading = way(c.thread?.at, THREAD);
      const held = c.since !== null && low > 0 && gone < total;
      const pull = threading === null ? 1 : settle(threading);
      const thread: Frame["thread"] = held ? [0, c.thread?.opens ? pull : 1] : c.thread && !c.thread.opens ? [pull, 1] : [1, 1];

      const next = EVERY - (gone % EVERY);
      if (held && moves && c.fall === null && next <= FALL && next > FALL - 200 && threading === null && hanging === null && left > next && share > 0.002) c.fall = now;
      const falling = way(c.fall, FALL);
      if (falling === null) c.fall = null;

      const to = low >= 0.5 ? 1 : 0;
      if (c.text?.to !== to) c.text = { at: c.text && !c.turn ? now : 0, to };
      const crossing = way(c.text.at, CROSS);

      const shown = c.turn && turning !== null ? mix(c.turn.left, left, settle(turning)) : left;
      c.low = c.turn ? c.turn.from : low;
      c.left = shown;
      setFrame({
        low,
        left: shown,
        hang,
        thread: c.turn ? [0, 1] : thread,
        fall: falling,
        text: crossing === null ? to : to ? crossing : 1 - crossing,
        turn: c.turn && turning !== null ? { from: c.turn.from, at: carry(turning) } : null,
      });

      if (gone >= total && c.since !== null) {
        c.since = null;
        c.ended = true;
        setInternal(false);
        calls.current.onRunningChange?.(false);
        calls.current.onEnd?.();
      }

      // Every frame during an animation, otherwise at the next visible change.
      if (moves && !document.hidden && (turning !== null || hanging !== null || threading !== null || falling !== null || crossing !== null)) {
        request = requestAnimationFrame(step);
      } else if (c.since !== null) {
        const speed = ((size / total) * 0.25) / Math.sqrt(Math.max(Math.min(share, 1 - share), 0.001)) + size / total / 2;
        const wait = Math.min(left % 1000 || 1000, moves ? 0.2 / speed : 1000, moves && next > FALL ? next - FALL : 1000);
        if (wait < 20 && !document.hidden) request = requestAnimationFrame(step);
        else timer = window.setTimeout(step, Math.max(wait, 4));
      }
    };
    // Timers are throttled in a hidden tab, so sync again when it comes back.
    document.addEventListener("visibilitychange", step);
    request = requestAnimationFrame(step);
    if (document.hidden) step();
    return () => {
      document.removeEventListener("visibilitychange", step);
      window.clearTimeout(timer);
      cancelAnimationFrame(request);
      if (c.since !== null) c.gone = Math.min(c.gone + Math.max(0, Date.now() - c.since), total);
      c.since = null;
    };
  }, [running, total, turns, label, size]);

  const shape = shapeOf(frame, size);
  const done = frame.left <= 0;
  const figures = clockOf(frame.left);
  const named = size >= 120;
  const font = Math.min(size * (named ? 0.2 : 0.24), (size * 0.94) / figures.length);
  const carried = frame.turn ? (frame.turn.from >= 0.5 ? 1 : 0) : frame.text;
  const lower = carried >= 0.5;
  const away = frame.turn ? 1 : Math.abs(2 * carried - 1);
  const glass = { tint, lens, frost, layer } as const;

  const circle = (piece: { y: number; r: number } | null): CSSProperties =>
    piece && piece.r > 0.5
      ? { left: size / 2 - piece.r, top: piece.y - piece.r, width: piece.r * 2, height: piece.r * 2 }
      : { left: size / 2, top: 0, width: 1, height: 1, visibility: "hidden" };

  return (
    <div role="group" aria-label={label} className={cn("flex w-max flex-col items-center gap-6 text-white light:text-ink", className)}>
      <div className="relative" style={{ width: size, height: shape.height }}>
        <GlassMerge distance={size * 0.13}>
          <Glass {...glass} bezel={Math.max(shape.top.r * 0.42, 2)} aria-hidden="true" className={cn("absolute rounded-full", gl && "shadow-none")} style={circle(shape.top)} />
          <Glass {...glass} bezel={Math.max(shape.bottom.r * 0.42, 2)} aria-hidden="true" className={cn("absolute rounded-full", gl && "shadow-none")} style={circle(shape.bottom)} />
          <Glass
            {...glass}
            aria-hidden="true"
            className={cn("absolute rounded-full", gl && "shadow-none")}
            style={shape.line ? { left: (size - shape.line.wide) / 2, top: shape.line.y, width: shape.line.wide, height: shape.line.h } : { left: size / 2, top: 0, width: 1, height: 1, visibility: "hidden" }}
          />
          <Glass {...glass} aria-hidden="true" className={cn("absolute rounded-full", gl && "shadow-none")} style={circle(shape.drop)}>
            <GlassLight>
              <Aura color={light ?? (theme === "light" ? "#98c200" : "#d7ff3f")} spread={1} blur={size * 0.012} className="inset-[22%]" style={{ opacity: shape.lit }} />
            </GlassLight>
          </Glass>
        </GlassMerge>
        <div
          role="timer"
          aria-label={SAYS.left(label, spoken(frame.left))}
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center"
          style={{ transform: `translateY(${(lower ? shape.bottom : shape.top).y}px) translateY(-50%) translateY(${(lower ? -1 : 1) * (1 - away) * 12}px)`, opacity: away }}
        >
          <span aria-hidden="true" className="num-dot flex leading-none tracking-[-0.04em]" style={{ fontSize: font }}>
            {figures.split(":").map((part, i) => (
              <Fragment key={i}>
                {i > 0 ? (
                  <span className="flex w-[0.42em] flex-col items-center justify-center gap-[0.2em] pr-[0.04em]">
                    <span className="size-[0.085em] rounded-full bg-current" />
                    <span className="size-[0.085em] rounded-full bg-current" />
                  </span>
                ) : null}
                {part}
              </Fragment>
            ))}
          </span>
          {named ? <span aria-hidden="true" className="mt-1.5 text-[12px] leading-4 text-white/85 light:text-ink/85">{label}</span> : null}
        </div>
      </div>
      {controls ? (
        <div className="flex gap-2">
          <Button layer={layer} aria-label={running ? SAYS.pause : done ? SAYS.again : SAYS.start} onClick={() => (done && !running ? turnOver() : change(!running))} className="size-10 px-0">
            {running ? <Pause size={16} strokeWidth={1.75} /> : <Play size={16} strokeWidth={1.75} className="translate-x-px" />}
          </Button>
          <Button variant="glass" layer={layer} onClick={turnOver} className="h-10 px-4">
            {turnLabel}
          </Button>
        </div>
      ) : null}
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}
