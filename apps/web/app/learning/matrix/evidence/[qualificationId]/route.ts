import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieName } from "../../../../../lib/session";

// T-054. FR-LMS-6. Proxy qualification evidence so the download uses the session cookie.

export async function GET(
  _request: Request,
  context: { params: Promise<{ qualificationId: string }> },
) {
  const { qualificationId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(qualificationId)) {
    return NextResponse.json({ message: "That evidence could not be found." }, { status: 404 });
  }
  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) {
    return NextResponse.json({ message: "Sign in again to continue." }, { status: 401 });
  }
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/training/qualifications/${qualificationId}/evidence`,
      { headers: { authorization: `Bearer ${sealed}` }, cache: "no-store" },
    );
    if (!response.ok) {
      return NextResponse.json(
        { message: "That evidence could not be downloaded." },
        { status: response.status === 404 ? 404 : 502 },
      );
    }
    const buffer = await response.arrayBuffer();
    const disposition =
      response.headers.get("content-disposition") ??
      'attachment; filename="qualification-evidence.pdf"';
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "content-type": response.headers.get("content-type") ?? "application/octet-stream",
        "content-disposition": disposition,
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { message: "That evidence could not be downloaded." },
      { status: 502 },
    );
  }
}
