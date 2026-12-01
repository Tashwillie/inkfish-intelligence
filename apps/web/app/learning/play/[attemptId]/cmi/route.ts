// T-052. FR-LMS-2. Forward SCORM CMI commits from the player to the Learning API.

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieName } from "../../../../../lib/session";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await context.params;
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) {
    return NextResponse.json({ message: "Sign in again to continue." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Send CMI data." }, { status: 400 });
  }

  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/learning/attempts/${attemptId}/cmi`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${sealed}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
    const payload = await response.json().catch(() => ({}));
    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json({ message: "The service could not be reached." }, { status: 502 });
  }
}
