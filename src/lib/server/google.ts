import "server-only";
import { env } from "./config";
import { decrypt, encrypt } from "./crypto";
import { db } from "./db";

export const SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/drive.file",
];
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER = "application/vnd.google-apps.folder";
const DRIVE = "https://www.googleapis.com/drive/v3";

export class ReauthRequired extends Error {}

export function callbackUrl(origin: string) {
  return `${origin}/api/auth/callback/google`;
}

export function authUrl(origin: string, state: string, challenge: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: env("AUTH_GOOGLE_ID"),
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent select_account",
    include_granted_scopes: "true",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return u.toString();
}

type TokenResponse = { access_token: string; expires_in: number; refresh_token?: string; scope?: string; id_token?: string };

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("AUTH_GOOGLE_ID"), client_secret: env("AUTH_GOOGLE_SECRET"), ...body }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as TokenResponse & { error?: string };
  if (!res.ok) {
    if (json.error === "invalid_grant") throw new ReauthRequired("Google access was revoked or expired");
    throw new Error(`Google token request failed (${res.status} ${json.error ?? ""})`);
  }
  return json;
}

export function exchangeCode(origin: string, code: string, verifier: string) {
  return tokenRequest({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: callbackUrl(origin) });
}

export async function revoke(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => {});
}

export async function userInfo(accessToken: string) {
  const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Could not read the Google profile");
  return (await res.json()) as { email?: string; email_verified?: boolean; name?: string; picture?: string };
}

/* Access tokens last about an hour. Keep them in memory per server instance, never in the database. */
const tokenCache = new Map<string, { token: string; until: number }>();

export function rememberAccessToken(userId: string, token: string, expiresIn: number) {
  tokenCache.set(userId, { token, until: Date.now() + (expiresIn - 120) * 1000 });
}

export async function storeRefreshToken(userId: string, refreshToken: string) {
  const sql = await db();
  await sql`update users set refresh_token = ${await encrypt(refreshToken)} where id = ${userId}`;
}

async function accessToken(userId: string): Promise<string> {
  const hit = tokenCache.get(userId);
  if (hit && hit.until > Date.now()) return hit.token;
  const sql = await db();
  const [row] = await sql`select refresh_token from users where id = ${userId}`;
  const refresh = row?.refresh_token ? await decrypt(row.refresh_token as string) : null;
  if (!refresh) throw new ReauthRequired("No Google access stored");
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: refresh });
  rememberAccessToken(userId, t.access_token, t.expires_in);
  return t.access_token;
}

/** Calls the Drive API as the user. Retries once with a fresh token if Google says the token expired. */
async function drive<T>(userId: string, path: string, init: RequestInit = {}, base = DRIVE): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await accessToken(userId);
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=UTF-8", ...init.headers },
      cache: "no-store",
    });
    if (res.status === 401 && attempt === 0) {
      tokenCache.delete(userId);
      continue;
    }
    if (!res.ok) throw new Error(`Drive request failed (${res.status})`);
    return (res.status === 204 ? undefined : await res.json()) as T;
  }
  throw new ReauthRequired("Google access was rejected");
}

export type DriveFile = { id: string; name: string; mimeType: string; size?: string; parents?: string[]; trashed?: boolean };

export function createFolder(userId: string, name: string, parent: string | null, color?: string) {
  return drive<DriveFile>(userId, "/files?fields=id", {
    method: "POST",
    body: JSON.stringify({ name, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}), ...(color ? { folderColorRgb: color } : {}) }),
  });
}

export function updateFile(
  userId: string,
  id: string,
  patch: { name?: string; folderColorRgb?: string; trashed?: boolean },
  move?: { from: string; to: string },
) {
  const q = new URLSearchParams({ fields: "id" });
  if (move) {
    q.set("addParents", move.to);
    q.set("removeParents", move.from);
  }
  return drive<DriveFile>(userId, `/files/${encodeURIComponent(id)}?${q}`, { method: "PATCH", body: JSON.stringify(patch) });
}

/**
 * Fetches a file's bytes from Drive as the user and hands back Google's response untouched,
 * so the caller can stream it on. Range requests pass through for large PDFs.
 */
export async function fileMedia(userId: string, id: string, range?: string | null): Promise<Response> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await accessToken(userId);
    const res = await fetch(`${DRIVE}/files/${encodeURIComponent(id)}?alt=media`, {
      headers: { authorization: `Bearer ${token}`, ...(range ? { range } : {}) },
      cache: "no-store",
    });
    if (res.status === 401 && attempt === 0) {
      tokenCache.delete(userId);
      continue;
    }
    return res;
  }
  throw new ReauthRequired("Google access was rejected");
}

/** A small preview image made by Drive, or null while Drive has none yet. */
export async function thumbnail(userId: string, id: string, size = 480): Promise<Response | null> {
  const f = await drive<{ thumbnailLink?: string }>(userId, `/files/${encodeURIComponent(id)}?fields=thumbnailLink`);
  if (!f.thumbnailLink) return null;
  const url = f.thumbnailLink.replace(/=s\d+$/, `=s${size}`);
  const res = await fetch(url, { headers: { authorization: `Bearer ${await accessToken(userId)}` }, cache: "no-store" });
  return res.ok ? res : null;
}

export async function webLink(userId: string, id: string) {
  return (await drive<{ webViewLink?: string }>(userId, `/files/${encodeURIComponent(id)}?fields=webViewLink`)).webViewLink ?? null;
}

/** Deletes for good, skipping Drive's trash, so the storage is freed at once. A file that is already gone counts as deleted. */
export async function deleteForever(userId: string, id: string) {
  try {
    await drive<void>(userId, `/files/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof Error && /\((404|410)\)/.test(e.message))) throw e;
  }
}

export function getFile(userId: string, id: string) {
  return drive<DriveFile>(userId, `/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size,parents,trashed`);
}

export async function quota(userId: string) {
  const r = await drive<{ storageQuota: { limit?: string; usage: string } }>(userId, "/about?fields=storageQuota");
  return { used: Number(r.storageQuota.usage) || 0, limit: Number(r.storageQuota.limit) || 0 };
}

/**
 * Starts a resumable upload and returns the one-time upload address.
 * The browser sends the file straight to Google, so large files never pass through this server.
 * The Origin header makes Google allow that browser request (CORS).
 */
export async function startUpload(
  userId: string,
  file: { name: string; mime: string; size: number; parent: string },
  origin: string,
): Promise<string> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await accessToken(userId);
    const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,parents", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json; charset=UTF-8",
        "x-upload-content-type": file.mime,
        "x-upload-content-length": String(file.size),
        origin,
      },
      body: JSON.stringify({ name: file.name, parents: [file.parent] }),
      cache: "no-store",
    });
    if (res.status === 401 && attempt === 0) {
      tokenCache.delete(userId);
      continue;
    }
    const location = res.headers.get("location");
    if (!res.ok || !location) throw new Error(`Could not start the upload (${res.status})`);
    return location;
  }
  throw new ReauthRequired("Google access was rejected");
}

/** The "Mappe" folder at the top of the user's Drive. Recreated if it was deleted. */
export async function ensureRoot(userId: string): Promise<string> {
  const sql = await db();
  const [row] = await sql`select drive_root from users where id = ${userId}`;
  const existing = row?.drive_root as string | null;
  if (existing) {
    const f = await getFile(userId, existing).catch(() => null);
    if (f && !f.trashed) return existing;
  }
  const created = await createFolder(userId, "Mappe", null);
  await sql`update users set drive_root = ${created.id} where id = ${userId}`;
  return created.id;
}
