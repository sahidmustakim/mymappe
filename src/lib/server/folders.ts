import "server-only";
import { MAX_NAME, STARTER_FOLDERS, TRASH_DAYS, isHexColor, type Crumb, type FileItem, type Folder, type FolderContents, type TrashItem } from "@/lib/folders";
import type { Inventory } from "@/lib/inventory";
import { db } from "./db";
import { createFolder, deleteForever, ensureRoot, getFile, updateFile } from "./google";

/** Deepest nesting allowed. Real paperwork rarely goes past four or five levels. */
export const MAX_DEPTH = 12;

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
  parent_id: string | null;
  files: number | string;
  bytes?: number | string | null;
};

type FileRow = {
  id: string;
  folder_id: string;
  drive_id: string;
  name: string;
  mime: string | null;
  size: number | string | null;
  created_at: string;
  deleted_at: string | null;
};

const toFolder = (r: Row): Folder => ({
  id: r.id,
  name: r.name,
  color: r.color,
  files: Number(r.files) || 0,
  bytes: Number(r.bytes) || 0,
  starred: r.starred,
  important: r.important,
  pinned: r.pinned,
  createdAt: new Date(r.created_at).getTime(),
  parentId: r.parent_id,
});

export const toFile = (r: FileRow): FileItem => ({
  id: r.id,
  name: r.name,
  mime: r.mime ?? "application/octet-stream",
  size: Number(r.size) || 0,
  createdAt: new Date(r.created_at).getTime(),
});

export function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const name = v.replace(/[\u0000-\u001f\u007f/\\]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
  return name || null;
}

/**
 * Folders directly inside `parent` (null: the home screen), each with the number of files
 * anywhere inside it, so a folder of subfolders does not look empty.
 */
async function childRows(userId: string, parent: string | null): Promise<Row[]> {
  const sql = await db();
  return (await sql`
    with recursive tree as (
      select id, id as top from folders
      where user_id = ${userId} and deleted_at is null and parent_id is not distinct from ${parent}::uuid
      union all
      select c.id, t.top from folders c join tree t on c.parent_id = t.id where c.deleted_at is null
    )
    select f.*, coalesce(n.files, 0) as files, coalesce(n.bytes, 0) as bytes
    from folders f
    left join (
      select tree.top, count(x.id) as files, sum(x.size) as bytes from tree
      join files x on x.folder_id = tree.id and x.deleted_at is null
      group by tree.top
    ) n on n.top = f.id
    where f.user_id = ${userId} and f.deleted_at is null and f.parent_id is not distinct from ${parent}::uuid`) as Row[];
}

/** Lists the home screen folders, creating the starter set in Drive the very first time. */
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
  return (await childRows(userId, null)).map(toFolder);
}

async function findRow(userId: string, id: string): Promise<Row | null> {
  const sql = await db();
  const [r] = (await sql`
    with recursive tree as (
      select id from folders where id = ${id} and user_id = ${userId}
      union all
      select c.id from folders c join tree t on c.parent_id = t.id where c.deleted_at is null
    )
    select f.*,
      (select count(*) from files x where x.folder_id in (select id from tree) and x.deleted_at is null) as files,
      (select coalesce(sum(x.size), 0) from files x where x.folder_id in (select id from tree) and x.deleted_at is null) as bytes
    from folders f where f.id = ${id} and f.user_id = ${userId}`) as Row[];
  return r ?? null;
}

/** The folder and the folders above it, top first. Null if it, or a folder above it, was deleted. */
async function pathTo(userId: string, id: string): Promise<Crumb[] | null> {
  const sql = await db();
  const rows = (await sql`
    with recursive up as (
      select id, name, color, parent_id, deleted_at, 0 as depth from folders where id = ${id} and user_id = ${userId}
      union all
      select p.id, p.name, p.color, p.parent_id, p.deleted_at, u.depth + 1
      from folders p join up u on p.id = u.parent_id
      where p.user_id = ${userId} and u.depth < ${MAX_DEPTH + 2}
    )
    select id, name, color, deleted_at from up order by depth desc`) as (Crumb & { deleted_at: string | null })[];
  if (!rows.length || rows.some((r) => r.deleted_at)) return null;
  return rows.map(({ id, name, color }) => ({ id, name, color }));
}

