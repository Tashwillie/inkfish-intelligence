"use client";

import { useActionState } from "react";
import { Button } from "../../../components/button";
import { completeStubSignIn, type SignInState } from "../actions";

export function VerifyForm({ localHint }: { localHint: boolean }) {
  const [state, action, pending] = useActionState(completeStubSignIn, null as SignInState);

  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
        Step 2 of 2
      </p>
      <h2 className="m-0 text-[length:var(--text-h2)]">Enter your 6-digit code</h2>
      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">From your authenticator app.</p>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold">
        Code
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          className="min-h-10 max-w-[160px] rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 text-[length:var(--text-body)] font-normal tracking-[0.3em]"
        />
      </label>
      {localHint ? <p className="m-0 text-[length:var(--text-small)] text-ink-slate">Local check. Enter 000000.</p> : null}
      <label className="flex items-center gap-2 font-normal">
        <input type="checkbox" name="trust" className="h-[18px] w-[18px]" />
        Trust this device for 12 hours
      </label>
      {state?.error ? (
        <p role="alert" className="m-0 font-semibold text-[var(--status-red-fg)]">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={pending}>
        Verify and sign in
      </Button>
    </form>
  );
}
