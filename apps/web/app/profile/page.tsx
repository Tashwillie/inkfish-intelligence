import { cookies } from "next/headers";
import { AppShell } from "../../components/app-shell";
import { roleLabels } from "@inkfish/shared";
import { guardPage } from "../../lib/page-guard";
import { sessionCookieName } from "../../lib/session";
import { AccessDenied } from "../../components/work-surface";
import { ProfileScreen } from "./profile-screen";

export const metadata = { title: "Profile and security · Inkfish Intelligence" };

type AccountResponse = {
  tenantName: string | null;
  name: string | null;
  email: string | null;
  mfaEnrolled: boolean | null;
  homes: { id: string; name: string }[];
};

export default async function ProfilePage() {
  const gate = await guardPage("profile");
  if (!gate.allowed) return <AccessDenied href={gate.landingPath} />;

  const store = await cookies();
  const loaded = await loadAccount(store.get(sessionCookieName)?.value);
  const scope = loaded.ok && loaded.data.tenantName ? loaded.data.tenantName : "Your organisation";

  return (
    <AppShell
      crumbs={["My work", "Profile and security"]}
      context="Profile and security"
      activeLabel="Profile"
      account={{
        name: gate.session.name,
        role: roleLabels[gate.session.role],
        initials: initials(gate.session.name),
        scope,
      }}
    >
      <ProfileScreen
        name={loaded.ok && loaded.data.name ? loaded.data.name : gate.session.name}
        email={loaded.ok && loaded.data.email ? loaded.data.email : gate.session.email}
        role={roleLabels[gate.session.role]}
        homes={loaded.ok ? loaded.data.homes.map((home) => home.name) : []}
        homesError={loaded.ok ? null : "Your homes could not be loaded."}
        mfaEnrolled={loaded.ok ? loaded.data.mfaEnrolled : null}
      />
    </AppShell>
  );
}

async function loadAccount(sealed: string | undefined): Promise<{ ok: true; data: AccountResponse } | { ok: false }> {
  if (!sealed) return { ok: false };
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/me`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return { ok: false };
    const body: unknown = await response.json();
    if (!isAccount(body)) return { ok: false };
    return { ok: true, data: body };
  } catch {
    return { ok: false };
  }
}

function isAccount(value: unknown): value is AccountResponse {
  if (typeof value !== "object" || value === null) return false;
  return Array.isArray((value as { homes?: unknown }).homes);
}

function initials(name: string): string {
  const parts = name.split(" ").filter((part) => part.length > 0);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "—";
}
