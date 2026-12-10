"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, LockKeyhole, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { signIn, verifyMfa } from "@/features/auth/slice";
import type { LoginInput, LoginPortal } from "@/features/auth/types";
import { toApiProblem } from "@/lib/api/async-state";
import { useAppDispatch } from "@/store/hooks";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type FormValues = z.infer<typeof schema>;

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-card-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

export default function AdminLoginPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [error, setError] = useState("");
  // When set, the password succeeded and the account is awaiting a second factor.
  const [challenge, setChallenge] = useState<{ token: string; portal: LoginPortal } | null>(null);
  const [code, setCode] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  async function finishMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge) return;
    setError("");
    try {
      await dispatch(
        verifyMfa({ challengeToken: challenge.token, code: code.trim(), portal: challenge.portal }),
      ).unwrap();
      router.replace("/admin/orders");
    } catch (cause) {
      setError(toApiProblem(cause).detail);
    }
  }

  async function onSubmit(values: FormValues) {
    setError("");

    try {
      const result = await dispatch(signIn({ ...values, portal: "staff" } as LoginInput)).unwrap();
      if (result.mfaRequired) {
        setChallenge({ token: result.challengeToken, portal: "staff" });
      } else {
        router.replace("/admin/orders");
      }
    } catch (cause) {
      setError(toApiProblem(cause).detail);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to yourMate
        </Link>

        <div className="rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-(--shadow) sm:p-8">
          <div className="mb-7 grid size-12 place-items-center rounded-xl bg-accent text-accent-foreground">
            <LockKeyhole size={23} aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-foreground uppercase">
            Staff access
          </p>
          <h1 className="mt-2 font-display text-4xl tracking-tight">
            Order desk
          </h1>

          {challenge ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Enter the 6-digit code from your authenticator app (or a recovery code) to finish signing in.
              </p>
              <form noValidate className="mt-7 space-y-5" onSubmit={finishMfa}>
                <div>
                  <label htmlFor="staff-mfa-code" className="mb-2 block text-sm font-semibold">
                    Authentication code
                  </label>
                  <input
                    id="staff-mfa-code"
                    inputMode="text"
                    autoComplete="one-time-code"
                    autoFocus
                    aria-invalid={Boolean(error)}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    className={fieldClass}
                  />
                </div>
                {error && (
                  <p role="alert" className="rounded-xl border border-border bg-background p-3 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={code.trim().length === 0}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:-translate-y-px hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogIn size={17} aria-hidden="true" />
                  Verify code
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Sign in with a staff account to manage yourMate orders.
              </p>

              <form
                noValidate
                className="mt-7 space-y-5"
                onSubmit={(event) => void handleSubmit(onSubmit)(event)}
              >
                <div>
                  <label htmlFor="staff-email" className="mb-2 block text-sm font-semibold">
                    Email address
                  </label>
                  <input
                    id="staff-email"
                    type="email"
                    autoComplete="username"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "staff-email-error" : undefined}
                    className={fieldClass}
                    {...register("email")}
                  />
                  {errors.email && (
                    <p id="staff-email-error" className="mt-1 text-sm text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="staff-password" className="mb-2 block text-sm font-semibold">
                    Password
                  </label>
                  <input
                    id="staff-password"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "staff-password-error" : undefined}
                    className={fieldClass}
                    {...register("password")}
                  />
                  {errors.password && (
                    <p id="staff-password-error" className="mt-1 text-sm text-destructive">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                {error && (
                  <p role="alert" className="rounded-xl border border-border bg-background p-3 text-sm text-destructive">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:-translate-y-px hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogIn size={17} aria-hidden="true" />
                  {isSubmitting ? "Signing in…" : "Sign in to order desk"}
                </button>
              </form>

              <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
                Demo mode accepts the seeded staff account{" "}
                <span className="font-semibold">staff@yourmate.test</span>. This is
                not production authentication.
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}