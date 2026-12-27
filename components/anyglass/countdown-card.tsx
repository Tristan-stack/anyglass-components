"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Aura, Glass, GlassLight, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type CountdownAction = {
  label: string;
  /** Replaces the label once clicked, with a check mark. */
  doneLabel?: string;
  onClick?: () => void;
};

type CountdownCardProps = {
  /** A `Date`, an ISO string or a timestamp in ms. */
  to: Date | string | number;
  title: string;
  /** Small line above the title. Defaults to "Launch in". */
  label?: string;
  /** Replaces the label at zero. Defaults to "Live now". */
  liveLabel?: string;
  /** Button under the figures. */
  action?: CountdownAction;
  /** Called once, when the countdown reaches zero. */
  onComplete?: () => void;
  /** Color of the light inside the card. */
  light?: string;
  /** Glass tint. Defaults to `dark` on a dark page and `clear` on a light one. */
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** `false` turns off the liquid effect of the button. */
  liquid?: boolean;
  /** Glass layer of the card. The tiles and the button use the next one. */
  layer?: number;
  className?: string;
};

const UNITS = [
  { label: "days", ms: 86_400_000 },
  { label: "hrs", ms: 3_600_000 },
  { label: "min", ms: 60_000 },
  { label: "sec", ms: 1000 },
] as const;

function split(left: number) {
  let rest = Math.max(0, left);
  return UNITS.map((unit) => {
    const value = Math.floor(rest / unit.ms);
    rest -= value * unit.ms;
    return String(value).padStart(2, "0");
  });
}

/**
 * A countdown card in days, hours, minutes and seconds. The figures show "--" until the component is mounted.
 *
 * @example
 * <CountdownCard
 *   to="2027-01-15T09:00:00Z"
 *   title="Doors open"
 *   action={{ label: "Notify me", doneLabel: "You're on the list" }}
 * />
 */
export function CountdownCard({
  to,
  title,
  label = "Launch in",
  liveLabel = "Live now",
  action,
  onComplete,
  light = "rgb(140 105 255 / 0.6)",
  tint,
  lens,
  frost,
  liquid,
  layer,
  className,
}: CountdownCardProps) {
  const target = new Date(to).getTime();
  // `null` on the server, to avoid a hydration mismatch.
  const [now, setNow] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const completed = useRef(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  useEffect(() => {
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= target && !completed.current) {
        completed.current = true;
        onCompleteRef.current?.();
      }
      return time >= target;
    };
    if (tick()) return;
    const timer = window.setInterval(() => {
      if (tick()) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  const left = now === null || !Number.isFinite(target) ? null : target - now;
  const live = left !== null && left <= 0;
  const values = left === null ? UNITS.map(() => "--") : split(left);
  const above = layer === undefined ? undefined : layer + 1;
  const pageTheme = useGlassTheme();
  const glass = { tint: tint ?? (pageTheme === "light" ? "clear" : "dark"), frost: frost ?? 16 } as const;

  return (
    <Glass
      as="article"
      tint={glass.tint}
      lens={lens}
      frost={glass.frost}
      layer={layer}
      aria-label={`${title}: ${live ? liveLabel : label}`}
      className={cn("relative flex w-[400px] max-w-full flex-col gap-5 rounded-[40px] p-5 md:p-6", className)}
    >
      <GlassLight>
        <Aura color={light} spread={0.66} drift="breathe" className="-top-[110px] left-[30%] h-[220px] w-[280px]" />
      </GlassLight>
      <header className="flex flex-col gap-1">
        <p className="type-meta flex items-center gap-2 light:text-ink/72">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-glass-accent light:bg-glass-accent-deep" />
          {live ? liveLabel : label}
        </p>
        <p className="type-title">{title}</p>
      </header>

      <div role="timer" aria-label={left === null ? label : `${values[0]} days, ${values[1]} hours, ${values[2]} minutes left`} className="flex items-start gap-1 md:gap-1.5">
        {UNITS.map((unit, index) => (
          <Fragment key={unit.label}>
            {index > 0 ? (
              <span aria-hidden="true" className="num-dot pt-[18px] text-[20px] leading-none text-white/30 md:pt-6 light:text-ink/25">
                :
              </span>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <Glass tint={glass.tint} frost={glass.frost} layer={above} aria-hidden="true" className="grid h-[60px] w-full place-items-center rounded-[18px] md:h-[72px] md:rounded-[20px]">
                <span className="num-dot text-[32px] leading-none tracking-[-0.04em] md:text-[42px]">{values[index]}</span>
              </Glass>
              <span aria-hidden="true" className="type-meta light:text-ink/72">
                {unit.label}
              </span>
            </div>
          </Fragment>
        ))}
      </div>

      {action ? (
        <Glass
          as="button"
          type="button"
          tint="light"
          layer={above}
          liquid={liquid}
          aria-pressed={done}
          onClick={() => {
            if (done) return;
            setDone(true);
            action.onClick?.();
          }}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full text-[13px] text-white light:text-ink"
        >
          {done ? <Check size={15} strokeWidth={1.75} aria-hidden="true" /> : null}
          {done ? (action.doneLabel ?? action.label) : action.label}
        </Glass>
      ) : null}
    </Glass>
  );
}
