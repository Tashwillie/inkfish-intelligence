import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieName } from "../../../../lib/session";

export async function GET() {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return NextResponse.json({ message: "Sign in again to continue." }, { status: 401 });
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/compliance/readiness.pdf`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ message: "The report could not be downloaded." }, { status: 502 });
    const buffer = await response.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": 'attachment; filename="readiness.pdf"',
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ message: "The report could not be downloaded." }, { status: 502 });
  }
}
