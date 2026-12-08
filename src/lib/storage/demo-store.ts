import { MAX_NAME, STARTER_FOLDERS, safeColor, type FileItem, type Folder } from "@/lib/folders";
import { isAllowedType } from "@/lib/uploads";
import type { FolderStore } from "./types";

const KEY = "mymappe:demo:folders:v1";

type DemoFile = { item: FileItem; folderId: string; url: string; deleted: boolean };

/**
 * Browser-only store used until Google Drive is connected.
 * Folder names and colours stay in localStorage. Files are kept in memory only,
 * so they can be opened and tried out, and are gone after a reload.
 */
export function createDemoStore(): FolderStore {
  const files = new Map<string, DemoFile>();

  const read = (): Folder[] | null => {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (!Array.isArray(raw)) return null;
      return raw
        .filter((o): o is Record<string, unknown> => !!o && typeof o === "object" && typeof o.name === "string")
        .map((o) => ({
          id: String(o.id),
          name: String(o.name).slice(0, MAX_NAME),
          color: safeColor(o.color),
          files: 0,
          starred: !!o.starred,
          important: !!o.important,
          pinned: !!o.pinned,
          createdAt: Number(o.createdAt) || 0,
          parentId: typeof o.parentId === "string" ? o.parentId : null,
        }));
    } catch {
      return null;
    }
  };
  const write = (list: Folder[]) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.map((f) => ({ ...f, files: 0 }))));
    } catch {
      /* private mode or full storage: the UI keeps working in memory */
    }
  };
  const seed = (): Folder[] => {
    const now = Date.now();
    return STARTER_FOLDERS.map((f, i) => ({
      ...f,
      id: crypto.randomUUID(),
      files: 0,
      starred: false,
      createdAt: now - (i + 1) * 60_000,
      parentId: null,
    }));
  };
  const all = () => {
    const existing = read();
    if (existing) return existing;
    const fresh = seed();
    write(fresh);
    return fresh;
  };
  /** Files anywhere inside a folder, like the server counts them. */
  const counted = (list: Folder[], f: Folder): Folder => {
    const ids = new Set([f.id]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const x of list) {
        if (x.parentId && ids.has(x.parentId) && !ids.has(x.id)) {
          ids.add(x.id);
          grew = true;
        }
      }
    }
    let n = 0;
    for (const d of files.values()) if (!d.deleted && ids.has(d.folderId)) n++;
    return { ...f, files: n };
  };
  const children = (list: Folder[], parent: string | null) =>
    list.filter((f) => (f.parentId ?? null) === parent).map((f) => counted(list, f));
  const fail = (msg: string): never => {
    throw new Error(msg);
  };
  const file = (id: string) => files.get(id) ?? fail("That file is gone");

  return {
    kind: "demo",
    async list() {
      return children(all(), null);
    },
    async open(id) {
      const list = all();
      const folder = list.find((f) => f.id === id) ?? fail("This folder no longer exists");
      const path = [];
      for (let f: Folder | undefined = folder; f; f = list.find((x) => x.id === f!.parentId)) {
        path.unshift({ id: f.id, name: f.name, color: f.color });
      }
      return {
        folder: counted(list, folder),
        path,
        folders: children(list, id),
        files: [...files.values()].filter((d) => d.folderId === id && !d.deleted).map((d) => d.item).reverse(),
      };
    },
    async upsert(folder) {
      const list = read() ?? [];
      const i = list.findIndex((f) => f.id === folder.id);
      if (i >= 0) list[i] = { ...folder, parentId: list[i].parentId };
      else list.push(folder);
      write(list);
    },
    async remove(id) {
      const list = read() ?? [];
      const gone = new Set([id]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const x of list) {
          if (x.parentId && gone.has(x.parentId) && !gone.has(x.id)) {
            gone.add(x.id);
            grew = true;
          }
        }
      }
      write(list.filter((f) => !gone.has(f.id)));
    },
    async ensureFolder(parentId, name, color) {
      const list = all();
      const found = list.find((f) => (f.parentId ?? null) === parentId && f.name.toLowerCase() === name.toLowerCase());
      if (found) return counted(list, found);
      const f: Folder = { id: crypto.randomUUID(), name, color, files: 0, starred: false, important: false, pinned: false, createdAt: Date.now(), parentId };
      write([...list, f]);
      return f;
    },
    async addFiles(id, picked) {
      const added: FileItem[] = [];
      let failed = 0;
      for (const f of picked) {
        if (!isAllowedType(f.type)) {
          failed++;
          continue;
        }
        const item: FileItem = { id: crypto.randomUUID(), name: f.name, mime: f.type, size: f.size, createdAt: Date.now() };
        files.set(item.id, { item, folderId: id, url: URL.createObjectURL(f), deleted: false });
        added.push(item);
      }
      const list = all();
      const folder = list.find((x) => x.id === id);
      return { files: folder ? counted(list, folder).files : 0, saved: added.length, failed, added };
    },
    async renameFile(id, name) {
      const d = file(id);
      d.item = { ...d.item, name };
      return d.item;
    },
    async moveFile(id, folderId) {
      const d = file(id);
      d.folderId = folderId;
      return d.item;
    },
    async removeFile(id) {
      file(id).deleted = true;
    },
    async restoreFile(id) {
      file(id).deleted = false;
    },
    fileUrl(item) {
      return files.get(item.id)?.url ?? "";
    },
    thumbUrl(item) {
      return item.mime.startsWith("image/") ? (files.get(item.id)?.url ?? null) : null;
    },
    driveUrl() {
      return null;
    },
  };
}
