import { cookies } from "next/headers";
import { sessionCookieName } from "../../lib/session";

export async function POST(request: Request) {
  const store = await cookies();
  store.delete(sessionCookieName);
  return Response.redirect(new URL("/sign-in", request.url), 303);
}
