import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieName } from "../../../../lib/session";

export async function POST(request: Request) {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return NextResponse.json({ message: "Sign in again to continue." }, { status: 401 });
  let question = "";
  try {
    const body = (await request.json()) as { question?: unknown; childId?: unknown };
    question = typeof body.question === "string" ? body.question : "";
    const payload: { question: string; childId?: string } = { question };
    if (typeof body.childId === "string") payload.childId = body.childId;
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/ai/drafts/ask`, {
      method: "POST",
      headers: { authorization: `Bearer ${sealed}`, "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ message: "Inkfish AI could not answer." }, { status: 502 });
    return NextResponse.json(await response.json());
  } catch {
    return NextResponse.json({ message: "Inkfish AI could not answer." }, { status: 502 });
  }
}