/** Makes sure the folder exists in Drive (recreates it, inside its parent, if someone deleted it there) and returns its Drive id. */
export async function driveFolderId(userId: string, id: string, depth = 0): Promise<string | null> {
  const r = await findRow(userId, id);
  if (!r || r.deleted_at || depth > MAX_DEPTH) return null;
  if (r.drive_id) {
    const f = await getFile(userId, r.drive_id).catch(() => null);
    if (f && !f.trashed) return r.drive_id;
  }
  const parent = r.parent_id ? await driveFolderId(userId, r.parent_id, depth + 1) : await ensureRoot(userId);
  if (!parent) return null;
  const d = await createFolder(userId, r.name, parent, r.color);
  const sql = await db();
  await sql`update folders set drive_id = ${d.id} where id = ${id}`;
  return d.id;
}

export type FolderInput = {
  name: string;
  color: string;
  starred: boolean;
  important: boolean;
  pinned: boolean;
  parentId: string | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseFolder(body: unknown): FolderInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const name = cleanName(b.name);
  if (!name || !isHexColor(b.color)) return null;
  const parentId = typeof b.parentId === "string" && UUID_RE.test(b.parentId) ? b.parentId : null;
  return { name, color: String(b.color), starred: !!b.starred, important: !!b.important, pinned: !!b.pinned, parentId };
}

async function nameClash(userId: string, parent: string | null, name: string, exceptId: string | null) {
  const sql = await db();
  const [clash] = await sql`
    select id from folders
    where user_id = ${userId} and deleted_at is null and parent_id is not distinct from ${parent}::uuid
      and lower(name) = lower(${name}) and id is distinct from ${exceptId}::uuid`;
  return (clash?.id as string | undefined) ?? null;
}

/** Drive folder that a new child of `parent` goes into, or null if the parent is gone or too deep. */
async function driveParent(userId: string, parent: string | null): Promise<string | null> {
  if (!parent) return ensureRoot(userId);
  const path = await pathTo(userId, parent);
  if (!path || path.length >= MAX_DEPTH) return null;
  return driveFolderId(userId, parent);
}

