"use client";

import { Fragment, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Glass, GlassContent } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type LineChartPoint = {
  /** Date or name of the point, for example `"Mar 12"`. */
  label: string;
  value: number;
};

export type LineChartSeries = {
  /** Name in the legend and for screen readers, for example `"Previous month"`. */
  label: string;
  /** Matched with `data` by index. Extra points are ignored. */
  data: LineChartPoint[];
};

type LineChartProps = {
  /** Drawn left to right at equal distances. */
  data: LineChartPoint[];
  /** Name of the series for screen readers, for example `"Revenue"`. */
  label: string;
  /** Formats the values, for example `(value) => "$" + value`. */
  format?: (value: number) => string;
  /** Second series in a thinner line, for example the previous period. */
  compare?: LineChartSeries;
  /** Fills the area under the curve. Defaults to `true`. */
  area?: boolean;
  /** Total height in px. Defaults to 280. */
  height?: number;
  /** Controlled index of the selected point. */
  index?: number;
  /** Point selected at rest, the last one by default. */
  defaultIndex?: number;
  /** Called when the selected point changes, including the return to rest. */
  onIndexChange?: (index: number) => void;
  /** Displayed when there is no data. Defaults to `"No data yet"`. */
  empty?: string;
  /** Lens strength of the drop. Defaults to 2. */
  lens?: number;
  /** Glass layer of the curve, inherited by default. The drop uses the next one. */
  layer?: number;
  className?: string;
};

const DROP = 52;
const SMALL_DROP = 42;
const NARROW = 340;
const RIM = 5.5;
const HEAD = 52;
const FOOT = 26;
const WASH = 0.13;
const WIDTH = 560;
const LEAN = "translateX(calc(var(--part) * -100%))";
/** Time constant of the easing, in ms. */
const PACE = 65;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const round = (value: number) => Math.round(value * 100) / 100;
const plain = (value: number) => value.toLocaleString("en-US");

/** Monotone cubic interpolation (Steffen 1990), so the curve never overshoots the values. */
function slopes(values: number[]): number[] {
  const steps = values.slice(1).map((value, i) => value - values[i]);
  if (steps.length < 2) return values.map(() => steps[0] ?? 0);
  const inner = steps.slice(1).map((after, i) => {
    const before = steps[i];
    return (Math.sign(before) + Math.sign(after)) * Math.min(Math.abs(before), Math.abs(after), Math.abs(before + after) / 4);
  });
  const end = (step: number, next: number) => (3 * step - next) / 2;
  return [end(steps[0], inner[0]), ...inner, end(steps[steps.length - 1], inner[inner.length - 1])];
}

function heightAt(ys: number[], tangents: number[], part: number): number {
  const at = clamp(part, 0, 1) * (ys.length - 1);
  const i = Math.min(Math.floor(at), ys.length - 2);
  if (i < 0) return ys[0] ?? 0;
  const u = at - i;
  const v = 1 - u;
  return v * v * (1 + 2 * u) * ys[i] + u * v * v * tangents[i] + u * u * (3 - 2 * u) * ys[i + 1] - u * u * v * tangents[i + 1];
}

function pathOf(ys: number[], tangents: number[], left: number, step: number): string {
  return ys
    .map((y, i) => {
      const x = left + i * step;
      if (i === 0) return `M${round(x)} ${round(y)}`;
      return `C${round(x - (step * 2) / 3)} ${round(ys[i - 1] + tangents[i - 1] / 3)} ${round(x - step / 3)} ${round(y - tangents[i] / 3)} ${round(x)} ${round(y)}`;
    })
    .join("");
}

const decimals = (value: number) => Math.min(String(value).split(".")[1]?.length ?? 0, 9);

function scaleOf(values: number[]): number[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  if (low === high) return [low];
  const finest = Math.max(...values.map(decimals));
  const power = 10 ** Math.floor(Math.log10((high - low) / 3));
  for (const factor of [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10, 15, 20, 30]) {
    const step = factor * power;
    if (decimals(Number(step.toPrecision(12))) > finest) continue;
    const first = Math.ceil(low / step - 1e-9);
    const count = Math.floor(high / step + 1e-9) - first + 1;
    if (count <= 3) return Array.from({ length: Math.max(count, 0) }, (_, i) => Number(((first + i) * step).toPrecision(12)));
  }
  return [];
}

/**
 * A line chart with a glass drop that follows the pointer and displays the value of the point.
 *
 * @example
 * <LineChart
 *   label="Revenue"
 *   data={[{ label: "Mar 11", value: 3980 }, { label: "Mar 12", value: 4218 }]}
 *   format={(value) => `$${value.toLocaleString("en-US")}`}
 * />
 */
