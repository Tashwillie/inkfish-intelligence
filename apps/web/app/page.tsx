import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { landingFor } from "@inkfish/shared";
import { PublicFrame } from "../components/public-frame";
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
    <PublicFrame title="Care recorded once. Checked every night.">
      <p>Staff write what happened. The rules engine checks it against the children's homes framework. Inkfish AI drafts summaries with citations, and a named person approves them before anyone else sees them.</p>
      <p>
        <a href="/sign-in">Sign in</a>
      </p>
    </PublicFrame>
  );
}
