import { findPassages, termsOf } from "@/lib/ask/find";
import { profileAnswer } from "@/lib/ask/local";
import type { Reminder } from "@/lib/ask/types";
import { MAX_NAME, STARTER_FOLDERS, safeColor, type FileItem, type Folder, type TrashItem } from "@/lib/folders";
import { mimeOf } from "@/lib/uploads";
import { DEFAULT_SHOW, EMPTY_PROFILE, expiresFrom, shareState, toShareCheck, type Profile, type Share } from "@/lib/shares";
import { MAX_ITEMS, maskSecret, type ProfileItem } from "@/lib/profile";
import { snippet, type FileNote } from "@/lib/smart/notes";
import { dropDuplicates } from "@/lib/dedupe";
import type { FolderStore } from "./types";
import { isOrderKey, parseOrderIds, type Orders } from "@/lib/order";

const KEY = "mymappe:demo:folders:v1";
const ORDER_KEY = "mymappe:demo:orders:v1";

type DemoFolder = Folder & { deletedAt?: number | null };
type DemoFile = { item: FileItem; folderId: string; url: string; deletedAt: number | null };

/**
 * Browser-only store used until Google Drive is connected.
 * Folder names and colours stay in localStorage. Files are kept in memory only,
 * so they can be opened and tried out, and are gone after a reload.
 */
