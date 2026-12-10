import "server-only";
import { db } from "./db";
import { randomToken } from "./crypto";
import type { FileItem } from "@/lib/folders";
import {
  DEFAULT_SHOW,
  EMPTY_PROFILE,
  expiresFrom,
  isDesign,
  parseDetails,
  shareState,
  type CardDetails,
  type Profile,
  type Share,
  type ShareInput,
  type SharePatch,
  type ShareState,
} from "@/lib/shares";

type ShareRow = {
  id: string;
  user_id: string;
  slug: string;
  kind: Share["kind"];
  target_id: string | null;
  title: string;
  note: string | null;
  color: string;
  design: string;
  details: unknown;
  owner_name: string | null;
  allow_download: boolean;
  pin_hash: string | null;
  pin_fails: number;
  pin_locked_until: string | null;
  expires_at: string | null;
  frozen: boolean;
  freeze_message: string | null;
  revoked_at: string | null;
  views: number;
  created_at: string;
};

const ms = (t: string | null) => (t ? new Date(t).getTime() : null);
export const toShare = (r: ShareRow): Share => ({
  id: r.id,
  slug: r.slug,
  kind: r.kind,
  targetId: r.target_id,
  title: r.title,
  note: r.note,
  color: r.color,
  design: isDesign(r.design) ? r.design : "documents",
  details: (isDesign(r.design) && parseDetails(r.design, r.details)) || {},
  ownerName: r.owner_name,
  allowDownload: r.allow_download,
  hasPin: !!r.pin_hash,
  expiresAt: ms(r.expires_at),
  frozen: r.frozen,
  freezeMessage: r.freeze_message,
  revoked: !!r.revoked_at,
  views: Number(r.views) || 0,
  createdAt: ms(r.created_at)!,
});

/* PINs: PBKDF2-SHA256 with a random salt. Five wrong tries lock the card for 15 minutes. */

