import "server-only";
import { cookies } from "next/headers";
import { isConfigured, isProd } from "./config";
import { openJson, sealJson } from "./crypto";

export type SessionUser = { id: string; email: string; name: string; picture: string | null };
type Session = SessionUser & { exp: number };

/** Short-lived cookie that carries the PKCE verifier and state during Google sign-in. */
export const OAUTH_COOKIE = "mappe_oauth";
export const SESSION_COOKIE = isProd ? "__Host-mappe" : "mappe_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function createSession(user: SessionUser) {
  const value = await sealJson({ ...user, exp: Date.now() + MAX_AGE * 1000 } satisfies Session);
  (await cookies()).set(SESSION_COOKIE, value, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed-in user, or null. Reads the encrypted cookie only, no database call. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  if (!isConfigured()) return null;
  const s = await openJson<Session>((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s || typeof s.exp !== "number" || s.exp < Date.now() || !s.id) return null;
  return { id: s.id, email: s.email, name: s.name, picture: s.picture };
}
