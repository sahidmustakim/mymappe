import "server-only";
import { MAX_NAME, STARTER_FOLDERS, isHexColor, type Folder } from "@/lib/folders";
import { db } from "./db";
import { createFolder, ensureRoot, getFile, updateFile } from "./google";

type Row = {
  id: string;
  name: string;
  color: string;
  starred: boolean;
  important: boolean;
  pinned: boolean;
  created_at: string;
  drive_id: string | null;
  deleted_at: string | null;
  files: number | string;
};

const toFolder = (r: Row): Folder => ({
  id: r.id,
  name: r.name,
  color: r.color,
  files: Number(r.files) || 0,
  starred: r.starred,
  important: r.important,
  pinned: r.pinned,
  createdAt: new Date(r.created_at).getTime(),
});

export function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const name = v.replace(/[\u0000-\u001f\u007f/\\]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
  return name || null;
}

/** Lists folders, creating the starter set in Drive the very first time. */
export async function listFolders(userId: string): Promise<Folder[]> {
  const sql = await db();
  // Claim the one-time seeding atomically, so two page loads at once cannot create the starter folders twice.
  const [claim] = await sql`update users set seeded = true where id = ${userId} and seeded = false returning id`;
  if (claim) {
    try {
      const root = await ensureRoot(userId);
      const now = Date.now();
      for (const [i, f] of STARTER_FOLDERS.entries()) {
        const d = await createFolder(userId, f.name, root, f.color);
        await sql`
          insert into folders (id, user_id, name, color, important, pinned, drive_id, created_at)
          values (${crypto.randomUUID()}, ${userId}, ${f.name}, ${f.color}, ${f.important}, ${f.pinned}, ${d.id},
                  ${new Date(now - (i + 1) * 60_000).toISOString()})`;
      }
    } catch (e) {
      const [{ n }] = await sql`select count(*)::int as n from folders where user_id = ${userId}`;
      if (!n) await sql`update users set seeded = false where id = ${userId}`;
      throw e;
    }
  }
  const rows = (await sql`
    select f.*, (select count(*) from files x where x.folder_id = f.id) as files
    from folders f where f.user_id = ${userId} and f.deleted_at is null`) as Row[];
  return rows.map(toFolder);
}

async function findRow(userId: string, id: string): Promise<Row | null> {
  const sql = await db();
  const [r] = (await sql`
    select f.*, (select count(*) from files x where x.folder_id = f.id) as files
    from folders f where f.id = ${id} and f.user_id = ${userId}`) as Row[];
  return r ?? null;
}

/** Makes sure the folder exists in Drive (recreates it if someone deleted it there) and returns its Drive id. */
export async function driveFolderId(userId: string, id: string): Promise<string | null> {
  const r = await findRow(userId, id);
  if (!r || r.deleted_at) return null;
  if (r.drive_id) {
    const f = await getFile(userId, r.drive_id).catch(() => null);
    if (f && !f.trashed) return r.drive_id;
  }
  const d = await createFolder(userId, r.name, await ensureRoot(userId), r.color);
  const sql = await db();
  await sql`update folders set drive_id = ${d.id} where id = ${id}`;
  return d.id;
}

export type FolderInput = { name: string; color: string; starred: boolean; important: boolean; pinned: boolean };

export function parseFolder(body: unknown): FolderInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const name = cleanName(b.name);
  if (!name || !isHexColor(b.color)) return null;
  return { name, color: String(b.color), starred: !!b.starred, important: !!b.important, pinned: !!b.pinned };
}

/** Creates, updates or restores (after "Undo") a folder, keeping Drive in step. */
export async function saveFolder(userId: string, id: string, input: FolderInput): Promise<Folder | "taken"> {
  const sql = await db();
  const [clash] = await sql`
    select 1 from folders where user_id = ${userId} and id <> ${id} and deleted_at is null and lower(name) = lower(${input.name})`;
  if (clash) return "taken";

  const existing = await findRow(userId, id);
  if (!existing) {
    const d = await createFolder(userId, input.name, await ensureRoot(userId), input.color);
    await sql`
      insert into folders (id, user_id, name, color, starred, important, pinned, drive_id)
      values (${id}, ${userId}, ${input.name}, ${input.color}, ${input.starred}, ${input.important}, ${input.pinned}, ${d.id})`;
  } else {
    if (existing.drive_id) {
      const patch: { name?: string; folderColorRgb?: string; trashed?: boolean } = {};
      if (existing.name !== input.name) patch.name = input.name;
      if (existing.color !== input.color) patch.folderColorRgb = input.color;
      if (existing.deleted_at) patch.trashed = false;
      if (Object.keys(patch).length) await updateFile(userId, existing.drive_id, patch).catch(() => null);
    }
    await sql`
      update folders set name = ${input.name}, color = ${input.color}, starred = ${input.starred},
        important = ${input.important}, pinned = ${input.pinned}, deleted_at = null
      where id = ${id} and user_id = ${userId}`;
  }
  const r = await findRow(userId, id);
  return toFolder(r!);
}

/** Moves the folder to the Drive trash (recoverable for 30 days) and hides it, so "Undo" can bring it back. */
export async function deleteFolder(userId: string, id: string): Promise<boolean> {
  const r = await findRow(userId, id);
  if (!r) return false;
  if (r.drive_id) await updateFile(userId, r.drive_id, { trashed: true }).catch(() => null);
  const sql = await db();
  await sql`update folders set deleted_at = now() where id = ${id} and user_id = ${userId}`;
  return true;
}

export async function recordFile(userId: string, folderId: string, file: { driveId: string; name: string; mime: string; size: number }) {
  const sql = await db();
  await sql`
    insert into files (user_id, folder_id, drive_id, name, mime, size)
    values (${userId}, ${folderId}, ${file.driveId}, ${file.name}, ${file.mime}, ${file.size})
    on conflict (drive_id) do nothing`;
  const [c] = await sql`select count(*) as n from files where folder_id = ${folderId}`;
  return Number(c.n) || 0;
}