const ITER = 210_000;
const enc = new TextEncoder();
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64url");

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256));
}
export async function hashPin(pin: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(await derive(pin, salt))}`;
}
async function pinMatches(pin: string, stored: string) {
  const [, , salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  const got = await derive(pin, new Uint8Array(Buffer.from(salt, "base64url")));
  const want = new Uint8Array(Buffer.from(hash, "base64url"));
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}
export const PIN_TRIES = 5;
const LOCK_MINUTES = 15;

/* The owner's side */

/** True if the folder and every folder above it belong to this user and none is in the Trash. */
async function folderAlive(userId: string, folderId: string) {
  const sql = await db();
  const rows = (await sql`
    with recursive up as (
      select id, parent_id, deleted_at, 0 as depth from folders where id = ${folderId} and user_id = ${userId}
      union all
      select f.id, f.parent_id, f.deleted_at, u.depth + 1 from folders f join up u on f.id = u.parent_id
      where f.user_id = ${userId} and u.depth < 40
    )
    select count(*)::int as n, count(deleted_at)::int as dead from up`) as { n: number; dead: number }[];
  return rows[0]?.n > 0 && rows[0].dead === 0;
}

/** Checks that the file or folder belongs to this user and neither it nor a folder above it is in the Trash. */
async function ownsTarget(userId: string, kind: Share["kind"], id: string | null) {
  if (kind === "profile") return true;
  if (!id) return false;
  if (kind === "folder") return folderAlive(userId, id);
  const sql = await db();
  const [f] = (await sql`select folder_id from files where id = ${id} and user_id = ${userId} and deleted_at is null`) as { folder_id: string }[];
  return !!f && folderAlive(userId, f.folder_id);
}

/** A cover must be an image the visitor can already reach through this share. */
async function coverAllowed(userId: string, kind: Share["kind"], targetId: string | null, details: CardDetails) {
  const id = details.cover?.fileId;
  if (!id) return true;
  if (kind === "profile" || !targetId) return false;
  const sql = await db();
  const [f] = (await sql`select folder_id, mime from files where id = ${id} and user_id = ${userId} and deleted_at is null`) as { folder_id: string; mime: string | null }[];
  if (!f || !f.mime?.startsWith("image/")) return false;
  if (kind === "file") return id === targetId;
  return folderInShare({ kind, target_id: targetId, user_id: userId } as ShareRow, f.folder_id);
}

export async function listShares(userId: string): Promise<Share[]> {
  const sql = await db();
  const rows = (await sql`select * from shares where user_id = ${userId} order by created_at desc`) as ShareRow[];
  return rows.map(toShare);
}

export async function createShare(userId: string, input: ShareInput): Promise<Share | null> {
  if (!(await ownsTarget(userId, input.kind, input.targetId))) return null;
  if (!(await coverAllowed(userId, input.kind, input.targetId, input.details))) return null;
  const sql = await db();
  const expires = expiresFrom(input.expiresIn);
  const [r] = (await sql`
    insert into shares (user_id, slug, kind, target_id, title, note, color, design, details, owner_name, allow_download, pin_hash, expires_at)
    values (${userId}, ${randomToken(12)}, ${input.kind}, ${input.targetId}, ${input.title}, ${input.note}, ${input.color},
            ${input.design}, ${JSON.stringify(input.details)}::jsonb,
            ${input.ownerName}, ${input.allowDownload}, ${input.pin ? await hashPin(input.pin) : null},
            ${expires ? new Date(expires).toISOString() : null})
    returning *`) as ShareRow[];
  return toShare(r);
}

export async function updateShare(userId: string, id: string, p: SharePatch): Promise<Share | null> {
  const sql = await db();
  const [cur] = (await sql`select * from shares where id = ${id} and user_id = ${userId} and revoked_at is null`) as ShareRow[];
  if (!cur) return null;
  if (p.details && !(await coverAllowed(userId, cur.kind, cur.target_id, p.details))) return null;
  const pin = "pin" in p ? (p.pin ? await hashPin(p.pin) : null) : cur.pin_hash;
  const expires = p.expiresIn ? expiresFrom(p.expiresIn) : ms(cur.expires_at);
  const [r] = (await sql`
    update shares set
      title = ${p.title ?? cur.title},
      note = ${"note" in p ? (p.note ?? null) : cur.note},
      color = ${p.color ?? cur.color},
      design = ${p.design ?? cur.design},
      details = ${p.details ? JSON.stringify(p.details) : JSON.stringify(cur.details ?? {})}::jsonb,
      owner_name = ${"ownerName" in p ? (p.ownerName ?? null) : cur.owner_name},
      allow_download = ${p.allowDownload ?? cur.allow_download},
      pin_hash = ${pin},
      pin_fails = ${"pin" in p ? 0 : cur.pin_fails},
      pin_locked_until = ${"pin" in p ? null : cur.pin_locked_until},
      expires_at = ${expires ? new Date(expires).toISOString() : null},
      frozen = ${p.frozen ?? cur.frozen},
      freeze_message = ${"freezeMessage" in p ? (p.freezeMessage ?? null) : cur.freeze_message}
    where id = ${id} and user_id = ${userId}
    returning *`) as ShareRow[];
  return r ? toShare(r) : null;
}

/** Revoke turns the link off for good. With forever, the card is removed from the list too. */
export async function revokeShare(userId: string, id: string, forever: boolean): Promise<boolean> {
  const sql = await db();
  const rows = forever
    ? await sql`delete from shares where id = ${id} and user_id = ${userId} returning id`
    : await sql`update shares set revoked_at = coalesce(revoked_at, now()) where id = ${id} and user_id = ${userId} returning id`;
  return rows.length > 0;
}

export async function getProfile(userId: string): Promise<Profile> {
  const sql = await db();
  const [r] = (await sql`select name, headline, links, color, email, show from profiles where user_id = ${userId}`) as (Profile & { show: Partial<Profile["show"]> })[];
  if (!r) return EMPTY_PROFILE;
  return { name: r.name, headline: r.headline, links: Array.isArray(r.links) ? r.links : [], color: r.color, email: r.email ?? "", show: { ...DEFAULT_SHOW, ...r.show } };
}

export async function saveProfile(userId: string, p: Profile): Promise<Profile> {
  const sql = await db();
  await sql`
    insert into profiles (user_id, name, headline, links, color, email, show, updated_at)
    values (${userId}, ${p.name}, ${p.headline}, ${JSON.stringify(p.links)}::jsonb, ${p.color}, ${p.email}, ${JSON.stringify(p.show)}::jsonb, now())
    on conflict (user_id) do update set name = excluded.name, headline = excluded.headline,
      links = excluded.links, color = excluded.color, email = excluded.email, show = excluded.show, updated_at = now()`;
  return p;
}

/* The visitor's side. Nothing here trusts the browser: every request is checked again. */

export type PublicShare = { row: ShareRow; share: Share; state: ShareState | "missing" };

export async function findPublic(slug: string): Promise<PublicShare | null> {
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(slug)) return null;
  const sql = await db();
  const [row] = (await sql`select * from shares where slug = ${slug}`) as ShareRow[];
  if (!row) return null;
  const share = toShare(row);
  let state: PublicShare["state"] = shareState(share);
  // A shared file or folder that was deleted (or moved to the Trash) is gone for visitors too.
  if (state === "active" && !(await ownsTarget(row.user_id, row.kind, row.target_id))) state = "missing";
  return { row, share, state };
}

export async function countView(id: string) {
  const sql = await db();
  await sql`update shares set views = views + 1 where id = ${id}`;
}

export type PinResult = "ok" | "wrong" | "locked";
export async function tryPin(row: ShareRow, pin: string): Promise<PinResult> {
  if (!row.pin_hash) return "ok";
  const sql = await db();
  if (row.pin_locked_until && new Date(row.pin_locked_until).getTime() > Date.now()) return "locked";
  if (await pinMatches(pin, row.pin_hash)) {
    await sql`update shares set pin_fails = 0, pin_locked_until = null where id = ${row.id}`;
    return "ok";
  }
  const [r] = (await sql`
    update shares set
      pin_locked_until = case when pin_fails + 1 >= ${PIN_TRIES} then now() + make_interval(mins => ${LOCK_MINUTES}) else null end,
      pin_fails = case when pin_fails + 1 >= ${PIN_TRIES} then 0 else pin_fails + 1 end
    where id = ${row.id} returning pin_locked_until`) as { pin_locked_until: string | null }[];
  return r?.pin_locked_until ? "locked" : "wrong";
}

/** True if the folder is the shared folder or sits somewhere inside it, and nothing on the way is deleted. */
export async function folderInShare(row: ShareRow, folderId: string): Promise<boolean> {
  if (row.kind !== "folder" || !row.target_id) return false;
  const sql = await db();
  const rows = await sql`
    with recursive up as (
      select id, parent_id, deleted_at, 0 as depth from folders where id = ${folderId} and user_id = ${row.user_id}
      union all
      select f.id, f.parent_id, f.deleted_at, u.depth + 1 from folders f join up u on f.id = u.parent_id
      where u.id <> ${row.target_id} and u.depth < 20
    )
    select 1 from up where id = ${row.target_id} and not exists (select 1 from up where deleted_at is not null)`;
  return rows.length > 0;
}

type PubFileRow = { id: string; drive_id: string; name: string; mime: string | null; size: string | number; created_at: string; folder_id: string };
const toPubFile = (r: PubFileRow): FileItem => ({ id: r.id, name: r.name, mime: r.mime ?? "application/octet-stream", size: Number(r.size) || 0, createdAt: ms(r.created_at)! });

/** A file a visitor may see through this share, with its Drive id for streaming. */
export async function fileInShare(row: ShareRow, fileId: string): Promise<(FileItem & { driveId: string }) | null> {
  const sql = await db();
  const [f] = (await sql`select * from files where id = ${fileId} and user_id = ${row.user_id} and deleted_at is null`) as PubFileRow[];
  if (!f) return null;
  const ok = row.kind === "file" ? row.target_id === f.id : await folderInShare(row, f.folder_id);
  return ok ? { ...toPubFile(f), driveId: f.drive_id } : null;
}

export type PubFolder = { id: string; name: string; color: string; parentId: string | null };
export async function publicFolder(row: ShareRow, folderId: string) {
  if (!(await folderInShare(row, folderId))) return null;
  const sql = await db();
  const [folder] = (await sql`select id, name, color, parent_id as "parentId" from folders where id = ${folderId}`) as PubFolder[];
  const folders = (await sql`
    select id, name, color, parent_id as "parentId" from folders
    where parent_id = ${folderId} and user_id = ${row.user_id} and deleted_at is null order by lower(name)`) as PubFolder[];
  const files = (await sql`
    select * from files where folder_id = ${folderId} and user_id = ${row.user_id} and deleted_at is null
    order by created_at desc`) as PubFileRow[];
  return { folder, folders, files: files.map(toPubFile), isRoot: folderId === row.target_id };
}

export async function publicFile(row: ShareRow) {
  return row.kind === "file" && row.target_id ? fileInShare(row, row.target_id) : null;
}

export async function ownerProfile(row: ShareRow) {
  return getProfile(row.user_id);
}

/* A visitor who typed the right PIN gets a sealed cookie for this one link, valid 12 hours. */

const UNLOCK_HOURS = 12;
export const unlockCookie = (row: { id: string }) => `mappe_pin_${row.id.replace(/-/g, "").slice(0, 12)}`;

export async function unlockValue(row: { id: string; pin_hash: string | null }) {
  const { sealJson } = await import("./crypto");
  // Tied to the PIN itself, so changing or removing the PIN logs every visitor out.
  return sealJson({ sid: row.id, pin: row.pin_hash?.slice(-16), exp: Date.now() + UNLOCK_HOURS * 3_600_000 });
}
export const UNLOCK_MAX_AGE = UNLOCK_HOURS * 3600;

export async function isUnlocked(row: ShareRow, cookie: string | undefined) {
  if (!row.pin_hash) return true;
  const { openJson } = await import("./crypto");
  const v = await openJson<{ sid: string; pin: string; exp: number }>(cookie);
  return !!v && v.sid === row.id && v.pin === row.pin_hash.slice(-16) && v.exp > Date.now();
}
