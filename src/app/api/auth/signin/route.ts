import { NextResponse, type NextRequest } from "next/server";
import { isConfigured, isProd } from "@/lib/server/config";
import { randomToken, sealJson, sha256 } from "@/lib/server/crypto";
import { authUrl } from "@/lib/server/google";
import { OAUTH_COOKIE } from "@/lib/server/session";

/** Starts Google sign-in. PKCE plus a random state, both kept in a short-lived encrypted cookie. */
export async function GET(req: NextRequest) {
  if (!isConfigured()) return NextResponse.redirect(new URL("/app", req.url));
  const state = randomToken(24);
  const verifier = randomToken(48);
  const res = NextResponse.redirect(authUrl(req.nextUrl.origin, state, await sha256(verifier)));
  res.cookies.set(OAUTH_COOKIE, await sealJson({ state, verifier, exp: Date.now() + 10 * 60_000 }), {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 600,
  });
  return res;
}
