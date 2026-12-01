"use client";

import { useActionState } from "react";
import { Button } from "../../components/button";
import { Field } from "../../components/field";
import { requestReset, type ResetState } from "./actions";

export function ResetForm() {
  const [state, action, pending] = useActionState(requestReset, null as ResetState);

  return (
    <form action={action} className="flex flex-col gap-3.5">
      <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
        A · Forgot password
      </p>
      <h2 className="m-0 text-[20px] leading-tight font-bold">Reset your password</h2>
      <Field
        label="Work email"
        name="email"
        type="email"
        autoComplete="username"
        {...(state?.error ? { error: state.error } : {})}
      />
      <Button type="submit" variant="primary" disabled={pending}>
        Send reset link
      </Button>
      <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
        {state?.notice ??
          "If the address is registered you will get an email. The link works once and expires in 20 minutes."}
      </p>
    </form>
  );
}
