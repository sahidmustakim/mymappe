import type { Folder } from "@/lib/folders";
import { cleanFileName } from "@/lib/uploads";
import type { FolderStore, UploadOptions } from "@/lib/storage/types";

/** A file picked as part of a folder, with the folders it sits in (top first). */
export type PickedFile = { file: File; dirs: string[] };

export const MAX_TREE_FILES = 1000;

const JUNK = /^(\.|~\$)|^(thumbs\.db|desktop\.ini)$/i;
const BY_EXT: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", gif: "image/gif", avif: "image/avif", txt: "text/plain", csv: "text/csv", tsv: "text/tab-separated-values", md: "text/markdown", json: "application/json", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac" };

/** Some systems hand over files with no type (often HEIC photos). Fill it in from the extension. */
export function withType(f: File): File {
  if (f.type) return f;
  const t = BY_EXT[f.name.split(".").pop()?.toLowerCase() ?? ""];
  return t ? new File([f], f.name, { type: t, lastModified: f.lastModified }) : f;
}

/** Files from <input webkitdirectory>, which carry their path in webkitRelativePath. */
export function fromFolderInput(list: FileList | File[]): PickedFile[] {
  return Array.from(list).map((file) => {
    const parts = (file.webkitRelativePath || file.name).split("/");
    return { file, dirs: parts.slice(0, -1) };
  });
}

type Entry = FileSystemEntry;
const isDir = (e: Entry): e is FileSystemDirectoryEntry => e.isDirectory;
const isFile = (e: Entry): e is FileSystemFileEntry => e.isFile;

async function readAll(dir: FileSystemDirectoryEntry): Promise<Entry[]> {
  const reader = dir.createReader();
  const out: Entry[] = [];
  // readEntries returns at most about 100 entries per call, so keep asking until it returns none.
  for (;;) {
    const batch = await new Promise<Entry[]>((ok, no) => reader.readEntries(ok, no));
    if (!batch.length) return out;
    out.push(...batch);
  }
}

async function walk(e: Entry, dirs: string[], out: PickedFile[]) {
  if (out.length > MAX_TREE_FILES) return;
  if (isFile(e)) {
    const file = await new Promise<File>((ok, no) => e.file(ok, no));
    out.push({ file, dirs });
  } else if (isDir(e)) {
    for (const child of await readAll(e)) await walk(child, [...dirs, e.name], out);
  }
}

/**
 * Reads dropped items. Returns null when nothing dropped is a folder, so the caller
 * can treat it as a plain file drop. Must be called during the drop event.
 */
export async function fromDrop(dt: DataTransfer): Promise<PickedFile[] | null> {
  const entries = Array.from(dt.items ?? [])
    .filter((i) => i.kind === "file")
    .map((i) => i.webkitGetAsEntry?.())
    .filter((e): e is Entry => !!e);
  if (!entries.some(isDir)) return null;
  const out: PickedFile[] = [];
  for (const e of entries) await walk(e, [], out);
  return out;
}

/** dupes: files the folder already had, left out. */
export type TreeResult = { saved: number; failed: number; skipped: number; dupes: number; folders: number; top: Folder[]; note?: string };

/**
 * Recreates the picked folders inside `parentId` (null: the home screen) and uploads each file into
 * its matching folder. Uploading the same folder again adds to the folders already there.
 */
export async function uploadTree(
  store: FolderStore,
  parentId: string | null,
  picked: PickedFile[],
  color: string,
  options: UploadOptions & { onStatus?: (msg: string, progress?: number) => void } = {},
): Promise<TreeResult> {
  const usable: PickedFile[] = [];
  let skipped = 0;
  for (const p of picked) {
    if (JUNK.test(p.file.name) || p.dirs.some((d) => JUNK.test(d))) continue;
    usable.push({ file: withType(p.file), dirs: p.dirs.map((d) => cleanFileName(d)?.slice(0, 40) || "Folder") });
  }
  if (usable.length > MAX_TREE_FILES) {
    skipped += usable.length - MAX_TREE_FILES;
    usable.length = MAX_TREE_FILES;
  }

  // Group files by folder path, so each folder is created once and gets one batch upload.
  const groups = new Map<string, PickedFile[]>();
  for (const p of usable) {
    const k = p.dirs.join("/");
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }

  const ids = new Map<string, string | null>([["", parentId]]);
  const top = new Map<string, Folder>();
  let folders = 0;
  const folderFor = async (dirs: string[]): Promise<string | null> => {
    const k = dirs.join("/");
    if (ids.has(k)) return ids.get(k)!;
    const parent = await folderFor(dirs.slice(0, -1));
    const f = await store.ensureFolder(parent, dirs[dirs.length - 1], color);
    folders++;
    ids.set(k, f.id);
    if (dirs.length === 1) top.set(f.id, f);
    return f.id;
  };

  let saved = 0;
  let dupes = 0;
  let failed = 0;
  let done = 0;
  for (const [k, group] of groups) {
    let target: string | null;
    try {
      target = await folderFor(group[0].dirs);
    } catch (e) {
      if (e instanceof Error && e.message === "Signed out") throw e;
      failed += group.length;
      done += group.length;
      continue;
    }
    if (!target) {
      // Loose files with no folder and nowhere to go (the home screen holds folders only).
      skipped += group.length;
      done += group.length;
      continue;
    }
    const r = await store.addFiles(target, group.map((p) => p.file), {
      ...options,
      onProgress: (i) => options.onStatus?.(`Uploading ${Math.min(done + i + 1, usable.length)} of ${usable.length}${k ? ` · ${k.split("/").pop()}` : ""}`, (done + i) / usable.length),
    });
    saved += r.saved;
    failed += r.failed;
    dupes += r.skipped ?? 0;
    done += group.length;
  }
  return { saved, failed, skipped, dupes, folders, top: [...top.values()] };
}
