import "server-only";
import { db } from "./db";
import { decrypt, encrypt } from "./crypto";
import { fileRow, toFile } from "./folders";
import { snippet, type FileNote, type FoundFile } from "@/lib/smart/notes";

type Sealed = Omit<FileNote, "updatedAt">;

async function open(data: string): Promise<Sealed | null> {
  const text = await decrypt(data);
  if (!text) return null;
  try {
    return JSON.parse(text) as Sealed;
  } catch {
    return null;
  }
}

export async function getNote(userId: string, fileId: string): Promise<FileNote | null> {
  const sql = await db();
  const [r] = (await sql`select data, updated_at from file_notes where file_id = ${fileId} and user_id = ${userId}`) as { data: string; updated_at: string }[];
  if (!r) return null;
  const s = await open(r.data);
  return s ? { ...s, updatedAt: new Date(r.updated_at).getTime() } : null;
}

/** Saves the note of a file this user owns; false when the file is not theirs or is in the Trash. */
export async function saveNote(userId: string, fileId: string, note: Sealed): Promise<FileNote | null> {
  if (!(await fileRow(userId, fileId))) return null;
  const sql = await db();
  const data = await encrypt(JSON.stringify(note));
  const [r] = (await sql`
    insert into file_notes (file_id, user_id, data) values (${fileId}, ${userId}, ${data})
    on conflict (file_id) do update set data = excluded.data, updated_at = now()
    where file_notes.user_id = ${userId}
    returning updated_at`) as { updated_at: string }[];
  return r ? { ...note, updatedAt: new Date(r.updated_at).getTime() } : null;
}

export async function deleteNote(userId: string, fileId: string) {
  const sql = await db();
  await sql`delete from file_notes where file_id = ${fileId} and user_id = ${userId}`;
}

type Hit = {
  id: string; name: string; mime: string | null; size: string; created_at: string; deleted_at: string | null;
  folder_id: string; folder: string; data: string | null;
};

/**
 * Files whose name or read text contains q. The text is sealed, so it is opened here, for this user only.
 * Files in the Trash, or in a folder in the Trash, are left out.
 */
export async function searchFiles(userId: string, q: string, limit = 30): Promise<FoundFile[]> {
  const sql = await db();
  const rows = (await sql`
    select f.id, f.name, f.mime, f.size, f.created_at, f.deleted_at, f.folder_id, d.name as folder, n.data
    from files f join folders d on d.id = f.folder_id left join file_notes n on n.file_id = f.id
    where f.user_id = ${userId} and f.deleted_at is null and d.deleted_at is null
    order by f.created_at desc limit 2000`) as Hit[];
  const needle = q.toLowerCase();
  const out: FoundFile[] = [];
  for (const r of rows) {
    if (out.length >= limit) break;
    const inName = r.name.toLowerCase().includes(needle);
    const note = !inName && r.data ? await open(r.data) : null;
    const hay = note ? [note.title ?? "", note.text, ...note.rest.map((x) => `${x.label} ${x.value}`)].join("\n") : "";
    if (!inName && !hay.toLowerCase().includes(needle)) continue;
    const file = toFile(r as unknown as Parameters<typeof toFile>[0]);
    out.push({ ...file, folderId: r.folder_id, folder: r.folder, snippet: inName ? null : snippet(hay, q) });
  }
  return out;
}

/** Every read file of this user (not in the Trash) with its text, for Ask Mappe's Finder. Opened here, for this user only. */
export async function loadDocs(userId: string): Promise<{ id: string; name: string; folder: string; folderId: string; text: string }[]> {
  const sql = await db();
  const rows = (await sql`
    select f.id, f.name, d.name as folder, f.folder_id, n.data
    from files f join folders d on d.id = f.folder_id left join file_notes n on n.file_id = f.id
    where f.user_id = ${userId} and f.deleted_at is null and d.deleted_at is null
    order by f.created_at desc limit 2000`) as { id: string; name: string; folder: string; folder_id: string; data: string | null }[];
  const out = [];
  for (const r of rows) {
    const note = r.data ? await open(r.data) : null;
    const text = note ? [note.title ?? "", note.text, ...note.rest.map((x) => `${x.label}: ${x.value}`)].filter(Boolean).join("\n") : "";
    out.push({ id: r.id, name: r.name, folder: r.folder, folderId: r.folder_id, text });
  }
  return out;
}