/** Creates, updates or restores (after "Undo") a folder, keeping Drive in step. */
export async function saveFolder(userId: string, id: string, input: FolderInput): Promise<Folder | "taken" | "no-parent"> {
  const sql = await db();
  const existing = await findRow(userId, id);
  // A folder stays where it is; only new folders choose their parent.
  const parent = existing ? existing.parent_id : input.parentId;
  if (await nameClash(userId, parent, input.name, id)) return "taken";

  if (!existing) {
    const driveParentId = await driveParent(userId, parent);
    if (!driveParentId) return "no-parent";
    const d = await createFolder(userId, input.name, driveParentId, input.color);
    await sql`
      insert into folders (id, user_id, name, color, starred, important, pinned, drive_id, parent_id)
      values (${id}, ${userId}, ${input.name}, ${input.color}, ${input.starred}, ${input.important}, ${input.pinned}, ${d.id}, ${parent}::uuid)`;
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

/**
 * Returns the folder called `name` inside `parent`, creating it if needed.
 * Used when a whole folder is uploaded, so uploading the same folder twice merges instead of duplicating.
 */
export async function ensureFolder(userId: string, parent: string | null, name: string, color: string): Promise<Folder | null> {
  const found = await nameClash(userId, parent, name, null);
  if (found) {
    const r = await findRow(userId, found);
    return r ? toFolder(r) : null;
  }
  const saved = await saveFolder(userId, crypto.randomUUID(), {
    name,
    color,
    starred: false,
    important: false,
    pinned: false,
    parentId: parent,
  });
  return typeof saved === "string" ? null : saved;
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

/** An open folder: where it is, what folders it holds and its files, newest first. */
export async function folderContents(userId: string, id: string): Promise<FolderContents | null> {
  const path = await pathTo(userId, id);
  const row = path && (await findRow(userId, id));
  if (!path || !row) return null;
  const sql = await db();
  const files = (await sql`
    select * from files where folder_id = ${id} and user_id = ${userId} and deleted_at is null
    order by created_at desc`) as FileRow[];
  return {
    folder: toFolder(row),
    path,
    folders: (await childRows(userId, id)).map(toFolder),
    files: files.map(toFile),
  };
}

export async function recordFile(userId: string, folderId: string, file: { driveId: string; name: string; mime: string; size: number }) {
  const sql = await db();
  await sql`
    insert into files (user_id, folder_id, drive_id, name, mime, size)
    values (${userId}, ${folderId}, ${file.driveId}, ${file.name}, ${file.mime}, ${file.size})
    on conflict (drive_id) do nothing`;
  const [row] = (await sql`select * from files where drive_id = ${file.driveId} and user_id = ${userId}`) as FileRow[];
  const [c] = await sql`select count(*) as n from files where folder_id = ${folderId} and deleted_at is null`;
  return { file: row ? toFile(row) : null, files: Number(c.n) || 0 };
}

/* Files */

/** A file of this user, including its Drive id. Never send the row itself to the browser. */
export async function fileRow(userId: string, id: string, withDeleted = false): Promise<FileRow | null> {
  const sql = await db();
  const [r] = (await sql`select * from files where id = ${id} and user_id = ${userId}`) as FileRow[];
  if (!r || (r.deleted_at && !withDeleted)) return null;
  return r;
}

export async function renameFile(userId: string, id: string, name: string): Promise<FileItem | null> {
  const r = await fileRow(userId, id);
  if (!r) return null;
  await updateFile(userId, r.drive_id, { name });
  const sql = await db();
  const [u] = (await sql`update files set name = ${name} where id = ${id} returning *`) as FileRow[];
  return toFile(u);
}

export async function moveFile(userId: string, id: string, folderId: string): Promise<FileItem | "no-folder" | null> {
  const r = await fileRow(userId, id);
  if (!r) return null;
  if (r.folder_id === folderId) return toFile(r);
  if (!(await pathTo(userId, folderId))) return "no-folder";
  const to = await driveFolderId(userId, folderId);
  if (!to) return "no-folder";
  const current = await getFile(userId, r.drive_id);
  await updateFile(userId, r.drive_id, {}, { from: (current.parents ?? []).join(","), to });
  const sql = await db();
  const [u] = (await sql`update files set folder_id = ${folderId} where id = ${id} returning *`) as FileRow[];
  return toFile(u);
}

/** Trash in Drive (recoverable there for 30 days) or bring back after "Undo". */
export async function setFileTrashed(userId: string, id: string, trashed: boolean): Promise<FileItem | null> {
  const r = await fileRow(userId, id, true);
  if (!r) return null;
  await updateFile(userId, r.drive_id, { trashed });
  const sql = await db();
  const [u] = (await sql`
    update files set deleted_at = ${trashed ? new Date().toISOString() : null} where id = ${id} returning *`) as FileRow[];
  return toFile(u);
}

/* Stats and folder downloads */

/** Every live folder and file, flat. One read for the Stats page and for zipping a folder. */
export async function inventory(userId: string): Promise<Inventory> {
  const sql = await db();
  const map = await allFolders(userId);
  const live = [...map.values()].filter((f) => !inDeleted(map, f.id));
  const ids = new Set(live.map((f) => f.id));
  const rows = (await sql`
    select id, folder_id, drive_id, name, mime, size, created_at, deleted_at from files
    where user_id = ${userId} and deleted_at is null`) as FileRow[];
  return {
    folders: live.map((f) => ({ id: f.id, name: f.name, color: f.color, parentId: f.parent_id, createdAt: new Date(f.created_at).getTime() })),
    files: rows.filter((r) => ids.has(r.folder_id)).map((r) => ({ ...toFile(r), folderId: r.folder_id })),
  };
}

/* Trash */

type Lite = { id: string; name: string; color: string; parent_id: string | null; deleted_at: string | null; drive_id: string | null; created_at: string };

async function allFolders(userId: string): Promise<Map<string, Lite>> {
  const sql = await db();
  const rows = (await sql`select id, name, color, parent_id, deleted_at, drive_id, created_at from folders where user_id = ${userId}`) as Lite[];
  return new Map(rows.map((r) => [r.id, r]));
}

/** True if this folder or one above it is in the Trash. */
function inDeleted(map: Map<string, Lite>, id: string | null): boolean {
  for (let f = id ? map.get(id) : undefined, n = 0; f && n <= MAX_DEPTH + 2; f = f.parent_id ? map.get(f.parent_id) : undefined, n++) {
    if (f.deleted_at) return true;
  }
  return false;
}

function where(map: Map<string, Lite>, id: string | null): string {
  const names: string[] = [];
  for (let f = id ? map.get(id) : undefined, n = 0; f && n <= MAX_DEPTH + 2; f = f.parent_id ? map.get(f.parent_id) : undefined, n++) names.unshift(f.name);
  return names.join(" / ");
}

/**
 * The Trash: files deleted on their own and the top-most deleted folders. Anything deleted more than
 * 30 days ago is already gone from Drive (Google empties its trash then), so its record is dropped here.
 */
export async function listTrash(userId: string): Promise<TrashItem[]> {
  const sql = await db();
  await sql`delete from files where user_id = ${userId} and deleted_at < now() - make_interval(days => ${TRASH_DAYS})`;
  await sql`delete from folders where user_id = ${userId} and deleted_at < now() - make_interval(days => ${TRASH_DAYS})`;
  const map = await allFolders(userId);
  const items: TrashItem[] = [];
  for (const f of map.values()) {
    if (!f.deleted_at || inDeleted(map, f.parent_id)) continue;
    const r = await findRow(userId, f.id);
    items.push({ kind: "folder", id: f.id, name: f.name, color: f.color, size: 0, files: Number(r?.files) || 0, deletedAt: new Date(f.deleted_at).getTime(), from: where(map, f.parent_id) });
  }
  const files = (await sql`select * from files where user_id = ${userId} and deleted_at is not null`) as FileRow[];
  for (const r of files) {
    if (inDeleted(map, r.folder_id)) continue;
    items.push({ kind: "file", id: r.id, name: r.name, mime: r.mime ?? "application/octet-stream", size: Number(r.size) || 0, deletedAt: new Date(r.deleted_at!).getTime(), from: where(map, r.folder_id) });
  }
  return items.sort((a, b) => b.deletedAt - a.deletedAt);
}

export type TrashRef = { kind: "file" | "folder"; id: string };

/** Puts items back where they were. A folder that was inside a deleted folder brings its parents back too. */
export async function restoreItems(userId: string, refs: TrashRef[]): Promise<number> {
  const sql = await db();
  const map = await allFolders(userId);
  let n = 0;
  const restoreFolder = async (id: string | null) => {
    for (let f = id ? map.get(id) : undefined, d = 0; f && d <= MAX_DEPTH + 2; f = f.parent_id ? map.get(f.parent_id) : undefined, d++) {
      if (!f.deleted_at) continue;
      if (f.drive_id) await updateFile(userId, f.drive_id, { trashed: false }).catch(() => null);
      await sql`update folders set deleted_at = null where id = ${f.id} and user_id = ${userId}`;
      f.deleted_at = null;
    }
  };
  for (const ref of refs) {
    if (ref.kind === "folder") {
      if (!map.has(ref.id)) continue;
      await restoreFolder(ref.id);
      n++;
    } else {
      const r = await fileRow(userId, ref.id, true);
      if (!r) continue;
      await restoreFolder(r.folder_id);
      await updateFile(userId, r.drive_id, { trashed: false }).catch(() => null);
      await sql`update files set deleted_at = null where id = ${r.id}`;
      n++;
    }
  }
  return n;
}

/** Deletes items from Drive for good, which frees the storage, and forgets them. Only items already in the Trash. */
export async function deleteItems(userId: string, refs: TrashRef[]): Promise<number> {
  const sql = await db();
  const map = await allFolders(userId);
  let n = 0;
  for (const ref of refs) {
    if (ref.kind === "folder") {
      const f = map.get(ref.id);
      if (!f || !inDeleted(map, f.id)) continue;
      // Deleting a Drive folder deletes everything inside it. The database follows through "on delete cascade".
      if (f.drive_id) await deleteForever(userId, f.drive_id);
      await sql`delete from folders where id = ${f.id} and user_id = ${userId}`;
      n++;
    } else {
      const r = await fileRow(userId, ref.id, true);
      if (!r || (!r.deleted_at && !inDeleted(map, r.folder_id))) continue;
      await deleteForever(userId, r.drive_id);
      await sql`delete from files where id = ${r.id}`;
      n++;
    }
  }
  return n;
}

export async function emptyTrash(userId: string): Promise<number> {
  const items = await listTrash(userId);
  return deleteItems(userId, items.map(({ kind, id }) => ({ kind, id })));
}
