"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Aura, Glass, GlassLight, type GlassTint } from "@anyglass/react";
import { SegmentedControl } from "@/components/anyglass/segmented-control";
import { cn } from "@/lib/utils";

export type TickerRange = "1D" | "1W" | "1M" | "1Y";

type TickerCardProps = {
  /** "Acme Glass", "Bitcoin"… */
  name: string;
  /** "ACME", "BTC"… */
  symbol: string;
  /** Current price, also the last point of the chart. */
  price: number;
  /** ISO currency code. Defaults to `USD`. */
  currency?: string;
  /** Change over the range, as a fraction (0.0241 for +2.41%). Computed from `series` by default. */
  change?: number;
  /** Price history per range, oldest first. Only these ranges are shown. */
  series: Partial<Record<TickerRange, number[]>>;
  /** Defaults to the first range in `series`. */
  defaultRange?: TickerRange;
  onRangeChange?: (range: TickerRange) => void;
  /** Shown in the disc next to the name. Defaults to the first letter of the name. */
  icon?: ReactNode;
  /** Defaults to `en-US`. */
  locale?: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 8. */
  frost?: number;
  /** Glass layer of the card. The disc and the range picker use the next one. */
  layer?: number;
  className?: string;
};

const RANGES: TickerRange[] = ["1D", "1W", "1M", "1Y"];
const PERIOD: Record<TickerRange, string> = { "1D": "today", "1W": "past week", "1M": "past month", "1Y": "past year" };
/** SVG units, stretched to the size of the card. */
const W = 100;
const H = 40;
const MARGIN = 4;

/** Every chart has the same number of points, so any two can be interpolated. */
const SAMPLES = 64;
/** ms */
const FLOW = 1100;

/** Catmull-Rom spline through the points, as cubic Bézier segments. */
function smoothPath(points: Array<[number, number]>) {
  const at = (index: number) => points[Math.min(points.length - 1, Math.max(0, index))];
  let d = `M${points[0][0].toFixed(2)},${points[0][1].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

/** Scales the values to the chart and resamples them to `SAMPLES` heights along a Catmull-Rom curve. */
function sample(values: number[]) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const ys = values.map((value) => H - MARGIN - ((value - min) / span) * (H - MARGIN * 2));
  const at = (index: number) => ys[Math.min(ys.length - 1, Math.max(0, index))];
  return Array.from({ length: SAMPLES }, (_, i) => {
    const t = (i / (SAMPLES - 1)) * (ys.length - 1);
    const k = Math.min(Math.floor(t), ys.length - 2);
    const u = t - Math.max(0, k);
    if (ys.length < 2) return ys[0];
    const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
  });
}

function paths(ys: number[]) {
  const points = ys.map((y, i): [number, number] => [(i / (ys.length - 1)) * W, y]);
  const line = smoothPath(points);
  return { line, area: `${line} L${W},${H} L0,${H} Z`, end: points[points.length - 1] };
}

const flow = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function Chart({ values, className }: { values: number[]; className: string }) {
  const target = useMemo(() => sample(values), [values]);
  const [ys, setYs] = useState(target);
  // Heights on screen, so a change mid-animation starts from there.
  const shown = useRef(target);
  const gradient = `ticker-${useId().replace(/[^\w-]/g, "")}`;

  useEffect(() => {
    const from = shown.current;
    if (from === target) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = still ? 1 : Math.min(1, (now - start) / FLOW);
      const k = flow(t);
      const next = t === 1 ? target : target.map((y, i) => from[i] + (y - from[i]) * k);
      shown.current = next;
      setYs(next);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const drawn = paths(ys);
  return (
    <div className={cn("relative h-[72px] transition-colors duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.18" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={drawn.area} fill={`url(#${gradient})`} />
        <path d={drawn.line} fill="none" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinecap="round" className="stroke-white/85 light:stroke-ink/70" />
      </svg>
      {/* Outside the SVG, which would stretch the dot. */}
      <span aria-hidden="true" className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" style={{ left: "100%", top: `${(drawn.end[1] / H) * 100}%` }} />
    </div>
  );
}

