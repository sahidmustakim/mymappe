import { MAX_NAME, STARTER_FOLDERS, safeColor, type Folder } from "@/lib/folders";
import type { FolderStore } from "./types";

const KEY = "mymappe:demo:folders:v1";

/**
 * Browser-only store used until Google Drive is connected.
 * Keeps folder metadata in localStorage; file contents are counted, never stored.
 */
export function createDemoStore(): FolderStore {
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
          files: Math.max(0, Number(o.files) || 0),
          starred: !!o.starred,
          important: !!o.important,
          pinned: !!o.pinned,
          createdAt: Number(o.createdAt) || 0,
        }));
    } catch {
      return null;
    }
  };
  const write = (list: Folder[]) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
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
    }));
  };

  return {
    kind: "demo",
    async list() {
      const existing = read();
      if (existing) return existing;
      const fresh = seed();
      write(fresh);
      return fresh;
    },
    async upsert(folder) {
      const list = read() ?? [];
      const i = list.findIndex((f) => f.id === folder.id);
      if (i >= 0) list[i] = folder;
      else list.push(folder);
      write(list);
    },
    async remove(id) {
      write((read() ?? []).filter((f) => f.id !== id));
    },
    async addFiles(id, files) {
      const list = read() ?? [];
      const f = list.find((x) => x.id === id);
      if (!f) return { files: 0, saved: 0, failed: files.length };
      f.files += files.length;
      write(list);
      return { files: f.files, saved: files.length, failed: 0 };
    },
  };
}
