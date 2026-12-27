"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Droplet, Eye, EyeOff } from "lucide-react";
import { Aura, Glass, GlassLight, useGlassTheme, type GlassTint } from "@anyglass/react";
import { TextField } from "@/components/anyglass/text-field";
import { cn } from "@/lib/utils";

export type SignInProvider = {
  /** Passed to `onProvider`, for example `"google"`. */
  id: string;
  /** Shown on the button. Screen readers hear "Continue with" before it. */
  label: string;
  /** A 16 px icon in `currentColor`. */
  icon?: ReactNode;
};

type SignInCardProps = {
  /** Called with the form values. The native submit is prevented. */
  onSubmit?: (credentials: { email: string; password: string }) => void;
  /** Called with the `id` of the provider. */
  onProvider?: (id: string) => void;
  /** Google and GitHub by default. `[]` hides the buttons and the "or" divider. */
  providers?: SignInProvider[];
  /** "Welcome back" by default. */
  title?: ReactNode;
  description?: ReactNode;
  /** A logo of about 18 px, shown in a small lens above the title. */
  logo?: ReactNode;
  /** Shows a "Forgot password?" link. */
  forgotHref?: string;
  /** Shows a "Create one" link under the button. */
  signUpHref?: string;
  /** Color of the faint light at the top of the card. */
  light?: string;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur in px, shared with the fields and buttons. Defaults to 18. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** `false` stops the buttons from stretching. */
  liquid?: boolean;
  /** Glass layer of the card. The buttons use the next one. */
  layer?: number;
  className?: string;
};

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={15} height={15} fill="currentColor">
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width={16} height={16} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

const PROVIDERS: SignInProvider[] = [
  { id: "google", label: "Google", icon: <GoogleMark /> },
  { id: "github", label: "GitHub", icon: <GitHubMark /> },
];

/**
 * A sign-in card in frosted glass, with provider buttons, email and password.
 *
 * @example
 * <SignInCard forgotHref="/forgot" signUpHref="/sign-up" onSubmit={({ email, password }) => signIn(email, password)} />
 */
export function SignInCard({
  onSubmit,
  onProvider,
  providers = PROVIDERS,
  title,
  description = "Sign in to your account to continue.",
  logo,
  forgotHref,
  signUpHref,
  light = "rgb(150 120 255 / 0.6)",
  tint,
  frost = 18,
  lens,
  liquid,
  layer,
  className,
}: SignInCardProps) {
  const [visible, setVisible] = useState(false);
  const page = useGlassTheme();
  const above = layer === undefined ? undefined : layer + 1;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSubmit?.({ email: String(data.get("email") ?? ""), password: String(data.get("password") ?? "") });
  };

  return (
    <Glass
      as="form"
      tint={tint ?? (page === "light" ? "light" : "dark")}
      frost={frost}
      lens={lens}
      layer={layer}
      aria-label="Sign in"
      onSubmit={submit}
      className={cn("relative flex w-[380px] max-w-full flex-col gap-6 rounded-[40px] p-7", className)}
    >
      <GlassLight>
        <Aura color={light} spread={0.66} drift="glide" className="-top-[150px] left-[50px] h-[220px] w-[280px]" />
      </GlassLight>

      <header className="flex flex-col items-center gap-4 text-center">
        <Glass lens frost={0} layer={above} aria-hidden="true" className="grid size-10 place-items-center rounded-full text-white light:text-ink">
          {logo ?? <Droplet size={18} strokeWidth={1.6} />}
        </Glass>
        <div className="flex flex-col gap-1.5">
          <h2 className="type-title text-white light:text-ink">{title ?? <>Welcome <span className="type-serif">back</span></>}</h2>
          {description ? <p className="type-label light:text-ink/65">{description}</p> : null}
        </div>
      </header>

      {providers.length > 0 ? (
        <>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(providers.length, 2)}, minmax(0, 1fr))` }}>
            {providers.map((provider) => (
              <Glass
                key={provider.id}
                as="button"
                type="button"
                frost={frost}
                layer={above}
                liquid={liquid}
                aria-label={`Continue with ${provider.label}`}
                onClick={() => onProvider?.(provider.id)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full text-[13px] text-white light:text-ink"
              >
                {provider.icon}
                {provider.label}
              </Glass>
            ))}
          </div>
          <div aria-hidden="true" className="-my-1 flex items-center gap-3">
            <span className="h-px flex-1 bg-white/16 light:bg-ink/12" />
            <span className="type-meta light:text-ink/60">or</span>
            <span className="h-px flex-1 bg-white/16 light:bg-ink/12" />
          </div>
        </>
      ) : null}

      <div className="flex flex-col gap-4">
        <TextField frost={frost} label="Email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
        <div className="relative">
          <TextField frost={frost} label="Password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required placeholder="••••••••" style={{ paddingRight: 28 }} />
          {forgotHref ? (
            <a href={forgotHref} className="type-meta absolute top-0 right-1 leading-[18px] transition-colors hover:text-white light:text-ink/60 light:hover:text-ink">
              Forgot password?
            </a>
          ) : null}
          <button
            type="button"
            aria-label="Show password"
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
            className="absolute right-1.5 bottom-1.5 grid size-9 place-items-center rounded-full text-white/56 transition-colors hover:text-white light:text-ink/60 light:hover:text-ink"
          >
            {visible ? <EyeOff size={16} strokeWidth={1.6} /> : <Eye size={16} strokeWidth={1.6} />}
          </button>
        </div>
      </div>

      <Glass as="button" type="submit" tint="light" frost={frost} layer={above} liquid={liquid} className="h-12 w-full rounded-full text-[14px] font-medium text-white light:text-ink">
        Sign in
      </Glass>

      {signUpHref ? (
        <p className="type-label -mt-1 text-center light:text-ink/65">
          No account?{" "}
          <a href={signUpHref} className="text-white underline-offset-4 hover:underline light:text-ink">
            Create one
          </a>
        </p>
      ) : null}
    </Glass>
  );
}