/**
 * A live price card: change, chart and range picker. Its light is green when the price is up, red when it is down.
 *
 * @example
 * <TickerCard
 *   name="Acme Glass"
 *   symbol="ACME"
 *   price={184.2}
 *   series={{ "1D": [179.9, 181.2, 180.4, 182.8, 183.1], "1W": [171.3, 176.5, 174.2, 180.9] }}
 * />
 */
export function TickerCard({
  name,
  symbol,
  price,
  currency = "USD",
  change,
  series,
  defaultRange,
  onRangeChange,
  icon,
  locale = "en-US",
  tint = "clear",
  lens,
  frost,
  layer,
  className,
}: TickerCardProps) {
  const ranges = RANGES.filter((range) => series[range]?.length);
  const [selected, setSelected] = useState<TickerRange | undefined>(defaultRange);
  const range = selected && ranges.includes(selected) ? selected : (ranges[0] ?? "1D");
  const history = series[range];
  const delta = change ?? (history?.length ? price / history[0] - 1 : 0);
  const up = delta >= 0;
  const above = layer === undefined ? undefined : layer + 1;

  const format = useMemo(
    () => ({
      price: new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      amount: new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "always" }),
      percent: new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "always" }),
    }),
    [locale, currency],
  );
  const values = useMemo(() => (history?.length ? [...history, price] : null), [history, price]);
  const amount = price - price / (1 + delta);
  const Trend = up ? TrendingUp : TrendingDown;
  const trendColor = up ? "text-glass-accent light:text-glass-accent-deep" : "text-[#ff6b5e]";

  return (
    <Glass
      as="article"
      tint={tint}
      lens={lens}
      frost={frost ?? 8}
      layer={layer}
      aria-label={`${name}, ${format.price.format(price)}, ${format.percent.format(delta)} ${PERIOD[range]}`}
      className={cn("relative flex w-[360px] max-w-full flex-col gap-4 rounded-[40px] p-5 md:p-6", className)}
    >
      <GlassLight>
        <Aura color={up ? "rgb(30 220 160 / 0.75)" : "rgb(255 90 90 / 0.6)"} spread={0.5} drift="breathe" className="-bottom-[130px] -left-[90px] h-[210px] w-[240px]" />
      </GlassLight>
      <header className="flex items-center gap-3">
        <Glass layer={above} aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full text-[13px]">
          {icon ?? name.charAt(0)}
        </Glass>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] leading-5">{name}</p>
          <p className="type-meta light:text-ink/72">{symbol}</p>
        </div>
      </header>

      <div>
        <p className="flex items-baseline text-[42px] leading-none">
          {format.price.formatToParts(price).map((part, index) => {
            if (part.type === "integer" || part.type === "fraction") {
              return (
                <span key={index} className="num-dot tracking-[-0.04em]">
                  {part.value}
                </span>
              );
            }
            if (part.type === "decimal") {
              return (
                <span key={index} className="relative mx-[3px] inline-block size-[5px] rounded-full bg-current">
                  <span className="sr-only">{part.value}</span>
                </span>
              );
            }
            return (
              <span key={index} className={cn("font-light", part.type === "currency" ? "mr-1 self-start text-[22px]" : "text-[28px]")}>
                {part.value}
              </span>
            );
          })}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[13px] leading-4">
          <Trend size={15} strokeWidth={1.75} aria-hidden="true" className={trendColor} />
          <span className={cn("num-thin", up ? "text-glass-accent" : "text-[#ff6b5e]", "light:text-ink")}>{format.percent.format(delta)}</span>
          <span className="num-thin text-white/56 light:text-ink/72">
            {format.amount.format(amount)} {PERIOD[range]}
          </span>
        </p>
      </div>

      {values ? <Chart values={values} className={trendColor} /> : null}

      {ranges.length > 1 ? (
        <SegmentedControl
          label="Chart range"
          options={ranges.map((value) => ({ value, label: value }))}
          value={range}
          onChange={(value) => {
            setSelected(value);
            onRangeChange?.(value);
          }}
          layer={above}
          className="self-start"
        />
      ) : null}
    </Glass>
  );
}
