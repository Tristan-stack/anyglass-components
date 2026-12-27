"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Aura, Glass, GlassContent, GlassLight, type GlassTint } from "@anyglass/react";
import { Button } from "@/components/anyglass/button";
import { SegmentedControl } from "@/components/anyglass/segmented-control";
import { cn } from "@/lib/utils";

export type Billing = "monthly" | "yearly";

export type PricingPlan = {
  /** Passed to `onSelect` and matched by `recommended`. */
  id: string;
  name: string;
  /** Who the plan is for, in one sentence. */
  description?: string;
  /** A number is a fixed price. `yearly` is the total for the year. A string is shown as is: `"Let's talk"`. */
  price: number | { monthly: number; yearly: number } | string;
  /** Line under the price. Replaces the computed lines of a monthly and yearly price. */
  note?: string;
  features: ReactNode[];
  /** Line above the features: `"Everything in Solo, and"`. */
  featuresTitle?: string;
  /** Button text. Defaults to "Choose" and the plan name. */
  cta?: string;
  /** Makes the button a link. Without it, the button calls `onSelect`. */
  href?: string | { monthly: string; yearly: string };
};

/** `{plan}`, `{total}`, `{saving}` and `{percent}` are replaced. */
const LABELS = {
  billing: "Billing",
  monthly: "Monthly",
  yearly: "Yearly",
  recommended: "Recommended",
  choose: "Choose {plan}",
  perMonth: "per month",
  overYear: "{total} over a year",
  perMonthYearly: "per month, billed yearly",
  yearSaving: "{total} a year, save {saving}",
  year: "{total} a year",
  saves: "Yearly saves {percent}",
  savesUpTo: "Yearly saves up to {percent}",
};
export type PricingPlansLabels = typeof LABELS;

/** Screen reader strings. */
const WORDS = {
  section: "Plans",
  includes: (plan: string) => `What ${plan} includes`,
  shown: { monthly: "Monthly prices shown", yearly: "Yearly prices shown" },
};

type PricingPlansProps = {
  /** Two to four plans. */
  plans: PricingPlan[];
  title?: ReactNode;
  /** Heading level of the title. Defaults to `h2`. Plan names use the next one. */
  as?: "h1" | "h2" | "h3";
  description?: ReactNode;
  /** `id` of the highlighted plan, where the glass rests. */
  recommended?: string;
  /** Controlled mode. The switch is shown when a plan has two prices. */
  billing?: Billing;
  /** Defaults to `monthly`. */
  defaultBilling?: Billing;
  onBillingChange?: (billing: Billing) => void;
  /** Called by the button of a plan without `href`. */
  onSelect?: (id: string, billing: Billing) => void;
  /** ISO 4217 code. Defaults to `USD`. */
  currency?: string;
  /** Locale of the prices. Defaults to `en-US`. */
  locale?: string;
  /** Shown under the plans: taxes, refunds, cancellation. */
  footnote?: ReactNode;
  /** Overrides the default texts, for translation. */
  labels?: Partial<PricingPlansLabels>;
  /** Glass tint. Defaults to `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 1.6. */
  frost?: number;
  /** Lens strength. Defaults to 1.2. */
  lens?: number;
  /** Glass layer of the pane. The buttons use the next one. */
  layer?: number;
  className?: string;
};