export function createDemoStore(): FolderStore {
  const files = new Map<string, DemoFile>();

  const read = (): DemoFolder[] | null => {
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
          deletedAt: Number(o.deletedAt) || null,
        }));
    } catch {
      return null;
    }
  };
  const write = (list: DemoFolder[]) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.map((f) => ({ ...f, files: 0 }))));
    } catch {
      /* private mode or full storage: the UI keeps working in memory */
    }
  };
  const all = (): DemoFolder[] => {
    const existing = read();
    if (existing) return existing;
    const now = Date.now();
    const fresh = STARTER_FOLDERS.map((f, i) => ({ ...f, id: crypto.randomUUID(), files: 0, starred: false, createdAt: now - (i + 1) * 60_000, parentId: null }));
    write(fresh);
    return fresh;
  };
  /** Files that are not in the Trash, for scans attached to profile items. */
  const liveFiles = () => {
    const list = all();
    return new Map(
      [...files.values()].filter((d) => !d.deletedAt && !gone(list, d.folderId)).map((d) => [d.item.id, { id: d.item.id, name: d.item.name, mime: d.item.mime }]),
    );
  };
  const byId = (list: DemoFolder[], id: string | null | undefined) => (id ? list.find((x) => x.id === id) : undefined);
  /** True if the folder or one above it is deleted. */
  const gone = (list: DemoFolder[], id: string | null | undefined) => {
    for (let f = byId(list, id); f; f = byId(list, f.parentId)) if (f.deletedAt) return true;
    return false;
  };
  const tree = (list: DemoFolder[], id: string) => {
    const ids = new Set([id]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const x of list) {
        if (x.parentId && ids.has(x.parentId) && !ids.has(x.id)) {
          ids.add(x.id);
          grew = true;
        }
      }
    }
    return ids;
  };
  /** Files anywhere inside a folder, like the server counts them. */
  const counted = (list: DemoFolder[], f: DemoFolder): Folder => {
    const ids = tree(list, f.id);
    let n = 0;
    let bytes = 0;
    for (const d of files.values()) {
      if (d.deletedAt || !ids.has(d.folderId)) continue;
      n++;
      bytes += d.item.size;
    }
    const { deletedAt: _, ...rest } = f;
    void _;
    return { ...rest, files: n, bytes };
  };
  const children = (list: DemoFolder[], parent: string | null) =>
    list.filter((f) => (f.parentId ?? null) === parent && !f.deletedAt).map((f) => counted(list, f));
  const where = (list: DemoFolder[], id: string | null | undefined) => {
    const names: string[] = [];
    for (let f = byId(list, id); f; f = byId(list, f.parentId)) names.unshift(f.name);
    return names.join(" / ");
  };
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
      const folder = byId(list, id);
      if (!folder || gone(list, id)) fail("This folder no longer exists");
      const path = [];
      for (let f = folder; f; f = byId(list, f.parentId)) path.unshift({ id: f.id, name: f.name, color: f.color });
      return {
        folder: counted(list, folder!),
        path,
        folders: children(list, id),
        files: [...files.values()].filter((d) => d.folderId === id && !d.deletedAt).map((d) => d.item).reverse(),
      };
    },
    async upsert(folder) {
      const list = read() ?? [];
      const i = list.findIndex((f) => f.id === folder.id);
      if (i >= 0) list[i] = { ...folder, parentId: list[i].parentId, deletedAt: null };
      else list.push(folder);
      write(list);
    },
    async remove(id) {
      const list = read() ?? [];
      const f = byId(list, id);
      if (f) f.deletedAt = Date.now();
      write(list);
    },
    async ensureFolder(parentId, name, color) {
      const list = all();
      const found = list.find((f) => (f.parentId ?? null) === parentId && !f.deletedAt && f.name.toLowerCase() === name.toLowerCase());
      if (found) return counted(list, found);
      const f: Folder = { id: crypto.randomUUID(), name, color, files: 0, starred: false, important: false, pinned: false, createdAt: Date.now(), parentId };
      write([...list, f]);
      return f;
    },
    async addFiles(id, all0, options = {}) {
      const added: FileItem[] = [];
      const there = [...files.values()].filter((d) => d.folderId === id && !d.deletedAt).map((d) => d.item);
      const { keep: picked, skipped } = !options.scan || options.keepOriginal ? await dropDuplicates(all0, there) : { keep: all0, skipped: 0 };
      for (const f of picked) {
        const item: FileItem = { id: crypto.randomUUID(), name: f.name, mime: mimeOf(f), size: f.size, createdAt: Date.now() };
        files.set(item.id, { item, folderId: id, url: URL.createObjectURL(f), deletedAt: null });
        added.push(item);
      }
      const list = all();
      const folder = byId(list, id);
      return { files: folder ? counted(list, folder).files : 0, saved: added.length, failed: 0, skipped, added };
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
      file(id).deletedAt = Date.now();
    },
    async restoreFile(id) {
      file(id).deletedAt = null;
    },
    async inventory() {
      const list = all();
      const live = list.filter((f) => !gone(list, f.id));
      const ids = new Set(live.map((f) => f.id));
      return {
        folders: live.map((f) => ({ id: f.id, name: f.name, color: f.color, parentId: f.parentId ?? null, createdAt: f.createdAt })),
        files: [...files.values()].filter((d) => !d.deletedAt && ids.has(d.folderId)).map((d) => ({ ...d.item, folderId: d.folderId })),
      };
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
    async listTrash() {
      const list = all();
      const items: TrashItem[] = [];
      for (const f of list) {
        if (!f.deletedAt || gone(list, f.parentId)) continue;
        const ids = tree(list, f.id);
        const n = [...files.values()].filter((d) => ids.has(d.folderId)).length;
        items.push({ kind: "folder", id: f.id, name: f.name, color: f.color, size: 0, files: n, deletedAt: f.deletedAt, from: where(list, f.parentId) });
      }
      for (const d of files.values()) {
        if (!d.deletedAt || gone(list, d.folderId)) continue;
        items.push({ kind: "file", id: d.item.id, name: d.item.name, mime: d.item.mime, size: d.item.size, deletedAt: d.deletedAt, from: where(list, d.folderId) });
      }
      return items.sort((a, b) => b.deletedAt - a.deletedAt);
    },
    async restore(refs) {
      const list = all();
      const up = (id: string | null | undefined) => {
        for (let f = byId(list, id); f; f = byId(list, f.parentId)) f.deletedAt = null;
      };
      for (const r of refs) {
        if (r.kind === "folder") up(r.id);
        else {
          const d = files.get(r.id);
          if (d) {
            d.deletedAt = null;
            up(d.folderId);
          }
        }
      }
      write(list);
    },
    async deleteForever(refs) {
      let list = all();
      for (const r of refs) {
        if (r.kind === "file") {
          const d = files.get(r.id);
          if (d) URL.revokeObjectURL(d.url);
          files.delete(r.id);
          demoNotes.delete(r.id);
        } else {
          const ids = tree(list, r.id);
          for (const [k, d] of files) {
            if (!ids.has(d.folderId)) continue;
            URL.revokeObjectURL(d.url);
            files.delete(k);
            demoNotes.delete(k);
          }
          list = list.filter((f) => !ids.has(f.id));
        }
      }
      write(list);
    },
    async emptyTrash() {
      const items = await this.listTrash();
      await this.deleteForever(items);
    },
    async listShares() {
      return demoShares().map(publicPart);
    },
    async checkShare(slug) {
      // Demo links live in this browser only, so every one found here is yours.
      const s = demoShares().find((x) => x.slug === slug);
      if (!s) return { state: "off" };
      const share = publicPart(s);
      return toShareCheck(share, shareState(share), true);
    },
    async createShare(input) {
      const all = demoShares();
      const s: DemoShare = {
        id: crypto.randomUUID(),
        slug: randomSlug(),
        kind: input.kind,
        targetId: input.targetId,
        title: input.title,
        note: input.note,
        color: input.color,
        design: input.design,
        details: input.details,
        ownerName: input.ownerName,
        allowDownload: input.allowDownload,
        hasPin: !!input.pin,
        pin: input.pin,
        expiresAt: expiresFrom(input.expiresIn),
        frozen: false,
        freezeMessage: null,
        revoked: false,
        views: 0,
        createdAt: Date.now(),
      };
      saveDemoShares([s, ...all]);
      return publicPart(s);
    },
    async updateShare(id, p) {
      const all = demoShares();
      const s = all.find((x) => x.id === id && !x.revoked) ?? fail("This card is gone or turned off");
      Object.assign(s, {
        ...("title" in p && { title: p.title }),
        ...("note" in p && { note: p.note ?? null }),
        ...("color" in p && { color: p.color }),
        ...(p.design && { design: p.design, details: p.details ?? {} }),
        ...("ownerName" in p && { ownerName: p.ownerName ?? null }),
        ...("allowDownload" in p && { allowDownload: p.allowDownload }),
        ...("pin" in p && { pin: p.pin ?? null, hasPin: !!p.pin }),
        ...(p.expiresIn && { expiresAt: expiresFrom(p.expiresIn) }),
        ...("frozen" in p && { frozen: p.frozen }),
        ...("freezeMessage" in p && { freezeMessage: p.freezeMessage ?? null }),
      });
      saveDemoShares(all);
      return publicPart(s);
    },
    async revokeShare(id, forever) {
      const all = demoShares();
      saveDemoShares(forever ? all.filter((x) => x.id !== id) : all.map((x) => (x.id === id ? { ...x, revoked: true } : x)));
    },
    async getProfile() {
      try {
        return { ...EMPTY_PROFILE, ...(JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Profile | null) };
      } catch {
        return EMPTY_PROFILE;
      }
    },
    async saveProfile(profile) {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      return profile;
    },
    async getOrders() {
      try {
        const raw: unknown = JSON.parse(localStorage.getItem(ORDER_KEY) ?? "{}");
        if (!raw || typeof raw !== "object") return {};
        const out: Orders = {};
        for (const [k, v] of Object.entries(raw)) {
          const ids = parseOrderIds(v);
          if (isOrderKey(k) && ids) out[k] = ids;
        }
        return out;
      } catch {
        return {};
      }
    },
    async saveOrder(key, ids) {
      const all = await this.getOrders();
      all[key] = ids;
      localStorage.setItem(ORDER_KEY, JSON.stringify(all));
    },
    async listProfileItems() {
      const files = liveFiles();
      return demoItems().map((i) => masked(i, files));
    },
    async saveProfileItem(input, id) {
      const all = demoItems();
      if (!id && all.length >= MAX_ITEMS) throw new Error("Your profile is full");
      const old = id ? all.find((x) => x.id === id) : undefined;
      if (id && !old) throw new Error("Not found");
      const files = liveFiles();
      const itemId = old?.id ?? crypto.randomUUID();
      if (input.secret !== undefined) demoSecrets.set(itemId, input.secret);
      const item: DemoItem = {
        id: itemId,
        section: input.section,
        fields: input.fields,
        expires: input.expires,
        remind: input.remind,
        fileId: input.fileId && files.has(input.fileId) ? input.fileId : null,
        updatedAt: Date.now(),
      };
      let next = old ? all.map((x) => (x.id === id ? item : x)) : [...all, item];
      if (item.section === "phones" && item.fields.main === "yes")
        next = next.map((x) => (x.section === "phones" && x.id !== item.id && x.fields.main ? { ...x, fields: { ...x.fields, main: "" } } : x));
      localStorage.setItem(ITEMS_KEY, JSON.stringify(next));
      return masked(item, files);
    },
    async deleteProfileItem(id) {
      demoSecrets.delete(id);
      localStorage.setItem(ITEMS_KEY, JSON.stringify(demoItems().filter((x) => x.id !== id)));
    },
    async getFileNote(fileId) {
      return demoNotes.get(fileId) ?? null;
    },
    async saveFileNote(fileId, note) {
      if (!files.has(fileId)) throw new Error("Not found");
      const saved = { ...note, updatedAt: Date.now() };
      demoNotes.set(fileId, saved);
      return saved;
    },
    async deleteFileNote(fileId) {
      demoNotes.delete(fileId);
    },
    async searchFiles(q) {
      const list = all();
      const needle = q.toLowerCase();
      return [...files.values()]
        .filter((d) => !d.deletedAt && !gone(list, d.folderId))
        .flatMap((d) => {
          const n = demoNotes.get(d.item.id);
          const hay = n ? [n.title ?? "", n.text, ...n.rest.map((x) => `${x.label} ${x.value}`)].join("\n") : "";
          const inName = d.item.name.toLowerCase().includes(needle);
          if (!inName && !hay.toLowerCase().includes(needle)) return [];
          return [{ ...d.item, folderId: d.folderId, folder: byId(list, d.folderId)?.name ?? "", snippet: inName ? null : snippet(hay, q) }];
        })
        .slice(0, 30);
    },
    async revealProfileItem(id) {
      const i = demoItems().find((x) => x.id === id);
      if (!i) throw new Error("Not found");
      return demoSecrets.get(id) ?? "";
    },
    // Ask Mappe in the demo: the Profile answers work; there is no AI, so files are only found, not read.
    async ask(question, _history, onEvent) {
      const items = await this.listProfileItems();
      const local = profileAnswer(question, items);
      if (local) {
        onEvent({ type: "step", who: "finder", state: "done", text: "Read your Profile, no AI needed" });
        return onEvent({ type: "answer", ...local, sent: null, local: true });
      }
      const list = all();
      const docs = [...files.values()]
        .filter((d) => !d.deletedAt && !gone(list, d.folderId))
        .map((d) => {
          const n = demoNotes.get(d.item.id);
          return { id: d.item.id, name: d.item.name, folder: byId(list, d.folderId)?.name ?? "", folderId: d.folderId, text: n ? [n.title ?? "", n.text].join("\n") : "" };
        });
      const found = findPassages(docs, termsOf(question));
      onEvent({ type: "step", who: "planner", state: "skip", text: "Demo: no Planner" });
      onEvent({ type: "step", who: "finder", state: "done", text: `Searched ${docs.length} files and your Profile, ${found.length} match` });
      onEvent({ type: "step", who: "reader", state: "skip", text: "Demo: no AI" });
      onEvent({
        type: "answer",
        text: found.length
          ? ["The demo has no AI, so it can only point to files. These match:", ...found.map((p, k) => `- **${p.doc.name}** in ${p.doc.folder} [${k + 1}]`)].join("\n")
          : "The demo has no AI, and no file matched. On your own copy of Mappe the Reader answers from your documents.",
        sources: found.map((p, k) => ({ n: k + 1, kind: "file" as const, id: p.doc.id, title: p.doc.name, detail: p.doc.folder, folderId: p.doc.folderId })),
        action: null,
        sent: null,
        local: true,
      });
    },
    async askStatus() {
      return { reader: false, planner: false, used: 0, limit: 250, demo: true };
    },
    async explain() {
      throw new Error("Explained needs your own copy of Mappe with an AI key. The demo has none.");
    },
    async suggestFolder() {
      return null;
    },
    async listReminders() {
      return demoReminders();
    },
    async addReminder(r) {
      const list = demoReminders();
      if (list.length >= 300) throw new Error("You have too many reminders");
      const made = { ...r, id: crypto.randomUUID() };
      localStorage.setItem(REMINDERS_KEY, JSON.stringify([...list, made].sort((a, b) => a.date.localeCompare(b.date))));
      return made;
    },
    async deleteReminder(id) {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(demoReminders().filter((x) => x.id !== id)));
    },
  };
}

