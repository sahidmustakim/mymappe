import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ReauthRequired } from "./google";
import { getCurrentUser, type SessionUser } from "./session";

/**
 * Checks the session for an API call. Changes must also come from this site (Origin check),
 * which blocks cross-site request forgery on top of the SameSite cookie.
 */
export async function requireUser(req: NextRequest): Promise<SessionUser | NextResponse> {
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.headers.get("origin");
    if (!origin || origin !== req.nextUrl.origin) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  return user;
}

export function apiError(e: unknown) {
  if (e instanceof ReauthRequired) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  console.error("api error", e instanceof Error ? e.message : e);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