/** Layouts by container width. The pane is placed in CSS only, so it is correct in the server HTML. */
const STACKED = "[--cols:1] [--rows:var(--count)] [--x:0] [--y:var(--at)] [--auto:1fr] [--tracks:repeat(4,auto)_1fr] [--span:auto] [--left:none] [--left-odd:none] [--top:block] [--top-first:block] [--tall:0] [--pad:18px] [--over:6px] [--radius:32px] [--tag:static]";
const LAYOUTS: Record<number, string[]> = {
  2: [
    "@min-[440px]:[--cols:2] @min-[440px]:[--rows:1] @min-[440px]:[--x:var(--at)] @min-[440px]:[--y:0] @min-[440px]:[--auto:auto] @min-[440px]:[--tracks:subgrid] @min-[440px]:[--span:span_5] @min-[440px]:[--left:block] @min-[440px]:[--left-odd:block] @min-[440px]:[--top:none] @min-[440px]:[--top-first:none] @min-[440px]:[--tall:0]",
    "@min-[640px]:[--pad:28px] @min-[640px]:[--over:12px] @min-[640px]:[--radius:40px] @min-[640px]:[--tag:static]",
  ],
  3: [
    "@min-[540px]:[--cols:3] @min-[540px]:[--rows:1] @min-[540px]:[--x:var(--at)] @min-[540px]:[--y:0] @min-[540px]:[--auto:auto] @min-[540px]:[--tracks:subgrid] @min-[540px]:[--span:span_5] @min-[540px]:[--left:block] @min-[540px]:[--left-odd:block] @min-[540px]:[--top:none] @min-[540px]:[--top-first:none] @min-[540px]:[--tall:0] @min-[540px]:[--tag:absolute]",
    "@min-[800px]:[--pad:28px] @min-[800px]:[--over:12px] @min-[800px]:[--radius:40px] @min-[800px]:[--tag:static]",
  ],
  4: [
    "@min-[440px]:[--cols:2] @min-[440px]:[--rows:2] @min-[440px]:[--x:var(--at-col)] @min-[440px]:[--y:var(--at-row)] @min-[440px]:[--left-odd:block] @min-[440px]:[--top-first:none] @min-[440px]:[--tall:40px]",
    "@min-[800px]:[--cols:4] @min-[800px]:[--rows:1] @min-[800px]:[--x:var(--at)] @min-[800px]:[--y:0] @min-[800px]:[--auto:auto] @min-[800px]:[--tracks:subgrid] @min-[800px]:[--span:span_5] @min-[800px]:[--left:block] @min-[800px]:[--top:none] @min-[800px]:[--tall:0] @min-[800px]:[--tag:absolute]",
    "@min-[1040px]:[--pad:28px] @min-[1040px]:[--over:12px] @min-[1040px]:[--radius:40px] @min-[1040px]:[--tag:static]",
  ],
};

/** px */
const RIM = 44;
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const QUIET = "text-white/88 light:text-ink/95";
const RULE = "pointer-events-none absolute text-white/22 light:text-ink/22";

const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);

/** Cents are shown only when needed. `month` rounds up, so the monthly price is never understated. */
function money(locale: string, currency: string) {
  const exact = new Intl.NumberFormat(locale, { style: "currency", currency });
  const whole = new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const unit = 10 ** (exact.resolvedOptions().maximumFractionDigits ?? 2);
  return {
    write: (amount: number) => (Number.isInteger(amount) ? whole : exact).format(amount),
    cut: (amount: number) =>
      (Number.isInteger(amount) ? whole : exact).formatToParts(amount).map(({ type, value }) => ({ text: value, small: type === "decimal" || type === "fraction" || !value.trim() })),
    month: (year: number) => Math.max(0, Math.ceil((year * unit) / 12 - 1e-6)) / unit,
  };
}

type Cut = Array<{ text: string; small: boolean }>;
const SMALL = 0.46;
const lengthOf = (price: Cut) => price.reduce((sum, { text, small }) => sum + text.length * (small ? SMALL : 1), 0);

const savedPart = ({ monthly, yearly }: { monthly: number; yearly: number }) => (monthly > 0 ? Math.max(0, 1 - yearly / (monthly * 12)) : 0);

/**
 * A pricing section with a glass pane on the recommended plan. The pane follows the pointer, focus and taps.
 *
 * @example
 * <PricingPlans
 *   title="Pick a plan"
 *   recommended="studio"
 *   plans={[
 *     { id: "solo", name: "Solo", price: { monthly: 10, yearly: 96 }, features: ["3 projects"], href: "/signup?plan=solo" },
 *     { id: "studio", name: "Studio", price: { monthly: 25, yearly: 240 }, features: ["Unlimited projects"], href: "/signup?plan=studio" },
 *   ]}
 * />
 */
