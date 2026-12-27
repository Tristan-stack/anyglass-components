"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Glass, type GlassTint } from "@anyglass/react";
import { Button } from "@/components/anyglass/button";
import { cn } from "@/lib/utils";

/** `invalid` is a malformed address, `refused` an answer from the server, `already` an address already on the list. */
export type EmailCaptureState = "idle" | "invalid" | "sending" | "refused" | "already" | "done";

/** Nothing on success, `"already"`, or an `error` message to display. */
export type EmailCaptureResult = void | "already" | { error: string };

const LABELS = {
  /** Field name for screen readers. */
  field: "Email address",
  placeholder: "you@example.com",
  sending: "Sending…",
  /** Displayed in the drop. One short word. */
  thanks: "Thanks",
  done: "You're on the list.",
  already: "You were already on the list.",
  change: "Use another address",
  refused: "We couldn't add you just now. Please try again.",
  empty: "Type your email address first.",
  noAt: "This address has no @.",
  noName: "The part before the @ is missing.",
  noEnd: "The end of this address is missing, like “.com”.",
  odd: "This address contains a space, a comma or an extra @.",
};
export type EmailCaptureLabels = typeof LABELS;

type EmailCaptureProps = {
  title?: ReactNode;
  /** Heading level. Defaults to `h2`. */
  as?: "h1" | "h2" | "h3" | "h4";
  description?: ReactNode;
  /** Text under the field, for example how often you write and how to unsubscribe. */
  note: ReactNode;
  /** Button text. Defaults to `"Join the list"`. */
  cta?: string;
  /** Called with a valid address. The button waits for the promise. Server Functions work. */
  onSubmit?: (email: string) => EmailCaptureResult | Promise<EmailCaptureResult>;
  /** Form URL. With `onSubmit`, only used without JavaScript or before hydration. */
  action?: string;
  method?: "get" | "post";
  /** Field name in the submitted form. Defaults to `email`. */
  name?: string;
  /** Hidden inputs for the submitted form. */
  children?: ReactNode;
  /** Sets the state at first and on each change, for example after a plain form submission. */
  state?: EmailCaptureState;
  defaultEmail?: string;
  /** Defaults to `center`. `start` aligns everything left. */
  align?: "center" | "start";
  /** Overrides for the other texts, for example to translate them. */
  labels?: Partial<EmailCaptureLabels>;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 6. */
  frost?: number;
  /** Lens strength. Defaults to 1. */
  lens?: number;
  /** Glass layer of the capsule. The button uses the next one. */
  layer?: number;
  className?: string;
};

/** px */
const DROP = 76;
const FOLD = "duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const QUIET = "text-white/80 light:text-ink/90";

function flaw(email: string): "empty" | "noAt" | "noName" | "noEnd" | "odd" | null {
  if (!email) return "empty";
  const [name, domain, ...more] = email.split("@");
  if (domain === undefined) return "noAt";
  if (more.length || /[\s,;]/.test(email)) return "odd";
  if (!name) return "noName";
  return /^[^.]+(\.[^.]+)*\.[^.]{2,}$/.test(domain) ? null : "noEnd";
}

/**
 * An email sign-up form in a glass capsule, which closes into a drop once the address is sent.
 *
 * @example
 * <EmailCapture
 *   title="Be there on day one"
 *   note="One email when it opens. Unsubscribe with a click."
 *   onSubmit={async (email) => { await join(email); }}
 * />
 */
