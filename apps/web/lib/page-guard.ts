import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { canOpenPage, landingFor, pageCopy, roleLabels, type AccessActor, type AppPage } from "@inkfish/shared";
import { openSession, sessionCookieName, type SessionPayload } from "./session";

export async function guardPage(page: AppPage, homeId?: string) {
  const session = await currentSession();
  if (!session) redirect("/sign-in");
  const actor = actorFrom(session);
  const copy = pageCopy(actor, page, homeId);
  if (!copy || !canOpenPage(actor, page, homeId)) {
    return { allowed: false as const, landingPath: landingFor(actor).path };
  }
  return {
    allowed: true as const,
    session,
    copy,
    roleLabel: roleLabels[session.role],
  };
}

async function currentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return openSession(store.get(sessionCookieName)?.value);
}

function actorFrom(session: SessionPayload): AccessActor {
  return {
    role: session.role,
    homeIds: session.homeIds,
    authorityId: session.authorityId,
  };
}
