import "server-only";
import { db } from "./db";
import { decrypt, encrypt } from "./crypto";
import { MAX_ITEMS, maskSecret, type ProfileItem, type ProfileItemInput, type SectionKey } from "@/lib/profile";

/** What is sealed in profile_items.data. Nothing in it is readable in the database. */
type Sealed = { fields: Record<string, string>; secret: string; expires: string | null; remind: boolean; fileId: string | null };
type Row = { id: string; section: SectionKey; data: string; updated_at: string };
type FileRow = { id: string; name: string; mime: string | null };

async function openRow(r: Row): Promise<Sealed | null> {
  const text = await decrypt(r.data);
  if (!text) return null;
  try {
    return JSON.parse(text) as Sealed;
  } catch {
    return null;
  }
}

async function liveFiles(userId: string, ids: string[]) {
  if (!ids.length) return new Map<string, FileRow>();
  const sql = await db();
  const rows = (await sql`
    select f.id, f.name, f.mime from files f join folders d on d.id = f.folder_id
    where f.user_id = ${userId} and f.id = any(${ids}::uuid[]) and f.deleted_at is null and d.deleted_at is null`) as FileRow[];
  return new Map(rows.map((r) => [r.id, r]));
}

function toItem(r: Row, s: Sealed, files: Map<string, FileRow>): ProfileItem {
  const f = s.fileId ? files.get(s.fileId) : undefined;
  return {
    id: r.id,
    section: r.section,
    fields: s.fields,
    secret: maskSecret(s.secret),
    hasSecret: !!s.secret,
    expires: s.expires,
    remind: s.remind,
    // A scan that was deleted simply drops off.
    file: f ? { id: f.id, name: f.name, mime: f.mime ?? "application/octet-stream" } : null,
    updatedAt: new Date(r.updated_at).getTime(),
  };
}

export async function listItems(userId: string): Promise<ProfileItem[]> {
  const sql = await db();
  const rows = (await sql`select id, section, data, updated_at from profile_items where user_id = ${userId} order by created_at`) as Row[];
  const opened = await Promise.all(rows.map(async (r) => [r, await openRow(r)] as const));
  const ok = opened.filter((x): x is readonly [Row, Sealed] => !!x[1]);
  const files = await liveFiles(userId, ok.map(([, s]) => s.fileId).filter((x): x is string => !!x));
  return ok.map(([r, s]) => toItem(r, s, files));
}

/** Creates an item, or updates it when id is given. A missing secret keeps the stored one. */
export async function saveItem(userId: string, input: ProfileItemInput, id?: string): Promise<ProfileItem | null> {
  const sql = await db();
  let old: Sealed | null = null;
  if (id) {
    const [r] = (await sql`select id, section, data, updated_at from profile_items where id = ${id} and user_id = ${userId}`) as Row[];
    if (!r || r.section !== input.section) return null;
    old = await openRow(r);
  } else {
    const [{ n }] = (await sql`select count(*)::int as n from profile_items where user_id = ${userId}`) as { n: number }[];
    if (n >= MAX_ITEMS) throw new Error("too many");
  }
  if (input.fileId && !(await liveFiles(userId, [input.fileId])).size) input = { ...input, fileId: null };
  const sealed: Sealed = {
    fields: input.fields,
    secret: input.secret ?? old?.secret ?? "",
    expires: input.expires,
    remind: input.remind,
    fileId: input.fileId,
  };
  // Only one main phone number.
  if (input.section === "phones" && input.fields.main === "yes") await clearMainPhone(userId, id);
  const data = await encrypt(JSON.stringify(sealed));
  const [r] = (
    id
      ? await sql`update profile_items set data = ${data}, updated_at = now() where id = ${id} and user_id = ${userId} returning id, section, data, updated_at`
      : await sql`insert into profile_items (user_id, section, data) values (${userId}, ${input.section}, ${data}) returning id, section, data, updated_at`
  ) as Row[];
  return r ? toItem(r, sealed, await liveFiles(userId, sealed.fileId ? [sealed.fileId] : [])) : null;
}

async function clearMainPhone(userId: string, keep?: string) {
  const sql = await db();
  const rows = (await sql`select id, section, data, updated_at from profile_items where user_id = ${userId} and section = 'phones'`) as Row[];
  for (const r of rows) {
    if (r.id === keep) continue;
    const s = await openRow(r);
    if (!s || s.fields.main !== "yes") continue;
    const { main: _drop, ...fields } = s.fields;
    void _drop;
    await sql`update profile_items set data = ${await encrypt(JSON.stringify({ ...s, fields }))} where id = ${r.id}`;
  }
}

export async function deleteItem(userId: string, id: string) {
  const sql = await db();
  return (await sql`delete from profile_items where id = ${id} and user_id = ${userId} returning id`).length > 0;
}

/** The full secret, only for its owner and only on request. */
export async function revealItem(userId: string, id: string): Promise<string | null> {
  const sql = await db();
  const [r] = (await sql`select id, section, data, updated_at from profile_items where id = ${id} and user_id = ${userId}`) as Row[];
  return r ? ((await openRow(r))?.secret ?? null) : null;
}

/** The number visitors reach with the WhatsApp button: the main WhatsApp number, else the first one. */
export async function whatsappNumber(userId: string): Promise<string | null> {
  const phones = (await listItems(userId)).filter((i) => i.section === "phones" && i.fields.whatsapp === "yes");
  const p = phones.find((i) => i.fields.main === "yes") ?? phones[0];
  if (!p) return null;
  const { countryOf } = await import("@/lib/profile");
  const c = countryOf(p.fields.country);
  return c ? c.dial + p.fields.number : null;
}