export function LineChart({
  data,
  label,
  format = plain,
  compare,
  area = true,
  height = 280,
  index,
  defaultIndex,
  onIndexChange,
  empty = "No data yet",
  lens = 2,
  layer,
  className,
}: LineChartProps) {
  const plot = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLDivElement>(null);
  const wash = useId();
  const [width, setWidth] = useState(0);
  const [internal, setInternal] = useState<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const kept = useRef<number | null>(null);
  const finger = useRef({ x: 0, reads: false });

  const last = data.length - 1;
  const rest = clamp(defaultIndex ?? last, 0, Math.max(last, 0));
  const current = clamp(index ?? internal ?? rest, 0, Math.max(last, 0));
  const point = data[current];
  const partOf = (at: number) => (last > 0 ? at / last : 0.5);
  const part = partOf(current);

  const values = data.map(({ value }) => value);
  const before = (compare?.data ?? []).slice(0, data.length).map(({ value }) => value);
  const all = [...values, ...before];
  const low = Math.min(...all);
  const high = Math.max(...all);
  const size = width > 0 && width < NARROW ? SMALL_DROP : DROP;
  const room = size / 2;
  const inner = Math.max(height - HEAD - FOOT, size);
  const yOf = (value: number) => (low === high ? inner / 2 : room + ((high - value) / (high - low)) * (inner - size));
  const w = width || WIDTH;
  const step = last > 0 ? (w - size) / last : 0;
  const ys = values.map(yOf);
  const tangents = slopes(ys);
  const line = pathOf(ys, tangents, room, step);
  const beforeYs = before.map(yOf);
  const ticks = data.length > 0 ? scaleOf(all).map((value) => ({ text: format(value), y: Math.round(yOf(value)) + 0.5 })) : [];
  const ground = low < 0 && high > 0 ? round(yOf(0)) : high <= 0 && low < 0 ? 0 : inner;

  useLayoutEffect(() => {
    const el = plot.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.offsetWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Animated through CSS variables, so the curve is not rendered on each frame.
  const [start] = useState(() => ({ "--part": part, "--y": `${round(heightAt(ys, tangents, part))}px` }) as CSSProperties);
  const at = useRef<{ part: number; y: number } | null>(null);
  const shape = ys.map(round).join(" ");
  useLayoutEffect(() => {
    const el = plot.current;
    const points = shape ? shape.split(" ").map(Number) : [];
    if (!el || points.length === 0) {
      at.current = null;
      return;
    }
    const leans = slopes(points);
    const from = matchMedia("(prefers-reduced-motion: reduce)").matches ? null : at.current;
    let now = from?.part ?? part;
    let off = from ? from.y - heightAt(points, leans, from.part) : 0;
    let time = 0;
    let frame = 0;
    const draw = (clock: number) => {
      const keep = time ? Math.exp((time - clock) / PACE) : 1;
      time = clock;
      now = part + (now - part) * keep;
      off *= keep;
      const still = Math.abs(now - part) < 0.0004 && Math.abs(off) < 0.2;
      if (still) [now, off] = [part, 0];
      at.current = { part: now, y: heightAt(points, leans, now) + off };
      el.style.setProperty("--part", `${now}`);
      el.style.setProperty("--y", `${at.current.y}px`);
      if (!still) frame = requestAnimationFrame(draw);
    };
    draw(0);
    return () => cancelAnimationFrame(frame);
  }, [part, shape]);

  const go = (to: number | null) => {
    setInternal(to);
    if ((to ?? rest) !== current) onIndexChange?.(to ?? rest);
  };
  const under = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / (box.width || 1)) * w;
    return step > 0 ? clamp(Math.round((x - room) / step), 0, last) : 0;
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    // Keeps draggable parents from taking the gesture.
    event.stopPropagation();
    finger.current = { x: event.clientX, reads: event.pointerType !== "touch" };
    if (event.pointerType !== "touch" && event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" && !finger.current.reads) {
      if (Math.abs(event.clientX - finger.current.x) < 5) return;
      finger.current.reads = true;
    }
    go(under(event));
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    kept.current = under(event);
    go(kept.current);
    setPressed(true);
    drop.current?.focus({ preventScroll: true });
  };
  const leave = () => go(kept.current);
  const blur = () => {
    setPressed(false);
    kept.current = null;
    go(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const page = Math.max(2, Math.round(last / 10));
    const to = {
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      PageUp: current + page,
      PageDown: current - page,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setPressed(false);
    kept.current = clamp(to, 0, last);
    go(kept.current);
  };

  const beforeValue = before[current];
  const along = `calc(${room}px + var(--part) * (100% - ${size}px))`;
  const quiet = "text-[11px] leading-4 whitespace-nowrap text-white/74 light:text-ink/80";

  return (
    <div role="group" aria-label={label} className={cn("relative w-full text-white select-none light:text-ink", className)} style={{ height }}>
      <div className="flex" style={{ paddingTop: HEAD, height: height - FOOT }}>
        <div aria-hidden="true" className={cn("relative shrink-0 tabular-nums", quiet, ticks.length > 0 && "pr-1.5")}>
          {ticks.map(({ text, y }) => (
            <Fragment key={y}>
              <span className="invisible block h-0">{text}</span>
              <span className="absolute left-0 -translate-y-1/2" style={{ top: y }}>
                {text}
              </span>
            </Fragment>
          ))}
        </div>
        <div
          ref={plot}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={leave}
          onPointerCancel={leave}
          // Keeps the focus on the drop.
          onMouseDown={(event) => event.preventDefault()}
          className={cn("relative min-w-0 flex-1 touch-pan-y", !point && "pointer-events-none")}
          style={start}
        >
          {/* Before the curve in the DOM, or the CSS fallback would blur it. */}
          {point ? (
            <Glass
              ref={drop}
              role="slider"
              tabIndex={0}
              aria-label={label}
              aria-valuemin={1}
              aria-valuemax={data.length}
              aria-valuenow={current + 1}
              aria-valuetext={`${point.label}, ${format(point.value)}${compare && beforeValue !== undefined ? `, ${compare.label}: ${format(beforeValue)}` : ""}`}
              onKeyDown={onKeyDown}
              onBlur={blur}
              liquid
              lens={lens}
              bezel={RIM}
              layer={(layer ?? 0) + 1}
              className={cn(
                "absolute -translate-1/2 rounded-full outline-none",
                !pressed && "focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.45)] light:focus-visible:shadow-[0_0_0_2px_rgb(5_5_7/0.3)]",
              )}
              style={{ width: size, height: size, left: along, top: "var(--y)" }}
            />
          ) : null}
          {/* Drawn by the engine, so the drop can refract it. */}
          <GlassContent aria-hidden="true" layer={layer} className="pointer-events-none absolute inset-0 text-white light:text-ink">
            <svg viewBox={`0 0 ${w} ${inner}`} preserveAspectRatio="none" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="block size-full">
              <defs>
                <linearGradient id={wash} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={inner}>
                  <stop offset="0" stopColor="currentColor" stopOpacity={ground > 0 ? WASH : 0} />
                  <stop offset={round(ground / inner)} stopColor="currentColor" stopOpacity="0" />
                  <stop offset="1" stopColor="currentColor" stopOpacity={ground < inner ? WASH : 0} />
                </linearGradient>
              </defs>
              {(point ? ticks.map(({ y }) => y) : [room + 0.5, Math.round(inner / 2) + 0.5, inner - room + 0.5]).map((y) => (
                <path key={y} d={`M0 ${y}H${w}`} strokeOpacity="0.1" />
              ))}
              {area && last > 0 ? <path d={`${line}V${ground}H${room}Z`} fill={`url(#${wash})`} stroke="none" /> : null}
              {beforeYs.length > 1 ? <path d={pathOf(beforeYs, slopes(beforeYs), room, step)} strokeWidth="1.25" strokeOpacity="0.55" /> : null}
              {last > 0 ? <path d={line} strokeWidth="1.5" /> : null}
            </svg>
          </GlassContent>
          {point ? (
            <>
              {/* Above the glass, whose rim would distort it. */}
              <GlassContent
                aria-hidden="true"
                layer={(layer ?? 0) + 1}
                className="pointer-events-none absolute -translate-1/2 text-glass-accent light:text-glass-accent-deep"
                style={{ left: along, top: "var(--y)" }}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="block">
                  <circle cx="5" cy="5" r="4" />
                </svg>
              </GlassContent>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 w-px -translate-x-1/2 bg-linear-to-b from-white/5 to-white/30 light:from-ink/5 light:to-ink/30"
                style={{ left: along, height: `max(0px, var(--y) - ${room}px)` }}
              />
              <div aria-hidden="true" className="pointer-events-none absolute h-0" style={{ top: -HEAD, left: "calc(var(--part) * 100%)" }}>
                <span className="num-thin absolute top-0 text-[24px] leading-7 whitespace-nowrap" style={{ transform: LEAN }}>
                  {format(point.value)}
                </span>
                <span className={cn("absolute top-7", quiet)} style={{ transform: LEAN }}>
                  {point.label}
                  {beforeValue !== undefined ? <span className="ml-1.5">vs {format(beforeValue)}</span> : null}
                </span>
              </div>
              <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 top-full flex items-end gap-3 text-center", last > 0 ? "justify-between" : "justify-center", quiet)} style={{ height: FOOT }}>
                <span style={{ minWidth: size }}>{data[0].label}</span>
                {compare && last > 0 && beforeYs.length > 0 ? (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="h-px w-3 shrink-0 bg-current opacity-60" />
                    <span className="truncate">{compare.label}</span>
                  </span>
                ) : null}
                {last > 0 ? <span style={{ minWidth: size }}>{data[last].label}</span> : null}
              </div>
            </>
          ) : (
            <p className="absolute inset-0 grid place-items-center text-[13px] text-white/74 light:text-ink/65">{empty}</p>
          )}
        </div>
      </div>
      {point ? (
        <div className="sr-only">
          <table>
            <caption>{label}</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">{label}</th>
                {compare ? <th scope="col">{compare.label}</th> : null}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i}>
                  <th scope="row">{row.label}</th>
                  <td>{format(row.value)}</td>
                  {compare ? <td>{before[i] === undefined ? "" : format(before[i])}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
