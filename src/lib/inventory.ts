import type { FileItem } from "@/lib/folders";

/** Every folder and file that is not in the Trash, flat. Feeds the Stats page and folder downloads. */
export type InvFolder = { id: string; name: string; color: string; parentId: string | null; createdAt: number };
export type InvFile = FileItem & { folderId: string };
export type Inventory = { folders: InvFolder[]; files: InvFile[] };

export type Kind = "pdf" | "image" | "video" | "doc" | "other";
export const KIND_LABEL: Record<Kind, string> = { pdf: "PDFs", image: "Images", video: "Videos", doc: "Documents", other: "Other" };

export function kindOf(mime: string, name = ""): Kind {
  if (mime === "application/pdf" || /\.pdf$/i.test(name)) return "pdf";
  if (mime.startsWith("image/")) return "image";
  // The extension too: phones sometimes send videos with no type, and Drive keeps that.
  if (mime.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|avi|3gp|hevc)$/i.test(name)) return "video";
  if (/word|officedocument|opendocument|text\/|rtf|spreadsheet|presentation|excel|powerpoint/.test(mime)) return "doc";
  return "other";
}

export type FolderSize = InvFolder & { path: string; bytes: number; files: number; folders: number };
export type FileWhere = InvFile & { path: string; kind: Kind };

export type Stats = {
  bytes: number;
  files: number;
  folders: number;
  average: number;
  kinds: { kind: Kind; files: number; bytes: number }[];
  /** Home-screen folders with everything inside them, biggest first. */
  top: FolderSize[];
  /** Every folder by the size of everything inside it, biggest first. */
  biggestFolders: FolderSize[];
  largest: FileWhere[];
  smallest: FileWhere[];
  newest: FileWhere[];
  /** Same name and same size in more than one place: probably the same file twice. */
  duplicates: { name: string; size: number; copies: FileWhere[] }[];
  empty: FolderSize[];
  deepest: { path: string; depth: number } | null;
};

/** Folder ids from this one down, itself included. */
export function subtree(inv: Inventory, id: string): Set<string> {
  const kids = new Map<string, string[]>();
  for (const f of inv.folders) if (f.parentId) kids.set(f.parentId, [...(kids.get(f.parentId) ?? []), f.id]);
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const x = stack.pop()!;
    if (out.has(x)) continue;
    out.add(x);
    stack.push(...(kids.get(x) ?? []));
  }
  return out;
}

/** "Certificates / University" for a folder id. */
export function pathOf(inv: Inventory, id: string | null): string[] {
  const byId = new Map(inv.folders.map((f) => [f.id, f]));
  const names: string[] = [];
  for (let f = id ? byId.get(id) : undefined, n = 0; f && n < 40; f = f.parentId ? byId.get(f.parentId) : undefined, n++) names.unshift(f.name);
  return names;
}

export function computeStats(inv: Inventory): Stats {
  const sizes = new Map<string, FolderSize>();
  const paths = new Map<string, string>();
  for (const f of inv.folders) paths.set(f.id, pathOf(inv, f.id).join(" / "));
  for (const f of inv.folders) {
    const ids = subtree(inv, f.id);
    let bytes = 0;
    let files = 0;
    for (const x of inv.files) {
      if (!ids.has(x.folderId)) continue;
      bytes += x.size;
      files++;
    }
    sizes.set(f.id, { ...f, path: paths.get(f.id) ?? f.name, bytes, files, folders: ids.size - 1 });
  }
  const all = [...sizes.values()];
  const where: FileWhere[] = inv.files.map((x) => ({ ...x, path: paths.get(x.folderId) ?? "", kind: kindOf(x.mime, x.name) }));
  const bytes = where.reduce((a, x) => a + x.size, 0);

  const kinds = (["pdf", "image", "video", "doc", "other"] as Kind[])
    .map((kind) => {
      const of = where.filter((x) => x.kind === kind);
      return { kind, files: of.length, bytes: of.reduce((a, x) => a + x.size, 0) };
    })
    .filter((k) => k.files);

  // A byte-exact size over 20 KB is telling enough to catch a copy saved under another name.
  // Small files also need the same name, since many tiny files share a size by chance.
  const groups = new Map<string, FileWhere[]>();
  for (const x of where) {
    const k = x.size > 20_000 ? `${x.size}` : `${x.size}\u0000${x.name.toLowerCase()}`;
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const duplicates = [...groups.values()].filter((l) => l.length > 1).map((copies) => ({ name: copies[0].name, size: copies[0].size, copies }));

  let deepest: Stats["deepest"] = null;
  for (const f of all) {
    const depth = f.path.split(" / ").length;
    if (!deepest || depth > deepest.depth) deepest = { path: f.path, depth };
  }

  const bySizeDesc = (a: { size: number }, b: { size: number }) => b.size - a.size;
  return {
    bytes,
    files: where.length,
    folders: inv.folders.length,
    average: where.length ? bytes / where.length : 0,
    kinds,
    top: all.filter((f) => !f.parentId).sort((a, b) => b.bytes - a.bytes),
    biggestFolders: all.filter((f) => f.files).sort((a, b) => b.bytes - a.bytes).slice(0, 8),
    largest: [...where].sort(bySizeDesc).slice(0, 10),
    smallest: [...where].sort((a, b) => a.size - b.size).slice(0, 3),
    newest: [...where].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
    duplicates: duplicates.sort((a, b) => b.size - a.size).slice(0, 10),
    empty: all.filter((f) => !f.files),
    deepest,
  };
}
