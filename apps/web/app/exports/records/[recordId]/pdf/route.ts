import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieName } from "../../../../../lib/session";

// T-033. FR-REC-10. Proxy the API PDF so the browser download uses the session cookie.

export async function GET(
  _request: Request,
  context: { params: Promise<{ recordId: string }> },
) {
  const { recordId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(recordId)) {
    return NextResponse.json({ message: "That record could not be found." }, { status: 404 });
  }

  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) {
    return NextResponse.json({ message: "Sign in again to continue." }, { status: 401 });
  }

  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/records/${recordId}/pdf`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) {
      return NextResponse.json(
        { message: "That PDF could not be downloaded." },
        { status: response.status === 404 ? 404 : 502 },
      );
    }
    const buffer = await response.arrayBuffer();
    const disposition = response.headers.get("content-disposition") ?? 'attachment; filename="record.pdf"';
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ message: "The service could not be reached." }, { status: 502 });
  }
}
