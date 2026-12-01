import { cookies } from "next/headers";
import { AppShell } from "../../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../../lib/page-guard";
import { sessionCookieName } from "../../../lib/session";
import { AccessDenied } from "../../../components/work-surface";
import { UsersScreen, type UsersPerson } from "./users-screen";

export const metadata = { title: "Users and roles · Inkfish Intelligence" };

type DirectoryResponse = {
  tenantName: string | null;
  people: UsersPerson[];
  homes: { id: string; name: string }[];
  authorities: { id: string; name: string }[];
};

export default async function UsersPage() {
  const gate = await guardPage("users");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const store = await cookies();
  const directory = await loadDirectory(store.get(sessionCookieName)?.value);
  const scope = directory.ok && directory.data.tenantName ? directory.data.tenantName : "Your organisation";

  return (
    <AppShell
      crumbs={["Settings", "Users and roles"]}
      context="Users and roles"
      activeLabel="Settings"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope,
      }}
    >
      <UsersScreen
        people={directory.ok ? directory.data.people : []}
        homes={directory.ok ? directory.data.homes : []}
        authorities={directory.ok ? directory.data.authorities : []}
        loadError={directory.ok ? null : directory.error}
      />
    </AppShell>
  );
}

async function loadDirectory(sealed: string | undefined): Promise<{ ok: true; data: DirectoryResponse } | { ok: false; error: string }> {
  if (!sealed) return { ok: false, error: "The user list could not be loaded." };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/users`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, error: "The user list could not be loaded." };
    const body: unknown = await response.json();
    if (!isDirectory(body)) return { ok: false, error: "The user list could not be loaded." };
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: "The user list could not be loaded." };
  }
}

function isDirectory(value: unknown): value is DirectoryResponse {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.people) && Array.isArray(record.homes) && Array.isArray(record.authorities);
}

function initials(name: string): string {
  const parts = name.split(" ").filter((part) => part.length > 0);
  const letters = parts.slice(0, 2).map((part) => part[0] ?? "");
  return letters.join("").toUpperCase() || "—";
}
