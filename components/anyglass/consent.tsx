"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Cookie, X } from "lucide-react";
import { Aura, Glass, GlassLight, useGlassTheme, type GlassTint } from "@anyglass/react";
import { Button } from "@/components/anyglass/button";
import { Switch } from "@/components/anyglass/switch";
import { cn } from "@/lib/utils";

export type ConsentPurpose = {
  /** Key in the choice, for example `"audience"`. */
  id: string;
  /** One to three words, for example `"Audience measurement"`. */
  label: string;
  /** One sentence. */
  description?: string;
  /** Always on, displayed without a switch. */
  required?: boolean;
};

/** One answer per purpose, for example `{ audience: false }`. */
export type ConsentChoice = Record<string, boolean>;

const LABELS = {
  decline: "Decline",
  accept: "Accept",
  declineAll: "Decline all",
  acceptAll: "Accept all",
  choose: "Choose one by one",
  together: "One answer for all",
  save: "Save my choice",
  required: "Always on",
  reopen: "Privacy choices",
  accepted: "You accepted on {date}.",
  declined: "You declined on {date}.",
  mixed: "You made this choice on {date}.",
};
export type ConsentLabels = typeof LABELS;

const WORDS = {
  asks: "This site has a question about your privacy, at the start of the page.",
  closeUnanswered: "Close without accepting",
  close: "Close and keep my choice",
  accepted: "Accepted. You can change your mind at any time.",
  declined: "Declined. You can change your mind at any time.",
  mixed: "Choice saved. You can change it at any time.",
};

type ConsentProps = {
  /** The question, in a few words. */
  title: string;
  /** What you collect and who gets the data. Links inside are underlined. */
  description: ReactNode;
  /** One `audience` purpose by default. With several, visitors can also choose one by one. */
  purposes?: ConsentPurpose[];
  /** Called with the saved choice on load, then on every change. Start and stop your scripts in it. */
  onChange?: (choice: ConsentChoice) => void;
  /** `localStorage` key. Defaults to `consent`. Change it to ask everyone again. */
  storageKey?: string;
  /** Days before asking again, 180 by default and 365 at most. 0 asks on every visit. */
  days?: number;
  /** Bottom corner. Defaults to `left`. */
  side?: "left" | "right";
  /** Fixed to the window (default), or in the corner of its positioned parent. */
  fixed?: boolean;
  /** Card width in px, 360 by default, limited to the screen. */
  width?: number;
  /** 18 px icon of the closed drop, a cookie by default. */
  icon?: ReactNode;
  /** Overrides for the text. `{date}` is replaced with the date of the answer. */
  labels?: Partial<ConsentLabels>;
  /** Date locale. Defaults to `en-US`. */
  locale?: string;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur of the card, in px. Defaults to 14. */
  frost?: number;
  /** Lens strength. Defaults to 0.6. The closed drop uses twice as much. */
  lens?: number;
  /** Glass layer. Defaults to 10 (above the page). */
  layer?: number;
  /** Applied to the glass element. */
  className?: string;
};

const AUDIENCE: ConsentPurpose[] = [{ id: "audience", label: "Audience measurement" }];
/** The fill is almost opaque, so both answers have the same contrast over any background. */
function Reply({ frost, onClick, className, children }: { frost: number; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <Button size="lg" frost={Math.max(frost, 14)} onClick={onClick} className={cn("relative h-11 w-full px-3", className)}>
      <span aria-hidden="true" className="absolute inset-[1.5px] rounded-full bg-[#3a3a43]/82 light:bg-white/78" />
      <span className="relative truncate">{children}</span>
    </Button>
  );
}

const DROP = 44;
/** Clicks are ignored for this long (ms) after a toggle, to absorb double clicks. */
const SETTLE = 450;
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
/** `visibility` has no delay when shown, so the card can take the focus at once. */
const SHOWN = "[transition:opacity_300ms_cubic-bezier(0.22,1,0.36,1)_100ms,visibility_0s] motion-reduce:transition-none";
const GONE = "invisible opacity-0 [transition:opacity_140ms_ease-out,visibility_0s_140ms] motion-reduce:transition-none";
const QUIET = "text-white/80 light:text-ink/90";
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-white/60 light:focus-visible:ring-ink/45";

const DAY = 86_400_000;
const OPEN = "consent:open";
const visit = new Map<string, string>();
const listeners = new Set<() => void>();

type Answer = { choice: ConsentChoice; at: number };

function parse(raw: string | null | undefined): Answer | null {
  try {
    const { choice, at } = JSON.parse(raw ?? "null") as Answer;
    return typeof at === "number" && choice && typeof choice === "object" ? { choice, at } : null;
  } catch {
    return null;
  }
}

