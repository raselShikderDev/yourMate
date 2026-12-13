"use client";

import { useState } from "react";
import { actionClass } from "@/components/shared/empty-state";
import { Input } from "@/components/ui/input";

export function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const emailInvalid = !email.includes("@");

  return (
    <section aria-label="Newsletter signup" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-border bg-card p-8 text-card-foreground">
        <h2 className="font-display text-2xl tracking-tight">Stay in the loop</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Deals, new arrivals, and stories — straight to your inbox. No spam.
        </p>
        {submitted ? (
          <p role="status" className="mt-6 text-sm text-muted-foreground">
            Thanks — you&apos;re on the list.
          </p>
        ) : (
          <form
            className="mt-6 flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              setSubmitted(true);
            }}
          >
            <Input
              type="email"
              name="email"
              placeholder="you@example.com"
              required
              aria-label="Email address"
              className="flex-1"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <button type="submit" disabled={emailInvalid} className={actionClass}>
              Subscribe
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
