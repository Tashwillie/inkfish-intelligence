"use client";

import { useActionState } from "react";
import { Button } from "../../components/button";
import { Field } from "../../components/field";
import { startSignIn, type SignInState } from "./actions";

export function SignInForm({ unavailable }: { unavailable: boolean }) {
  const [state, action, pending] = useActionState(startSignIn, null as SignInState);

  if (unavailable) {
    return <p className="m-0 text-ink-slate">Sign-in is not available.</p>;
  }

  return (
    <div className="flex flex-col gap-3.5">
      <form action={action}>
        <input type="hidden" name="provider" value="microsoft" />
        <Button type="submit" disabled={pending}>
          Continue with Microsoft
        </Button>
      </form>
      <form action={action}>
        <input type="hidden" name="provider" value="google" />
        <Button type="submit" disabled={pending}>
          Continue with Google
        </Button>
      </form>
      <div className="flex items-center gap-2 text-[length:var(--text-small)] text-ink-slate">
        <span className="h-px flex-1 bg-[var(--ink-line)]" />
        or
        <span className="h-px flex-1 bg-[var(--ink-line)]" />
      </div>
      <form action={action} className="flex flex-col gap-3.5">
        <input type="hidden" name="provider" value="email" />
        <Field label="Work email" name="email" type="email" autoComplete="username" />
        <Button type="submit" variant="primary" disabled={pending}>
          Continue
        </Button>
      </form>
      {state?.error ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {state.error}
        </p>
      ) : null}
      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
        Two-step verification is required.{" "}
        <a href="/account-access">Forgot password?</a>
      </p>
    </div>
  );
}
