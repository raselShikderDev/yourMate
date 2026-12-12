"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShoppingBag, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { signIn, signUp, verifyMfa } from "@/features/auth/slice";
import { isBackOfficeRole, type LoginPortal, type Role } from "@/features/auth/types";
import { useAppDispatch } from "@/store/hooks";
import { Spinner } from "@/components/shared/spinner";
import { DemoLoginModal } from "@/components/auth/demo-login-modal";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

const registerSchema = loginSchema.extend({
  password: z.string().min(12, "Use at least 12 characters").max(128),
  firstName: z.string().trim().min(1, "Enter your first name").max(80),
  lastName: z.string().trim().min(1, "Enter your last name").max(80),
});

type FormValues = z.infer<typeof registerSchema>;

function safeDestination(value: string | null, fallback: string): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}

function errorDetail(value: unknown): string {
  if (typeof value === "object" && value !== null && "detail" in value && typeof value.detail === "string") {
    return value.detail;
  }
  return "We couldn’t complete that request. Please try again.";
}

const inputClass =
  "mt-1 block min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:-translate-y-px hover:bg-primary-hover active:translate-y-0 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60";

export function AuthForm({ mode }: { mode: "login" | "register" | "staff" }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const search = useSearchParams();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  // When set, the password succeeded and the account awaits a second factor.
  const [challenge, setChallenge] = useState<{ token: string; portal: LoginPortal } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const registering = mode === "register";
  const portal: LoginPortal = mode === "staff" ? "staff" : "customer";

  const form = useForm<FormValues>({
    resolver: zodResolver(registering ? registerSchema : loginSchema),
    defaultValues: {
      email: "",
      password: "",
      firstName: "",
      lastName: "",
    },
  });

  function destinationFor(user: { role: Role }): string {
    if (isBackOfficeRole(user.role)) return "/admin";
    return safeDestination(search.get("next"), "/account");
  }

  async function finishMfa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge || !mfaCode.trim()) return;
    setSubmitError(null);
    try {
      const result = await dispatch(
        verifyMfa({ challengeToken: challenge.token, code: mfaCode.trim(), portal: challenge.portal }),
      ).unwrap();
      setChallenge(null);
      setMfaCode("");
      if (result.user) router.replace(destinationFor(result.user));
    } catch (error) {
      setSubmitError(errorDetail(error));
    }
  }

  async function submit(values: FormValues) {
    // handleSubmit already serialises submissions (isSubmitting is true until
    // this resolves) and resets the flag afterwards, so an extra guard here is
    // redundant — and because it runs *inside* handleSubmit, `isSubmitting` is
    // already true on entry, which silently swallowed every real submit.
    setSubmitError(null);

    try {
      if (registering) {
        const result = await dispatch(signUp({
          email: values.email,
          password: values.password,
          firstName: values.firstName,
          lastName: values.lastName,
        })).unwrap();
        form.reset({ email: "", password: "", firstName: "", lastName: "" });
        if (result.user) router.replace(destinationFor(result.user));
        return;
      }

      const result = await dispatch(signIn({
        email: values.email,
        password: values.password,
        portal,
      })).unwrap();

      form.reset({ email: "", password: "", firstName: "", lastName: "" });

      if (result.mfaRequired && result.challengeToken) {
        setChallenge({ token: result.challengeToken, portal });
      } else if (result.user) {
        router.replace(destinationFor(result.user));
      }
    } catch (error) {
      setSubmitError(errorDetail(error));
    }
  }

  const title = registering ? "Create your account" : mode === "staff" ? "Staff sign in" : "Welcome back";
  const description = registering
    ? "Save your details and keep every order in one place."
    : mode === "staff"
      ? "Access the yourMate order desk."
      : "Pick up where you left off.";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ShoppingBag size={18} aria-hidden="true" />
          </span>
          yourMate
        </Link>

        <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-(--shadow) sm:p-8">
          <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-accent-foreground uppercase">
            {mode === "staff" ? "Order desk" : "Your yourMate"}
          </p>
          <h1 className="font-display text-3xl tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>

          {challenge ? (
            <form className="mt-7 space-y-4" onSubmit={finishMfa} noValidate>
              <p className="text-sm text-muted-foreground">
                Enter the 6-digit code from your authenticator app, or a recovery code.
              </p>
              <label className="block text-sm font-semibold">
                Authentication code
                <input
                  className={inputClass}
                  autoComplete="one-time-code"
                  autoFocus
                  value={mfaCode}
                  onChange={(event) => setMfaCode(event.target.value)}
                  aria-invalid={!!submitError}
                />
              </label>
              {submitError && (
                <p role="alert" className="rounded-xl border border-destructive/40 p-3 text-sm text-destructive">
                  {submitError}
                </p>
              )}
              <button className={buttonClass} type="submit" disabled={mfaCode.trim().length === 0}>
                Verify code <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
          ) : (
          <form className="mt-7 space-y-4" onSubmit={form.handleSubmit(submit)} noValidate>
            {registering && (
              <div className="grid gap-4 sm:grid-cols-2">
                {(["firstName", "lastName"] as const).map((field) => (
                  <label key={field} className="block text-sm font-semibold">
                    {field === "firstName" ? "First name" : "Last name"}
                    <input
                      className={inputClass}
                      autoComplete={field === "firstName" ? "given-name" : "family-name"}
                      aria-invalid={!!form.formState.errors[field]}
                      {...form.register(field)}
                    />
                    {form.formState.errors[field] && (
                      <span className="mt-1 block text-xs text-destructive" role="alert">
                        {form.formState.errors[field]?.message}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            )}

            <label className="block text-sm font-semibold">
              Email address
              <input
                className={inputClass}
                type="email"
                autoComplete="email"
                aria-invalid={!!form.formState.errors.email}
                {...form.register("email")}
              />
              {form.formState.errors.email && (
                <span className="mt-1 block text-xs text-destructive" role="alert">
                  {form.formState.errors.email.message}
                </span>
              )}
            </label>

            <label className="block text-sm font-semibold">
              Password
              <span className="relative block mt-1">
                <input
                  className={inputClass}
                  type={showPassword ? "text" : "password"}
                  autoComplete={registering ? "new-password" : "current-password"}
                  aria-invalid={!!form.formState.errors.password}
                  {...form.register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-2 -translate-y-1/2 inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff size={17} aria-hidden="true" />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </span>
              {form.formState.errors.password && (
                <span className="mt-1 block text-xs text-destructive" role="alert">
                  {form.formState.errors.password.message}
                </span>
              )}
            </label>

            {submitError && (
              <p role="alert" className="rounded-xl border border-destructive/40 p-3 text-sm text-destructive">
                {submitError}
              </p>
            )}

            <button className={buttonClass} type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? (<><Spinner size={16} /> Please wait…</>)
                : (<>{registering ? "Create account" : "Sign in"} <ArrowRight size={16} aria-hidden="true" /></>)}
            </button>

            {mode === "login" && (
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-border bg-background px-5 text-sm font-semibold text-foreground transition hover:bg-accent/5 active:scale-[0.98]"
              >
                <Sparkles size={16} aria-hidden="true" />
                Quick sign in
              </button>
            )}
          </form>
          )}

          {mode !== "staff" && !challenge && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {registering ? "Already have an account? " : "New to yourMate? "}
              <Link
                className="font-semibold text-accent-foreground underline-offset-4 hover:underline"
                href={registering ? "/login" : "/register"}
              >
                {registering ? "Sign in" : "Create an account"}
              </Link>
            </p>
          )}
        </div>

        <DemoLoginModal open={demoOpen} onClose={() => setDemoOpen(false)} />

        <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
          <LockKeyhole size={14} aria-hidden="true" />
          Sign-in uses pre-provisioned accounts for this environment. No payment is processed here, and account data is not persisted across reloads.
        </p>
      </div>
    </main>
  );
}