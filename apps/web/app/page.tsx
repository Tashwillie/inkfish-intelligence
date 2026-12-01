import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { landingFor } from "@inkfish/shared";
import { openSession, sessionCookieName } from "../lib/session";

export default async function HomePage() {
  const store = await cookies();
  const session = openSession(store.get(sessionCookieName)?.value);

  if (session) {
    redirect(
      landingFor({
        role: session.role,
        homeIds: session.homeIds,
        authorityId: session.authorityId,
      }).path,
    );
  }

  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-4 px-6 py-16">
      <h1 className="text-ink-deep">Inkfish Intelligence</h1>
      <p>Sign in to continue.</p>
      <a href="/sign-in">Sign in</a>
    </main>
  );
}
