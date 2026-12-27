"use client";

import { Children, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Minus } from "lucide-react";
import { Aura, Glass, GlassLight, GlassMerge, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type StepState = "done" | "upcoming" | "error" | "disabled";

export type Step = {
  label: string;
  /** Shown under the label by the vertical stepper. */
  description?: string;
  /** Defaults to `done` before the current step and `upcoming` after it. The current step can be in `error`. */
  state?: StepState;
};

type StepperProps = {
  steps: Step[];
  /** Read by screen readers, for example `"Set up your workspace"`. */
  label: string;
  /** Index of the current step (controlled). `steps.length` once all are done. */
  value?: number;
  /** Initial step when uncontrolled. Defaults to 0. */
  defaultValue?: number;
  /** Called with the index of the pressed step. With `value` and no handler, the steps are read-only. */
  onValueChange?: (value: number) => void;
  /** `vertical` also shows the descriptions. */
  orientation?: "horizontal" | "vertical";
  /** `false` makes every step reachable. By default, only steps that are done or in error. */
  linear?: boolean;
  /** Color of the light on the current step. Defaults to white, or the dark accent on a light page. */
  light?: string;
  /** Tint of the current step. Defaults to `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 2. */
  frost?: number;
  /** Magnifies and bends what is behind the current step. `true` or a strength. */
  lens?: boolean | number;
  /** Glass layer. Defaults to the layer of the parent glass. The current step uses the next one. */
  layer?: number;
  className?: string;
};

const WORDS = {
  step: (step: number, count: number) => `step ${step} of ${count}`,
  current: "current",
  done: "completed",
  upcoming: "not started",
  error: "has an error",
  disabled: "unavailable",
};

/** px */
const NODE = 32;
const DROP = 40;
const BOX = 44;
const THREAD = 4;
const STREAM = 9;
const TIED = 12;
/** ms, plus an extra for each step crossed. */
const FLOW = 440;
const FURTHER = 40;
const WRONG = "#ff4a3d";

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Eased progress, from 0 to 1, of a move that runs between `from` and `to`. */
const during = (time: number, from: number, to: number) => 1 - (1 - clamp((time - from) / (to - from), 0, 1)) ** 3;

/** By number of steps: the container width under which only the current label fits. */
const NAMES = [
  "",
  "",
  "@max-[160px]:[--names:none] @max-[160px]:[--line:flex]",
  "@max-[240px]:[--names:none] @max-[240px]:[--line:flex]",
  "@max-[320px]:[--names:none] @max-[320px]:[--line:flex]",
  "@max-[400px]:[--names:none] @max-[400px]:[--line:flex]",
  "@max-[480px]:[--names:none] @max-[480px]:[--line:flex]",
  "@max-[560px]:[--names:none] @max-[560px]:[--line:flex]",
];
const MANY = "@max-[640px]:[--names:none] @max-[640px]:[--line:flex]";

type Glassful = { fills: number[]; low: number; high: number };

const at = (index: number, count: number): Glassful => ({ fills: Array.from({ length: count }, (_, i) => (i === index ? 1 : 0)), low: index, high: index });

const fillStyle = (fill: number) => ({ "--fill": `${fill}`, visibility: fill * DROP > STREAM ? "visible" : "hidden" }) as CSSProperties;

/**
 * A glass stepper, horizontal or vertical. Completed steps are clickable.
 * Pair it with `StepperPanels` for the content.
 *
 * @example
 * <Stepper label="Set up your workspace" steps={[{ label: "Profile" }, { label: "Workspace" }, { label: "Review" }]} value={step} onValueChange={setStep} />
 */
export function Stepper({ steps, label, value, defaultValue = 0, onValueChange, orientation = "horizontal", linear = true, light, tint = "light", frost = 2, lens, layer, className }: StepperProps) {
  const [internal, setInternal] = useState(defaultValue);
  const count = steps.length;
  const current = clamp(value ?? internal, 0, count);
  const rest = Math.min(current, count - 1);
  const vertical = orientation === "vertical";
  const usable = onValueChange !== undefined || value === undefined;

  const drops = useRef<Array<HTMLElement | null>>([]);
  const streams = useRef<Array<HTMLElement | null>>([]);
  const glass = useRef<{ now: Glassful | null; to: number; frame: number }>({ now: null, to: rest, frame: 0 });
  /** Initial position for the server render. After that, only `draw` moves the glass. */
  const [start] = useState(rest);

  function draw({ fills, low, high }: Glassful) {
    drops.current.forEach((drop, i) => {
      if (!drop) return;
      const fill = fills[i] ?? 0;
      drop.style.setProperty("--fill", `${fill}`);
      drop.style.visibility = fill * DROP > STREAM ? "visible" : "hidden";
    });
    streams.current.forEach((stream, i) => {
      if (!stream) return;
      const [from, to] = [clamp(low - i, 0, 1), clamp(high - i, 0, 1)];
      stream.style.setProperty("--from", `${from}`);
      stream.style.setProperty("--to", `${to}`);
      stream.style.visibility = to - from > 0.001 ? "visible" : "hidden";
    });
  }

  useLayoutEffect(() => {
    const state = glass.current;
    const before = state.now;
    const settle = () => {
      state.now = at(rest, count);
      draw(state.now);
    };
    const same = state.to === rest;
    state.to = rest;
    if (!before || before.fills.length !== count || same || calm()) return settle();

    const far = Math.max(Math.abs(rest - before.low), Math.abs(rest - before.high));
    const time = FLOW + FURTHER * Math.max(0, far - 1);
    const leads = Math.abs(rest - before.high) <= Math.abs(rest - before.low) ? "high" : "low";
    let since = 0;
    const flow = (clock: number) => {
      since ||= clock - 1000 / 60;
      const t = Math.min((clock - since) / time, 1);
      const edge = (end: "low" | "high") => before[end] + (rest - before[end]) * (end === leads ? during(t, 0, 0.62) : during(t, 0.24, 0.94));
      state.now = {
        fills: before.fills.map((fill, i) => (i === rest ? fill + (1 - fill) * during(t, 0.3, 1) : fill * (1 - during(t, 0, 0.66)))),
        low: edge("low"),
        high: edge("high"),
      };
      draw(state.now);
      if (t < 1) state.frame = requestAnimationFrame(flow);
      else settle();
    };
    state.frame = requestAnimationFrame(flow);
    return () => cancelAnimationFrame(state.frame);
  }, [rest, count, orientation]);

  const stateOf = (step: Step, i: number): StepState | "current" => (i === current ? (step.state === "error" ? "error" : "current") : (step.state ?? (i < current ? "done" : "upcoming")));

  const now = steps[rest];
  const said = now ? `${now.label}, ${WORDS.step(rest + 1, count)}${current === count || now.state === "error" ? `, ${now.state === "error" ? WORDS.error : WORDS.done}` : ""}` : "";
  const [first] = useState(said);
  const [moved, setMoved] = useState(false);
  if (!moved && said !== first) setMoved(true);

  const go = (index: number) => {
    if (index === current) return;
    setInternal(index);
    onValueChange?.(index);
  };

  const day = useGlassTheme() === "light";
  const shine = light ?? (day ? "#98c200" : "#ffffff");
  const above = (layer ?? 0) + 1;
  return (
    <div className={cn("@container w-full text-white select-none light:text-ink", className)}>
      <div className={cn("[--line:none] [--names:block]", !vertical && (NAMES[count] ?? MANY))}>
        <GlassMerge distance={18}>
          <ol role="list" aria-label={label} className={cn("flex", vertical ? "flex-col" : "items-start")}>
            {steps.map((step, i) => {
              const state = stateOf(step, i);
              const here = i === current;
              const open = usable && !here && step.state !== "disabled" && (!linear || state === "done" || state === "error");
              const last = i === count - 1;
              const inside = (
                <>
                  <span className="relative grid shrink-0 place-items-center" style={{ width: BOX, height: BOX }}>
                    <Glass
                      as="span"
                      aria-hidden="true"
                      liquid={open}
                      tint={state === "done" ? "light" : "clear"}
                      frost={frost}
                      layer={layer}
                      className="absolute top-1/2 left-1/2 -translate-1/2 rounded-full"
                      style={{ width: NODE, height: NODE }}
                    >
                      {state === "error" ? <Shine color={WRONG} className="-inset-1 opacity-40 light:opacity-70" /> : null}
                    </Glass>
                    <Glass
                      as="span"
                      aria-hidden="true"
                      ref={(el: HTMLElement | null) => {
                        drops.current[i] = el;
                      }}
                      tint={tint}
                      frost={frost}
                      lens={lens}
                      layer={above}
                      className="absolute top-1/2 left-1/2 -translate-1/2 rounded-full"
                      style={{ width: `calc(var(--fill) * ${DROP}px)`, height: `calc(var(--fill) * ${DROP}px)`, ...fillStyle(i === start ? 1 : 0) }}
                    >
                      <Shine color={state === "error" ? WRONG : shine} spread={0.6} className="-inset-x-[15%] top-[60%] -bottom-[60%] opacity-70 light:-inset-[45%]" />
                    </Glass>
                    {/* The focus ring is a separate element: merged glass has no shadow. */}
                    <span aria-hidden="true" className="absolute inset-0.5 rounded-full group-focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.6)] light:group-focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.5)]" />
                    <Mark state={state} number={i + 1} />
                  </span>
                  <span className={cn("min-w-0", vertical ? "flex flex-col gap-0.5 pt-3" : "block w-full px-1.5 text-center")}>
                    <span
                      aria-hidden={!vertical || undefined}
                      className={cn(
                        "transition-colors duration-300",
                        vertical ? "block text-[15px] leading-5" : "text-[13px] leading-[17px] wrap-break-word [display:var(--names)]",
                        LOOKS[state],
                        open && "group-hover:text-white light:group-hover:text-ink",
                      )}
                    >
                      {step.label}
                    </span>
                    <span className="sr-only">{`${vertical ? "" : step.label}, ${WORDS.step(i + 1, count)}, ${WORDS[state]}${vertical && step.description ? ". " : ""}`}</span>
                    {vertical && step.description ? (
                      <span className={cn("block text-[13px] leading-[18px]", state === "disabled" ? "text-white/45 light:text-ink/45" : "text-white/80 light:text-ink/90")}>{step.description}</span>
                    ) : null}
                  </span>
                </>
              );
              const look = cn("group relative flex w-full outline-none", vertical ? "gap-3 text-left" : "flex-col items-center");
              return (
                <li key={i} className={cn("relative min-w-0", vertical ? !last && "pb-7" : "flex-1")}>
                  {last ? null : (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute"
                      style={vertical ? { left: BOX / 2, top: BOX / 2, bottom: -BOX / 2 } : { top: BOX / 2, left: "50%", width: "100%" }}
                    >
                      <Glass
                        as="span"
                        tint={state === "done" ? "light" : "clear"}
                        frost={frost}
                        layer={layer}
                        className={cn("absolute rounded-full", vertical ? "-translate-x-1/2" : "-translate-y-1/2")}
                        style={vertical ? { width: THREAD, top: TIED, bottom: TIED } : { height: THREAD, left: TIED, right: TIED }}
                      >
                        <Shine color={day ? "#050507" : "#ffffff"} className={state === "done" ? "-inset-1 opacity-40 light:opacity-55" : "-inset-1 opacity-0 light:opacity-15"} />
                      </Glass>
                      <Glass
                        as="span"
                        ref={(el: HTMLElement | null) => {
                          streams.current[i] = el;
                        }}
                        tint={tint}
                        frost={frost}
                        layer={above}
                        className={cn("invisible absolute rounded-full", vertical ? "-translate-x-1/2" : "-translate-y-1/2")}
                        style={
                          vertical
                            ? { width: STREAM, top: "calc(var(--from, 0) * 100%)", bottom: "calc((1 - var(--to, 0)) * 100%)" }
                            : { height: STREAM, left: "calc(var(--from, 0) * 100%)", right: "calc((1 - var(--to, 0)) * 100%)" }
                        }
                      >
                        <Shine color={shine} className="-inset-1 opacity-30 light:opacity-70" />
                      </Glass>
                    </span>
                  )}
                  {/* Same element before and after the press, to keep the focus. */}
                  {usable && (open || here) ? (
                    <button type="button" aria-current={here ? "step" : undefined} tabIndex={here ? -1 : undefined} onClick={() => go(i)} className={cn(look, open ? "cursor-pointer" : "cursor-default")}>
                      {inside}
                    </button>
                  ) : (
                    <span aria-current={here ? "step" : undefined} className={look}>
                      {inside}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </GlassMerge>
        {vertical || !now ? null : (
          <p aria-hidden="true" className="mt-1 items-baseline justify-center gap-2 text-[13px] leading-[17px] [display:var(--line)]">
            <span className="min-w-0 truncate">{now.label}</span>
            <span className="num-thin shrink-0 text-white/85 light:text-ink/90">{`${rest + 1} / ${count}`}</span>
          </p>
        )}
      </div>
      <p role="status" className="sr-only">
        {moved ? said : ""}
      </p>
    </div>
  );
}

function Shine({ color, spread = 1, className }: { color: string; spread?: number; className: string }) {
  return (
    <GlassLight>
      <Aura color={color} spread={spread} blur={0} className={className} />
    </GlassLight>
  );
}

const LOOKS: Record<StepState | "current", string> = {
  current: "text-white light:text-ink",
  done: "text-white/92 light:text-ink",
  upcoming: "text-white/85 light:text-ink/90",
  error: "text-[#ffa79d] light:text-ink",
  disabled: "text-white/45 light:text-ink/45",
};

function Mark({ state, number }: { state: StepState | "current"; number: number }) {
  return (
    <span aria-hidden="true" className={cn("relative grid place-items-center transition-colors duration-300", state === "error" || state === "upcoming" ? "text-white light:text-ink" : LOOKS[state])}>
      {state === "done" ? (
        <Check size={14} strokeWidth={1.75} />
      ) : state === "disabled" ? (
        <Minus size={14} strokeWidth={1.5} />
      ) : state === "error" ? (
        <span className="text-[15px] leading-none font-medium">!</span>
      ) : (
        <span className="num-thin text-[14px] leading-none">{number}</span>
      )}
    </span>
  );
}

type StepperPanelsProps = {
  /** Index of the current step, same as the `value` of `Stepper`. */
  value: number;
  /** One child per step, in order. An extra one is shown once all steps are done. */
  children: ReactNode;
  className?: string;
};

/**
 * The content of the steps, one panel at a time. All panels stay mounted, so the height
 * never changes and form values are kept.
 *
 * @example
 * <StepperPanels value={step}><Profile /><Workspace /><Review /></StepperPanels>
 */
export function StepperPanels({ value, children, className }: StepperPanelsProps) {
  const panels = Children.toArray(children);
  const shown = clamp(value, 0, panels.length - 1);
  const root = useRef<HTMLDivElement>(null);
  const before = useRef(shown);

  useLayoutEffect(() => {
    const way = Math.sign(shown - before.current);
    before.current = shown;
    if (!way || calm()) return;
    root.current?.children[shown]?.animate([{ transform: `translateX(${way * 14}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [shown]);

  return (
    <div ref={root} className={cn("grid w-full grid-cols-1", className)}>
      {panels.map((panel, i) => (
        <div key={i} inert={i !== shown} className={cn("col-start-1 row-start-1 min-w-0", i !== shown && "invisible")}>
          {panel}
        </div>
      ))}
    </div>
  );
}
