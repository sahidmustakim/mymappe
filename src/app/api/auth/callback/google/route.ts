import { NextResponse, type NextRequest } from "next/server";
import { allowedEmails, isConfigured } from "@/lib/server/config";
import { openJson } from "@/lib/server/crypto";
import { db } from "@/lib/server/db";
import { DRIVE_SCOPE, ensureRoot, exchangeCode, rememberAccessToken, revoke, storeRefreshToken, userInfo } from "@/lib/server/google";
import { OAUTH_COOKIE, createSession } from "@/lib/server/session";

function fail(req: NextRequest, error: string) {
  const res = NextResponse.redirect(new URL(`/signin?error=${error}`, req.url));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth" });
  return res;
}

export async function GET(req: NextRequest) {
  if (!isConfigured()) return NextResponse.redirect(new URL("/app", req.url));
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return fail(req, "cancelled");

  const saved = await openJson<{ state: string; verifier: string; exp: number }>(req.cookies.get(OAUTH_COOKIE)?.value);
  const code = q.get("code");
  if (!saved || saved.exp < Date.now() || !code || q.get("state") !== saved.state) return fail(req, "expired");

  let tokens;
  try {
    tokens = await exchangeCode(req.nextUrl.origin, code, saved.verifier);
  } catch {
    return fail(req, "google");
  }

  const profile = await userInfo(tokens.access_token).catch(() => null);
  const email = profile?.email?.toLowerCase();
  if (!profile || !email || !profile.email_verified || !allowedEmails().has(email)) {
    // Not on the list: give the access straight back to Google, store nothing.
    await revoke(tokens.refresh_token ?? tokens.access_token);
    return fail(req, "not_allowed");
  }
  if (!tokens.scope?.split(" ").includes(DRIVE_SCOPE)) return fail(req, "drive");

  try {
    const sql = await db();
    const [user] = await sql`
      insert into users (email, name, picture) values (${email}, ${profile.name ?? email}, ${profile.picture ?? null})
      on conflict (email) do update set name = excluded.name, picture = excluded.picture
      returning id, refresh_token`;
    const id = user.id as string;
    if (tokens.refresh_token) await storeRefreshToken(id, tokens.refresh_token);
    else if (!user.refresh_token) return fail(req, "drive");
    rememberAccessToken(id, tokens.access_token, tokens.expires_in);
    await ensureRoot(id);
    await createSession({ id, email, name: profile.name ?? email, picture: profile.picture ?? null });
  } catch (e) {
    console.error("sign-in failed", e instanceof Error ? e.message : e);
    return fail(req, "server");
  }

  const res = NextResponse.redirect(new URL("/app", req.url));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth" });
  return res;
}
