"use client";

import { useActionState } from "react";
import { Button } from "../../../components/button";
import { Field } from "../../../components/field";
import { inviteUser } from "./actions";

export function InviteForm({
  homes,
  authorities,
  roles,
}: {
  homes: readonly { id: string; name: string }[];
  authorities: readonly { id: string; name: string }[];
  roles: readonly { value: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(inviteUser, null);

  return (
    <form action={action} className="grid gap-3">
      {state && "notice" in state ? (
        <p role="status" className="m-0 text-[length:var(--text-small)] font-semibold text-status-green-fg">
          {state.notice}
        </p>
      ) : null}
      {state && "error" in state ? (
        <p role="alert" className="m-0 text-[length:var(--text-small)] font-semibold text-[var(--status-red-fg)]">
          {state.error}
        </p>
      ) : null}
      <Field label="Name" name="name" autoComplete="name" required />
      <Field label="Work email" name="email" type="email" autoComplete="email" required />
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold" htmlFor="invite-role">
        Role
        <select id="invite-role" name="role" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" required>
          {roles.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold" htmlFor="invite-home">
        Home
        <select id="invite-home" name="homeId" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal">
          <option value="">No home</option>
          {homes.map((home) => (
            <option key={home.id} value={home.id}>
              {home.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-[length:var(--text-small)] font-bold" htmlFor="invite-authority">
        Authority
        <select id="invite-authority" name="authorityId" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal">
          <option value="">No authority</option>
          {authorities.map((authority) => (
            <option key={authority.id} value={authority.id}>
              {authority.name}
            </option>
          ))}
        </select>
      </label>
      <p className="m-0 text-[length:var(--text-small)] font-normal text-ink-slate">
        A home role needs a home. A commissioner needs an authority. An organisation role needs neither. They set their password with the identity provider.
      </p>
      <Button type="submit" variant="primary" disabled={pending}>
        Invite user
      </Button>
    </form>
  );
}