/* Demo share cards live in this browser only, so the public page can show them in the same browser. */

export type DemoShare = Share & { pin: string | null };
const SHARES_KEY = "mappe:demo-shares";
const PROFILE_KEY = "mappe:demo-profile";
const ITEMS_KEY = "mappe:demo-profile-items";

type DemoItem = Omit<ProfileItem, "secret" | "hasSecret" | "file"> & { fileId: string | null };
/**
 * Hidden numbers in the demo live in memory only, like demo files: never written to localStorage,
 * so they are gone after a reload. A real copy encrypts them on the server.
 */
const demoSecrets = new Map<string, string>();
/** Text read from demo files: in memory only, like the files themselves. */
const demoNotes = new Map<string, FileNote>();
export function demoItems(): DemoItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(ITEMS_KEY) ?? "[]");
    return Array.isArray(v) ? (v as DemoItem[]) : [];
  } catch {
    return [];
  }
}
function masked(i: DemoItem, files: Map<string, { id: string; name: string; mime: string }>): ProfileItem {
  const f = i.fileId ? files.get(i.fileId) : undefined;
  return {
    id: i.id,
    section: i.section,
    fields: i.fields,
    secret: maskSecret(demoSecrets.get(i.id) ?? ""),
    hasSecret: !!demoSecrets.get(i.id),
    expires: i.expires,
    remind: i.remind,
    file: f ? { id: f.id, name: f.name, mime: f.mime } : null,
    updatedAt: i.updatedAt,
  };
}

