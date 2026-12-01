// T-052. FR-LMS-2. Same-origin SCORM content proxy so the sandboxed iframe can find parent.API.

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookieName } from "../../../../../../lib/session";

export const runtime = "nodejs";

type AttemptLaunch = {
  packageId: string;
  launch: { url: string };
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ attemptId: string; path: string[] }> },
) {
  const { attemptId, path: parts } = await context.params;
  const relativePath = safeRelativePath(parts);
  if (!relativePath) return new NextResponse("Not found", { status: 404 });

  const store = await cookies();
  const sealed = store.get(sessionCookieName)?.value;
  if (!sealed) return new NextResponse("Sign in again", { status: 401 });

  const attempt = await loadAttempt(sealed, attemptId);
  if (!attempt) return new NextResponse("Not found", { status: 404 });

  const launchUrl = new URL(attempt.launch.url);
  const apiBase = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");
  const target = new URL(
    `${apiBase}/courses/packages/${attempt.packageId}/files/${relativePath}`,
  );
  target.search = launchUrl.search;

  const upstream = await fetch(target, { cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    return new NextResponse("Not found", { status: 404 });
  }

  const headers = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set("cache-control", "private, max-age=60");
  headers.set("x-frame-options", "SAMEORIGIN");

  return new NextResponse(upstream.body, { status: 200, headers });
}

async function loadAttempt(sealed: string, attemptId: string): Promise<AttemptLaunch | null> {
  try {
    const response = await fetch(
      `${process.env.API_URL ?? "http://localhost:4000"}/learning/attempts/${attemptId}`,
      {
        headers: { authorization: `Bearer ${sealed}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as AttemptLaunch;
    if (!payload.packageId || !payload.launch?.url) return null;
    return payload;
  } catch {
    return null;
  }
}

function safeRelativePath(parts: string[]): string | null {
  if (!parts.length) return null;
  const joined = parts.map((part) => decodeURIComponent(part)).join("/");
  const normalised = joined.replace(/\\/g, "/");
  if (!normalised || normalised.startsWith("/") || normalised.includes("\0")) return null;
  const segments = normalised.split("/");
  if (segments.some((segment) => segment === ".." || segment === "")) return null;
  return segments.join("/");
}