export function EmailCapture({
  title,
  as: Title = "h2",
  description,
  note,
  cta = "Join the list",
  onSubmit,
  action,
  method = "post",
  name = "email",
  children,
  state = "idle",
  defaultEmail = "",
  align = "center",
  labels,
  tint,
  frost = 6,
  lens = 1,
  layer,
  className,
}: EmailCaptureProps) {
  const id = useId();
  const words = { ...LABELS, ...labels };
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const next = useRef<"field" | "change" | null>(null);

  const enter = (now: EmailCaptureState) => ({ asked: state, now, email: defaultEmail, error: now === "invalid" ? words[flaw(defaultEmail) ?? "odd"] : words.refused });
  const [current, setCurrent] = useState(() => enter(state));
  if (current.asked !== state) setCurrent(enter(state));
  const { now, email, error } = current;
  const sending = now === "sending";
  const folded = now === "done" || now === "already";
  const sent = sending || folded;
  const wrong = now === "invalid" || now === "refused";

  useEffect(() => {
    if (next.current === "field") {
      field.current?.focus({ preventScroll: true });
      field.current?.select();
    } else if (next.current === "change") change.current?.focus({ preventScroll: true });
    next.current = null;
  }, [now]);

  // Restored from the back/forward cache, the form would still be in its sending state.
  useEffect(() => {
    const back = (event: PageTransitionEvent) => {
      if (event.persisted) setCurrent((last) => (last.now === "sending" ? { ...last, now: "idle" } : last));
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  const refuse = (typed: string) => {
    setCurrent((last) => ({ ...last, now: "invalid", email: typed, error: words[flaw(typed) ?? "odd"] }));
    field.current?.focus();
  };

  const answer = (result: EmailCaptureResult) => {
    const active = document.activeElement;
    // Does not take the focus from another part of the page.
    const here = !active || active === document.body || form.current?.contains(active);
    const kept = typeof result === "object";
    if (!kept && here) next.current = "change";
    setCurrent((last) => {
      if (last.now !== "sending") return last;
      return kept ? { ...last, now: "refused", error: result.error } : { ...last, now: result === "already" ? "already" : "done" };
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    const typed = field.current?.value.trim() ?? "";
    if (sent) return event.preventDefault();
    if (flaw(typed)) {
      event.preventDefault();
      return refuse(typed);
    }
    setCurrent((last) => ({ ...last, now: "sending", email: typed }));
    if (action && !onSubmit) return;
    event.preventDefault();
    new Promise<EmailCaptureResult>((resolve) => resolve(onSubmit?.(typed))).then(answer, (reason: unknown) => {
      console.error(reason);
      answer({ error: words.refused });
    });
  };

  const center = align === "center";
  /** Estimated from the letters, wider for CJK. */
  const drop = Math.max(DROP, Math.round([...words.thanks].reduce((sum, letter) => sum + (letter > "\u2e80" ? 15 : 8.2), 26)));

  return (
    <section
      aria-label={title ? undefined : cta}
      aria-labelledby={title ? `${id}title` : undefined}
      className={cn("@container flex w-full flex-col text-white light:text-ink", center && "items-center text-center", className)}
    >
      {title ? (
        <Title id={`${id}title`} className="max-w-[18ch] text-[clamp(28px,5.4cqw,52px)] leading-[1.08] font-light tracking-[-0.035em] text-balance">
          {title}
        </Title>
      ) : null}
      {description ? <p className={cn("max-w-[46ch] text-[15px] leading-[1.55] text-pretty", title && "mt-4", QUIET)}>{description}</p> : null}

      <form
        ref={form}
        action={action}
        method={action ? method : undefined}
        onSubmit={submit}
        className={cn("w-full max-w-[460px] [--tall:106px] @min-[400px]:[--tall:56px]", (title || description) && "mt-9")}
      >
        {children}
        <div className="@container relative h-(--tall)">
          <Glass
            tint={tint}
            frost={folded ? Math.min(frost, 0.6) : frost}
            lens={folded ? lens * 1.3 : lens}
            layer={layer}
            className={cn(
              "absolute top-1/2 -translate-y-1/2 overflow-hidden transition-[width,height,border-radius,box-shadow]",
              FOLD,
              center ? "left-1/2 -translate-x-1/2" : "left-0",
              folded ? "rounded-[38px]" : "rounded-[28px]",
              wrong
                ? "shadow-[inset_0_0_0_1px_rgb(255_157_146/0.7)] light:shadow-[inset_0_0_0_1px_rgb(118_17_10/0.55)]"
                : "has-[input:focus-visible]:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.32)] light:has-[input:focus-visible]:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.24)]",
            )}
            style={{ maxWidth: "100%", width: folded ? drop : "100%", height: folded ? DROP : "var(--tall)" }}
          >
            {/* Full width even while the capsule closes, so the text does not move. */}
            <div
              inert={folded}
              className={cn(
                "absolute top-1/2 flex h-(--tall) w-[100cqw] -translate-y-1/2 flex-col p-1.5 @min-[400px]:flex-row",
                center ? "left-1/2 -translate-x-1/2" : "left-0",
              )}
            >
              <label htmlFor={`${id}field`} className="sr-only">
                {words.field}
              </label>
              <input
                ref={field}
                id={`${id}field`}
                // No name without `action`, so the address never ends up in the URL.
                name={action ? name : undefined}
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                enterKeyHint="send"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={words.placeholder}
                defaultValue={defaultEmail}
                readOnly={sending}
                aria-invalid={now === "invalid" || undefined}
                aria-describedby={`${id}message ${id}note`}
                onInvalid={(event) => {
                  // Replaces the validation bubble of the browser.
                  event.preventDefault();
                  refuse(event.currentTarget.value.trim());
                }}
                onChange={(event) => {
                  if (now === "refused" || (now === "invalid" && !flaw(event.target.value.trim()))) setCurrent((last) => ({ ...last, now: "idle" }));
                }}
                className={cn(
                  "h-11 w-full min-w-0 flex-1 bg-transparent px-4 text-[16px] text-white outline-none placeholder:text-white/75 light:text-ink light:placeholder:text-ink/92",
                  "transition-opacity duration-150 motion-reduce:transition-none @max-[399px]:mb-1.5 @max-[399px]:flex-none",
                  folded && "opacity-0",
                )}
              />
              <Button
                type="submit"
                size="lg"
                layer={layer === undefined ? undefined : layer + 1}
                aria-disabled={sending || undefined}
                className={cn("h-11 px-5 transition-opacity duration-150 motion-reduce:transition-none", sending && "cursor-default", folded && "opacity-0")}
              >
                <span className="grid place-items-center *:col-start-1 *:row-start-1 *:transition-opacity *:duration-200">
                  <span aria-hidden={sent} className={cn(sent && "opacity-0")}>
                    {cta}
                  </span>
                  <span aria-hidden={!sent} className={cn(!sent && "opacity-0")}>
                    {words.sending}
                  </span>
                </span>
              </Button>
            </div>
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 grid place-items-center text-[15px] tracking-[-0.01em] whitespace-nowrap transition-opacity motion-reduce:transition-none",
                folded ? "delay-200 duration-300" : "opacity-0 duration-100",
              )}
            >
              {words.thanks}
            </span>
          </Glass>
        </div>

        <div className="mt-5 grid min-h-10 text-[13px] leading-5 *:col-start-1 *:row-start-1 light:[text-shadow:0_0_3px_rgb(255_255_255/0.6),0_0_8px_rgb(255_255_255/0.75),0_0_14px_rgb(255_255_255/0.75)]">
          <p id={`${id}note`} className={cn("text-pretty text-white/80 light:text-ink", (wrong || folded) && "invisible")}>
            {note}
          </p>
          <div className={cn("flex min-w-0 flex-col", center && "items-center")}>
            <p id={`${id}message`} role="status" className="text-pretty">
              {sending ? <span className="sr-only">{words.sending}</span> : null}
              {wrong ? (
                <span className="block animate-fade-in">
                  <CircleAlert size={14} strokeWidth={2} aria-hidden="true" className="mr-1.5 inline-block -translate-y-px text-[#ff9d92] light:text-[#a3160c]" />
                  {error}
                </span>
              ) : null}
              {folded ? (
                <span className="block animate-fade-in [animation-delay:160ms] [animation-fill-mode:backwards]">
                  <span className="sr-only">{words.thanks}. </span>
                  {words[now]}
                </span>
              ) : null}
            </p>
            {folded ? (
              <p className="flex max-w-full min-w-0 animate-fade-in gap-4 [animation-delay:160ms] [animation-fill-mode:backwards]">
                {email ? <span className="min-w-0 truncate text-white/80 light:text-ink">{email}</span> : null}
                <button
                  ref={change}
                  type="button"
                  onClick={() => {
                    next.current = "field";
                    setCurrent((last) => ({ ...last, now: "idle" }));
                  }}
                  className="relative -mx-2 shrink-0 cursor-pointer rounded-full px-2 [text-shadow:inherit] underline decoration-current/40 underline-offset-3 transition-colors outline-none after:absolute after:inset-x-0 after:-top-1.5 after:-bottom-3.5 hover:decoration-current focus-visible:ring-2 focus-visible:ring-white/60 light:focus-visible:ring-ink/45"
                >
                  {words.change}
                </button>
              </p>
            ) : null}
          </div>
        </div>
      </form>
    </section>
  );
}