export function demoShares(): DemoShare[] {
  try {
    const v = JSON.parse(localStorage.getItem(SHARES_KEY) ?? "[]");
    // Cards made before v1.2 have no design: they keep the bank-card look.
    return Array.isArray(v) ? (v as DemoShare[]).map((x) => ({ ...x, design: x.design ?? "documents", details: x.details ?? {} })) : [];
  } catch {
    return [];
  }
}
export function saveDemoShares(list: DemoShare[]) {
  localStorage.setItem(SHARES_KEY, JSON.stringify(list));
}
export function demoProfile(): Profile {
  try {
    const p = { ...EMPTY_PROFILE, ...(JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Profile | null) };
    return { ...p, show: { ...DEFAULT_SHOW, ...p.show } };
  } catch {
    return EMPTY_PROFILE;
  }
}
const publicPart = (s: DemoShare): Share => {
  const copy: Partial<DemoShare> = { ...s };
  delete copy.pin;
  return copy as Share;
};
const randomSlug = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[b % 62]).join("");

const REMINDERS_KEY = "mappe:demo-reminders";
/** Demo reminders live in this browser only, checked on read. */
function demoReminders(): Reminder[] {
  try {
    const v = JSON.parse(localStorage.getItem(REMINDERS_KEY) ?? "[]") as unknown;
    return Array.isArray(v)
      ? v.filter((r): r is Reminder => !!r && typeof r.id === "string" && typeof r.title === "string" && typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date))
      : [];
  } catch {
    return [];
  }
}