function read(key: string, days: number): string | null {
  let raw = visit.get(key) ?? null;
  try {
    if (days > 0) raw ??= localStorage.getItem(key);
  } catch {
    // Storage unavailable.
  }
  const answer = parse(raw);
  return answer && (days === 0 || Date.now() - answer.at < Math.min(days, 365) * DAY) ? raw : null;
}

function write(key: string, choice: ConsentChoice, days: number) {
  const raw = JSON.stringify({ choice, at: Date.now() } satisfies Answer);
  visit.set(key, raw);
  try {
    if (days > 0) {
      localStorage.setItem(key, raw);
      visit.delete(key);
    }
  } catch {
    // Storage unavailable, the answer stays in memory.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Reopens the card, from a footer link for example. Pass its `storageKey` if you changed it. */
export function openConsent(storageKey = "consent") {
  window.dispatchEvent(new CustomEvent(OPEN, { detail: storageKey }));
}

/* First element of the body, so the keyboard reaches the card before the page. */
let start: HTMLElement | null = null;
let guests = 0;
function takeStart(listener: () => void) {
  guests += 1;
  if (!start) {
    start = document.createElement("div");
    start.style.display = "contents";
    document.body.prepend(start);
  }
  listener();
  return () => {
    guests -= 1;
    if (guests > 0) return;
    start?.remove();
    start = null;
  };
}
const never = () => () => {};

/**
 * A floating consent card with equal Accept and Decline buttons, which folds into a small button once
 * answered. Closing it unanswered counts as a decline, and it does not block scripts by itself.
 *
 * @example
 * <Consent
 *   title="May we count your visit?"
 *   description="It tells us which pages get read. Nothing starts until you accept."
 *   onChange={(choice) => (choice.audience ? startMeasuring() : stopMeasuring())}
 * />
 */
export function Consent({
  title,
  description,
  purposes = AUDIENCE,
  onChange,
  storageKey = "consent",
  days = 180,
  side = "left",
  fixed = true,
  width = 360,
  icon,
  labels,
  locale = "en-US",
  tint,
  frost = 14,
  lens = 0.6,
  layer = 10,
  className,
}: ConsentProps) {
  const id = useId();
  const words = { ...LABELS, ...labels };
  const light = useGlassTheme() === "light";
  const host = useSyncExternalStore(fixed ? takeStart : never, () => start, () => null);
  const rail = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const drop = useRef<HTMLButtonElement>(null);
  const name = useRef<HTMLSpanElement>(null);

  // `undefined` on the server, so the card does not flash before the saved answer is read.
  const raw = useSyncExternalStore(subscribe, () => read(storageKey, days), () => undefined);
  const ready = raw !== undefined && (!fixed || host !== null);
  const optional = purposes.filter((purpose) => !purpose.required);
  const found = parse(raw);
  const answer = found && optional.every((purpose) => typeof found.choice[purpose.id] === "boolean") ? found : null;

  const [again, setAgain] = useState(false);
  const [before, setBefore] = useState<Answer | null>(null);
  const [draft, setDraft] = useState<ConsentChoice>({});
  const [detail, setDetail] = useState(false);
  const [near, setNear] = useState(false);
  const [turning, setTurning] = useState(false);
  const [said, setSaid] = useState("");
  const open = !answer || again;
  const several = optional.length > 1;
  const right = side === "right";

  const kind = (choice: ConsentChoice) => (optional.every((purpose) => choice[purpose.id]) ? "accepted" : optional.some((purpose) => choice[purpose.id]) ? "mixed" : "declined");

  const told = useRef("");
  useEffect(() => {
    if (!answer) {
      told.current = "";
      return;
    }
    const choice = Object.fromEntries(purposes.map((purpose) => [purpose.id, !!purpose.required || answer.choice[purpose.id] === true]));
    const now = JSON.stringify(choice);
    if (now === told.current) return;
    told.current = now;
    onChange?.(choice);
  });

  useEffect(() => {
    if (days > 0) return;
    return () => void visit.delete(storageKey);
  }, [days, storageKey]);

  useLayoutEffect(() => {
    const [box, front, back] = [rail.current, card.current, name.current];
    if (!ready || !box || !front || !back) return;
    const measure = () => {
      box.style.setProperty("--card", `${front.offsetHeight}px`);
      box.style.setProperty("--name", `${back.offsetWidth}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(front);
    observer.observe(back);
    return () => observer.disconnect();
  }, [ready]);

  const asking = ready && !answer;
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setSaid(WORDS.asks), 600);
    return () => clearTimeout(timer);
  }, [asking]);

  const turned = useRef(0);
  const from = useRef<Element | null>(null);
  const follow = useRef(false);
  useLayoutEffect(() => {
    if (!ready) return;
    turned.current = performance.now();
    if (!follow.current) return;
    follow.current = false;
    if (open) card.current?.focus({ preventScroll: true });
    else {
      const back = from.current instanceof HTMLElement && from.current.isConnected ? from.current : drop.current;
      from.current = null;
      back?.focus({ preventScroll: true });
    }
  }, [open, ready]);
  useEffect(() => {
    if (!turning) return;
    const timer = setTimeout(() => setTurning(false), 520);
    return () => clearTimeout(timer);
  }, [turning]);

  const reopen = () => {
    if (!open) {
      const last = answer?.choice ?? {};
      const active = document.activeElement;
      from.current = active === drop.current || active === document.body ? null : active;
      setBefore(answer);
      setDraft(last);
      setDetail(several && kind(last) === "mixed");
      setNear(false);
      setTurning(true);
      setAgain(true);
      follow.current = true;
    } else card.current?.focus({ preventScroll: true });
  };
  const latest = useRef(reopen);
  useEffect(() => {
    latest.current = reopen;
  });
  useEffect(() => {
    const onOpen = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storageKey) latest.current();
    };
    window.addEventListener(OPEN, onOpen);
    return () => window.removeEventListener(OPEN, onOpen);
  }, [storageKey]);

  const fold = () => {
    follow.current = !!card.current?.contains(document.activeElement);
    setTurning(true);
    setAgain(false);
  };
  const reply = (choice: ConsentChoice) => {
    fold();
    setSaid(WORDS[kind(choice)]);
    write(storageKey, Object.fromEntries(optional.map((purpose) => [purpose.id, choice[purpose.id] === true])), days);
  };
  const all = (value: boolean) => reply(Object.fromEntries(optional.map((purpose) => [purpose.id, value])));
  const close = () => (answer ? fold() : all(false));

  const onClickCapture = (event: MouseEvent) => {
    if (event.detail === 0 || performance.now() - turned.current > SETTLE) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    close();
  };

  if (!ready) return null;

  const wide = `min(${width}px, 100cqw)`;
  const edge = (where: "top" | "bottom" | "left" | "right") => (fixed ? `calc(16px + env(safe-area-inset-${where}, 0px))` : "16px");
  const place: CSSProperties = {
    containerType: "size",
    top: edge("top"),
    left: edge("left"),
    right: edge("right"),
    bottom: fixed ? "calc(var(--consent-bottom, 16px) + env(safe-area-inset-bottom, 0px))" : "var(--consent-bottom, 16px)",
  };

  const element = (
    <div ref={rail} className={cn("pointer-events-none z-40 print:hidden", fixed ? "fixed" : "absolute")} style={place}>
      <Glass
        tint={tint ?? (light ? "light" : "dark")}
        frost={open ? frost : Math.min(frost, 1.2)}
        lens={open ? lens : lens * 2}
        bezel={open ? 14 : 12}
        layer={layer}
        onClickCapture={onClickCapture}
        className={cn(
          "pointer-events-auto absolute bottom-0 animate-fade-in overflow-hidden text-white duration-[440ms] motion-reduce:animate-none light:text-ink",
          turning ? "transition-[width,height,border-radius]" : "transition-[width,border-radius]",
          EASE,
          right ? "right-0" : "left-0",
          className,
        )}
        style={{
          width: open ? wide : near ? "min(var(--name), 100cqw)" : DROP,
          height: open ? "var(--card)" : DROP,
          borderRadius: open ? 32 : DROP / 2,
        }}
      >
        <GlassLight>
          {light ? <Aura color="#ffffff" spread={1} blur={0} className={cn("-inset-[200%] transition-opacity duration-[440ms]", EASE, open ? "opacity-55" : "opacity-30")} /> : null}
        </GlassLight>
        <span aria-hidden="true" className={cn("absolute inset-px rounded-[inherit] bg-[#08080c] transition-opacity duration-[440ms] light:hidden", EASE, open ? "opacity-24" : "opacity-15")} />
        <section
          ref={card}
          id={id}
          aria-labelledby={`${id}title`}
          tabIndex={-1}
          inert={!open}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute bottom-0 flex max-h-[100cqh] flex-col p-5 outline-none",
            open ? SHOWN : cn(GONE, "[&_.glass]:opacity-0"),
            // The engine ignores the opacity of parent elements.
            "[&_.glass]:animate-fade-in [&_.glass]:transition-[opacity,translate,color] motion-reduce:[&_.glass]:animate-none motion-reduce:[&_.glass]:transition-none",
            right ? "right-0" : "left-0",
          )}
          style={{ width: wide }}
        >
          <h2 id={`${id}title`} className="type-title pr-10 text-balance">
            {title}
          </h2>
          <div className={cn("mt-2 text-[14px] leading-[1.5] text-pretty [&_a]:underline [&_a]:decoration-current/45 [&_a]:underline-offset-3 [&_a]:hover:decoration-current", QUIET)}>{description}</div>
          {before ? (
            <p className="mt-3 text-[13px] leading-[18px]">{words[kind(before.choice)].replace("{date}", new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(before.at))}</p>
          ) : null}

          {several ? (
            <div
              inert={!detail}
              className={cn(
                "-mx-5 grid min-h-0 transition-[grid-template-rows,opacity,visibility] duration-300",
                EASE,
                detail ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="flex min-h-0 flex-col justify-end overflow-hidden">
                <ul
                  role="list"
                  className={cn("min-h-0 overflow-y-auto overscroll-contain px-5", detail ? "shrink [transition:flex-shrink_0s_300ms]" : "shrink-0")}
                >
                  {purposes.map((purpose) => (
                    <li key={purpose.id} className="flex items-center gap-4 border-t border-white/12 py-3.5 first:mt-4 light:border-ink/12">
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] leading-5">{purpose.label}</p>
                        {purpose.description ? <p className={cn("mt-0.5 text-[13px] leading-[18px] text-pretty", QUIET)}>{purpose.description}</p> : null}
                      </div>
                      {purpose.required ? (
                        <span className={cn("shrink-0 text-[13px] leading-5", QUIET)}>{words.required}</span>
                      ) : (
                        <Switch
                          label={purpose.label}
                          checked={draft[purpose.id] === true}
                          onChange={(checked) => setDraft((last) => ({ ...last, [purpose.id]: checked }))}
                          className="after:absolute after:-inset-x-2 after:-inset-y-[7px]"
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          <div className={cn("grid shrink-0 grid-cols-2 gap-2", detail ? "mt-3" : "mt-5")}>
            {detail ? (
              <Reply frost={frost} onClick={() => reply(draft)} className="col-span-2">
                {words.save}
              </Reply>
            ) : (
              <>
                <Reply frost={frost} onClick={() => all(false)}>
                  {several ? words.declineAll : words.decline}
                </Reply>
                <Reply frost={frost} onClick={() => all(true)}>
                  {several ? words.acceptAll : words.accept}
                </Reply>
              </>
            )}
          </div>
          {several ? (
            <button type="button" onClick={() => setDetail(!detail)} className={cn("mt-2 -mb-2 h-10 shrink-0 cursor-pointer rounded-full text-[14px]", FOCUS, "ring-inset")}>
              <span className="underline decoration-current/40 underline-offset-4">{detail ? words.together : words.choose}</span>
            </button>
          ) : null}
          <button
            type="button"
            aria-label={answer ? WORDS.close : WORDS.closeUnanswered}
            onClick={close}
            className={cn("absolute top-3 right-3 grid size-10 cursor-pointer place-items-center rounded-full transition-colors hover:bg-white/8 light:hover:bg-ink/6", FOCUS)}
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </section>

        <button
          ref={drop}
          type="button"
          aria-label={words.reopen}
          aria-expanded={open}
          aria-controls={id}
          inert={open}
          onClick={reopen}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") setNear(true);
          }}
          onPointerLeave={() => setNear(false)}
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) setNear(true);
          }}
          onBlur={() => setNear(false)}
          className={cn(
            "absolute inset-0 cursor-pointer rounded-full ring-inset",
            FOCUS,
            open ? GONE : SHOWN,
          )}
        >
          <span ref={name} aria-hidden="true" className={cn("absolute top-0 flex h-11 w-max items-center gap-2.5 text-[14px]", right ? "right-0 flex-row-reverse pr-[13px] pl-5" : "left-0 pr-5 pl-[13px]")}>
            <span className="grid size-[18px] place-items-center">{icon ?? <Cookie size={18} strokeWidth={1.5} />}</span>
            <span className={cn("transition-opacity", EASE, near ? "delay-75 duration-300" : "opacity-0 duration-100")}>{words.reopen}</span>
          </span>
        </button>
      </Glass>
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
  if (!fixed) return element;
  return host ? createPortal(element, host) : null;
}