export function PricingPlans({
  plans,
  title,
  as: Title = "h2",
  description,
  recommended,
  billing,
  defaultBilling = "monthly",
  onBillingChange,
  onSelect,
  currency = "USD",
  locale = "en-US",
  footnote,
  labels,
  tint = "light",
  frost = 1.6,
  lens = 1.2,
  layer,
  className,
}: PricingPlansProps) {
  const id = useId();
  const [internal, setInternal] = useState(defaultBilling);
  const [switched, setSwitched] = useState(false);
  const paid = billing ?? internal;
  const words = { ...LABELS, ...labels };

  const [pointed, setPointed] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [touched, setTouched] = useState<number | null>(null);
  const home = Math.max(0, plans.findIndex((plan) => plan.id === recommended));
  const at = Math.min(pointed ?? focused ?? touched ?? home, plans.length - 1);

  // Touch has no reliable `pointerleave`, so listen for a tap outside the list.
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (touched === null) return;
    const away = (event: PointerEvent) => {
      if (!list.current?.contains(event.target as Node)) setTouched(null);
    };
    document.addEventListener("pointerup", away);
    return () => document.removeEventListener("pointerup", away);
  }, [touched]);

  const { write, cut, month } = money(locale, currency);
  const parts = plans.flatMap(({ price }) => (typeof price === "object" && price.monthly > 0 ? [savedPart(price)] : []));
  const twoPrices = plans.some(({ price }) => typeof price === "object");
  // Rounded down so the saving is never overstated. The epsilon absorbs floating point errors.
  const percents = parts.map((part) => Math.floor(part * 100 + 1e-6));
  const best = Math.max(0, ...percents);
  const saving = best > 0 ? fill(percents.every((percent) => percent === best) ? words.saves : words.savesUpTo, { percent: new Intl.NumberFormat(locale, { style: "percent" }).format(best / 100) }) : null;

  const amounts = plans.map(({ price }): Record<Billing, Cut> | null =>
    typeof price === "string" ? null : typeof price === "number" ? { monthly: cut(price), yearly: cut(price) } : { monthly: cut(price.monthly), yearly: cut(month(price.yearly)) },
  );
  const longest = Math.max(3, ...amounts.flatMap((amount) => (amount ? [lengthOf(amount.monthly), lengthOf(amount.yearly)] : [])));

  const notes = ({ price, note }: PricingPlan): Record<Billing, string[]> => {
    if (note !== undefined || typeof price !== "object") return { monthly: note ? [note] : [], yearly: note ? [note] : [] };
    const year = Math.round(price.monthly * 1200) / 100;
    const saved = Math.round((year - price.yearly) * 100) / 100;
    return {
      monthly: [words.perMonth, ...(year > 0 ? [fill(words.overYear, { total: write(year) })] : [])],
      yearly: price.yearly > 0 ? [words.perMonthYearly, fill(saved > 0 ? words.yearSaving : words.year, { total: write(price.yearly), saving: write(saved) })] : [words.perMonth],
    };
  };

  const noted = plans.map(notes);
  const deepest = Math.max(0, ...noted.flatMap(({ monthly, yearly }) => [monthly.length, yearly.length]));

  const Name = Title === "h1" ? "h2" : Title === "h2" ? "h3" : "h4";
  const places = { "--count": plans.length, "--at": at, "--at-col": at % 2, "--at-row": Math.floor(at / 2) } as CSSProperties;

  return (
    <section aria-label={title ? undefined : WORDS.section} aria-labelledby={title ? `${id}title` : undefined} className={cn("@container w-full text-white light:text-ink", className)}>
      <div className={cn(STACKED, LAYOUTS[plans.length])} style={places}>
        {title || description || twoPrices ? (
          <div className="mb-10 flex flex-col gap-x-10 gap-y-6 px-[calc(var(--pad)+var(--over))] @min-[540px]:flex-row @min-[540px]:items-end @min-[540px]:justify-between @min-[800px]:mb-14">
            <div className="flex min-w-0 flex-col gap-3">
              {title ? (
                <Title id={`${id}title`} className="text-[clamp(30px,5.4cqw,52px)] leading-[1.06] font-light tracking-[-0.035em] text-balance">
                  {title}
                </Title>
              ) : null}
              {description ? <p className={cn("max-w-[46ch] text-[15px] leading-[1.5] text-pretty", QUIET)}>{description}</p> : null}
            </div>
            {twoPrices ? (
              <div className="flex shrink-0 flex-col items-start gap-2.5 @min-[540px]:items-end">
                <SegmentedControl
                  label={words.billing}
                  layer={layer}
                  value={paid}
                  onChange={(next) => {
                    setInternal(next);
                    setSwitched(true);
                    onBillingChange?.(next);
                  }}
                  options={[
                    { value: "monthly", label: words.monthly },
                    { value: "yearly", label: words.yearly },
                  ]}
                />
                {saving ? <p className={cn("text-[13px] leading-[18px]", QUIET)}>{saving}</p> : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="relative mx-(--over)">
          {/* No CSS shadow in WebGL: it would not follow the shape of the glass. */}
          <Glass
            aria-hidden="true"
            tint={tint}
            frost={frost}
            lens={lens}
            bezel={RIM}
            liquid
            layer={layer}
            className={cn("pointer-events-none absolute -top-(--over) -left-(--over) rounded-(--radius) transition-[translate] duration-[400ms] in-data-[glass-mode=gl]:shadow-none", EASE)}
            style={{
              width: "calc(100% / var(--cols) + 2 * var(--over))",
              height: "calc(100% / var(--rows) + 2 * var(--over))",
              translate: "calc(var(--x) * (100% - 2 * var(--over))) calc(var(--y) * (100% - 2 * var(--over)))",
            }}
          />
          <ul
            ref={list}
            role="list"
            className="relative grid"
            style={{ gridTemplateColumns: "repeat(var(--cols), minmax(0, 1fr))", gridAutoRows: "var(--auto)" }}
            onPointerLeave={() => setPointed(null)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
            }}
          >
            {plans.map((plan, i) => {
              const amount = amounts[i];
              const lines = noted[i];
              const suggested = plan.id === recommended;
              const href = typeof plan.href === "object" ? plan.href[paid] : plan.href;
              const look = { variant: suggested ? "primary" : "glass", size: "lg", layer: (layer ?? 0) + 1, className: "h-11 w-full px-3" } as const;
              const cta = plan.cta ?? fill(words.choose, { plan: plan.name });
              return (
                <li
                  key={plan.id}
                  className="relative grid min-w-0 px-(--pad) pt-8 pb-7"
                  style={{ gridTemplateRows: "var(--tracks)", gridRow: "var(--span)" }}
                  onPointerEnter={(event) => {
                    if (event.pointerType !== "touch") setPointed(i);
                  }}
                  onFocus={(event) => {
                    if (event.target.matches(":focus-visible")) setFocused(i);
                  }}
                  // On `pointerup`, so scrolling the page with a finger does not move the pane.
                  onPointerUp={(event) => {
                    if (event.pointerType === "touch") setTouched(i);
                  }}
                >
                  {i > 0 ? (
                    <>
                      <GlassContent aria-hidden="true" layer={-1} className={cn(RULE, "inset-y-3 left-0 w-px")} style={{ display: `var(${i % 2 ? "--left-odd" : "--left"})` }}>
                        <Rule />
                      </GlassContent>
                      <GlassContent aria-hidden="true" layer={-1} className={cn(RULE, "inset-x-3 top-0 h-px")} style={{ display: `var(${i === 1 ? "--top-first" : "--top"})` }}>
                        <Rule />
                      </GlassContent>
                    </>
                  ) : null}

                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <Name className="text-[19px] leading-7 font-light tracking-[-0.015em]">{plan.name}</Name>
                    {suggested ? (
                      <span className="top-2.5 inline-flex items-center gap-1.5 text-[12px] leading-5 [position:var(--tag)]">
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-glass-accent light:bg-glass-accent-deep" />
                        {words.recommended}
                      </span>
                    ) : null}
                  </div>
                  <div className={cn("min-h-(--tall) text-[14px] leading-5 text-pretty", QUIET)}>{plan.description ? <p>{plan.description}</p> : null}</div>

                  {/* Both prices stay mounted to keep the layout stable. */}
                  <div className="flex flex-col gap-2 pt-7">
                    <div className="[container-type:inline-size]">
                      {amount ? (
                        <Swap paid={paid} className="num-dot leading-none tracking-[-0.05em] whitespace-nowrap" style={{ fontSize: `min(64px, ${Math.floor(1000 / (longest * 0.6)) / 10}cqw)` }} monthly={<Figures price={amount.monthly} />} yearly={<Figures price={amount.yearly} />} />
                      ) : (
                        <p className="text-[32px] leading-[64px] font-light tracking-[-0.03em]">{String(plan.price)}</p>
                      )}
                    </div>
                    <Swap paid={paid} className={cn("text-[13px] leading-[19px]", QUIET)} style={{ minHeight: deepest * 19 }} monthly={<Lines lines={lines.monthly} />} yearly={<Lines lines={lines.yearly} />} />
                  </div>

                  <div className="pt-6">
                    {href !== undefined ? (
                      <Button href={href} {...look}>
                        {suggested ? <Shine /> : null}
                        {cta}
                      </Button>
                    ) : (
                      <Button onClick={() => onSelect?.(plan.id, paid)} {...look}>
                        {suggested ? <Shine /> : null}
                        {cta}
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-col gap-2.5 pt-7 text-[14px] leading-5">
                    {plan.featuresTitle ? <p className={QUIET}>{plan.featuresTitle}</p> : null}
                    <ul role="list" aria-label={WORDS.includes(plan.name)} className="flex flex-col gap-2.5">
                      {plan.features.map((feature, line) => (
                        <li key={line} className="flex gap-2.5">
                          <Check aria-hidden="true" size={15} strokeWidth={1.5} className="mt-[2.5px] shrink-0 opacity-75" />
                          <span className="min-w-0">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        {footnote ? <div className={cn("mt-8 px-[calc(var(--pad)+var(--over))] text-[13px] leading-[1.5]", QUIET)}>{footnote}</div> : null}
      </div>
      <p role="status" className="sr-only">
        {switched ? WORDS.shown[paid] : ""}
      </p>
    </section>
  );
}

function Shine() {
  return (
    <GlassLight>
      <Aura color="#ffffff" spread={1} blur={0} className="-inset-x-[200%] -inset-y-80 opacity-10 light:opacity-55" />
    </GlassLight>
  );
}

function Rule() {
  return (
    <svg className="block size-full">
      <rect width="100%" height="100%" fill="currentColor" />
    </svg>
  );
}

function Figures({ price }: { price: Cut }) {
  return price.map(({ text, small }, i) => (
    <span key={i} style={small ? { fontSize: `${SMALL}em` } : undefined}>
      {text}
    </span>
  ));
}

function Lines({ lines }: { lines: string[] }) {
  return lines.map((line) => (
    <span key={line} className="block">
      {line}
    </span>
  ));
}

/** Crossfades two texts. With `plus-lighter`, the dots they share do not dim. */
function Swap({ paid, monthly, yearly, className, style }: { paid: Billing; monthly: ReactNode; yearly: ReactNode; className?: string; style?: CSSProperties }) {
  const shown = (billing: Billing) => ({
    "aria-hidden": billing !== paid || undefined,
    className: cn("col-start-1 row-start-1 mix-blend-plus-lighter transition-[opacity,visibility] duration-300", EASE, billing !== paid && "invisible opacity-0"),
  });
  return (
    <p className={cn("isolate grid", className)} style={style}>
      <span {...shown("monthly")}>{monthly}</span>
      <span {...shown("yearly")}>{yearly}</span>
    </p>
  );
}
