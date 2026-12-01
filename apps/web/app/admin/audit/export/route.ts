import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieName } from "../../../../lib/session";

export async function GET() {
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return NextResponse.json({ message: "Sign in again to continue." }, { status: 401 });
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://localhost:4000"}/audit/export`, {
      headers: { authorization: `Bearer ${sealed}` },
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ message: "The export could not be downloaded." }, { status: 502 });
    return new NextResponse(await response.text(), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="audit.csv"',
      },
    });
  } catch {
    return NextResponse.json({ message: "The export could not be downloaded." }, { status: 502 });
  }
}
