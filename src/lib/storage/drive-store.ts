import type { FileItem, Folder, FolderContents, TrashItem } from "@/lib/folders";
import { scanToPdf } from "@/lib/scan";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL, formatBytes, mimeOf } from "@/lib/uploads";
import type { Profile, Share, ShareCheck } from "@/lib/shares";
import type { ProfileItem } from "@/lib/profile";
import type { FileNote, FoundFile } from "@/lib/smart/notes";
import type { Orders } from "@/lib/order";
import type { AskEvent, AskStatus, Explanation, Reminder } from "@/lib/ask/types";
import type { Inventory } from "@/lib/inventory";
import { dropDuplicates } from "@/lib/dedupe";
import type { LetterGuess } from "@/lib/smart/letter";
import type { FolderStore, UploadResult } from "./types";

export class StoreError extends Error {}

/** Sends the browser to sign in again when the session or Google access has ended. */
function signedOut(): never {
  // A full page load on purpose: it drops all in-memory state of the signed-out session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/signin?error=session");
  throw new StoreError("Signed out");
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...init.headers },
    credentials: "same-origin",
    cache: "no-store",
  });
  if (res.status === 401) signedOut();
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new StoreError((body as { error?: string } | null)?.error ?? "Something went wrong");
  return body as T;
}

/** Folders and files in the signed-in user's Google Drive, through Mappe's server. */
export function createDriveStore(): FolderStore {
  return {
    kind: "google-drive",
    async list() {
      return (await api<{ folders: Folder[] }>("/api/folders")).folders;
    },
    open(id) {
      return api<FolderContents>(`/api/folders/${id}`);
    },
    async upsert(folder) {
      await api(`/api/folders/${folder.id}`, { method: "PUT", body: JSON.stringify(folder) });
    },
    async remove(id) {
      await api(`/api/folders/${id}`, { method: "DELETE" });
    },
    async ensureFolder(parentId, name, color) {
      return (await api<{ folder: Folder }>("/api/folders", { method: "POST", body: JSON.stringify({ parentId, name, color }) })).folder;
    },
    async addFiles(id, files, options = {}): Promise<UploadResult> {
      let count = 0;
      let saved = 0;
      let failed = 0;
      let before = 0;
      let after = 0;
      const added: FileItem[] = [];
      // Scans are turned into new PDFs, so only plain uploads are checked against what is there.
      let skipped = 0;
      if (!options.scan || options.keepOriginal) {
        const there = await api<FolderContents>(`/api/folders/${id}`).then((c) => c.files, () => []);
        ({ keep: files, skipped } = await dropDuplicates(files, there));
        count = there.length;
      }
      for (const [i, original] of files.entries()) {
        options.onProgress?.(i, files.length);
        try {
          let file = original;
          if (options.scan && !options.keepOriginal) {
            const r = await scanToPdf(original);
            file = r.file;
            if (r.converted) {
              before += r.before;
              after += r.after;
            }
          }
          const mime = mimeOf(file);
          if (file.size > MAX_UPLOAD_BYTES) throw new StoreError(`Files can be up to ${MAX_UPLOAD_LABEL}`);

          const { url } = await api<{ url: string }>(`/api/folders/${id}/uploads`, {
            method: "POST",
            body: JSON.stringify({ name: file.name, mime, size: file.size }),
          });
          // The file goes straight from this browser to Google Drive.
          const put = await fetch(url, { method: "PUT", headers: { "content-type": mime }, body: file });
          if (!put.ok) throw new StoreError("Google Drive did not accept the file");
          const created = (await put.json()) as { id: string };
          const r = await api<{ files: number; file: FileItem | null }>(`/api/folders/${id}/files`, {
            method: "POST",
            body: JSON.stringify({ driveId: created.id }),
          });
          count = r.files;
          if (r.file) added.push(r.file);
          saved++;
        } catch (e) {
          if (e instanceof StoreError && e.message === "Signed out") throw e;
          failed++;
        }
      }
      options.onProgress?.(files.length, files.length);
      const note = before > after ? `scan ${formatBytes(before)} → ${formatBytes(after)}` : undefined;
      return { files: count, saved, failed, skipped, added, note };
    },
    async renameFile(id, name) {
      return (await api<{ file: FileItem }>(`/api/files/${id}`, { method: "PATCH", body: JSON.stringify({ name }) })).file;
    },
    async moveFile(id, folderId) {
      return (await api<{ file: FileItem }>(`/api/files/${id}`, { method: "PATCH", body: JSON.stringify({ folderId }) })).file;
    },
    async removeFile(id) {
      await api(`/api/files/${id}`, { method: "DELETE" });
    },
    async restoreFile(id) {
      await api(`/api/files/${id}`, { method: "PATCH", body: JSON.stringify({ restore: true }) });
    },
    inventory() {
      return api<Inventory>("/api/inventory");
    },
    fileUrl(file, download) {
      return `/api/files/${file.id}/content${download ? "?download=1" : ""}`;
    },
    thumbUrl(file, large) {
      return `/api/files/${file.id}/thumb${large ? "?s=1200" : ""}`;
    },
    driveUrl(file) {
      return `/api/files/${file.id}/drive`;
    },
    async listTrash() {
      return (await api<{ items: TrashItem[] }>("/api/trash")).items;
    },
    async restore(items) {
      await api("/api/trash", { method: "POST", body: JSON.stringify({ action: "restore", items }) });
    },
    async deleteForever(items) {
      await api("/api/trash", { method: "POST", body: JSON.stringify({ action: "delete", items }) });
    },
    async emptyTrash() {
      await api("/api/trash", { method: "DELETE" });
    },
    async listShares() {
      return (await api<{ shares: Share[] }>("/api/shares")).shares;
    },
    async checkShare(slug) {
      return (await api<{ check: ShareCheck }>(`/api/shares/check?slug=${encodeURIComponent(slug)}`)).check;
    },
    async createShare(input) {
      return (await api<{ share: Share }>("/api/shares", { method: "POST", body: JSON.stringify(input) })).share;
    },
    async updateShare(id, patch) {
      return (await api<{ share: Share }>(`/api/shares/${id}`, { method: "PATCH", body: JSON.stringify(patch) })).share;
    },
    async revokeShare(id, forever) {
      await api(`/api/shares/${id}${forever ? "?forever=1" : ""}`, { method: "DELETE" });
    },
    async getProfile() {
      return (await api<{ profile: Profile }>("/api/profile")).profile;
    },
    async saveProfile(profile) {
      return (await api<{ profile: Profile }>("/api/profile", { method: "PUT", body: JSON.stringify(profile) })).profile;
    },
    async getOrders() {
      return (await api<{ orders: Orders }>("/api/orders")).orders;
    },
    async saveOrder(key, ids) {
      await api("/api/orders", { method: "PUT", body: JSON.stringify({ key, ids }) });
    },
    async listProfileItems() {
      return (await api<{ items: ProfileItem[] }>("/api/profile/items")).items;
    },
    async saveProfileItem(input, id) {
      const path = id ? `/api/profile/items/${id}` : "/api/profile/items";
      return (await api<{ item: ProfileItem }>(path, { method: id ? "PUT" : "POST", body: JSON.stringify(input) })).item;
    },
    async deleteProfileItem(id) {
      await api(`/api/profile/items/${id}`, { method: "DELETE" });
    },
    async getFileNote(fileId) {
      return (await api<{ note: FileNote | null }>(`/api/files/${fileId}/note`)).note;
    },
    async saveFileNote(fileId, note) {
      return (await api<{ note: FileNote }>(`/api/files/${fileId}/note`, { method: "PUT", body: JSON.stringify(note) })).note;
    },
    async deleteFileNote(fileId) {
      await api(`/api/files/${fileId}/note`, { method: "DELETE" });
    },
    async searchFiles(q) {
      return (await api<{ files: FoundFile[] }>(`/api/search?q=${encodeURIComponent(q)}`)).files;
    },
    async revealProfileItem(id) {
      return (await api<{ secret: string }>(`/api/profile/items/${id}/reveal`, { method: "POST" })).secret;
    },
    async ask(question, history, onEvent) {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ question, history }),
      });
      if (res.status === 401) signedOut();
      if (!res.ok || !res.body) {
        const b = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new StoreError(b?.error ?? "Something went wrong");
      }
      // One JSON event per line, as the team works.
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (value) buf += value;
        let nl = buf.indexOf("\n");
        while (nl >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (line) onEvent(JSON.parse(line) as AskEvent);
          nl = buf.indexOf("\n");
        }
        if (done) break;
      }
    },
    async askStatus() {
      return api<AskStatus>("/api/ask/status");
    },
    async explain(fileId) {
      return api<Explanation>("/api/ask/explain", { method: "POST", body: JSON.stringify({ fileId }) });
    },
    async suggestFolder(text, folders) {
      return (await api<{ guess: LetterGuess }>("/api/letter", { method: "POST", body: JSON.stringify({ text, folders }) })).guess;
    },
    async listReminders() {
      return (await api<{ reminders: Reminder[] }>("/api/reminders")).reminders;
    },
    async addReminder(r) {
      return (await api<{ reminder: Reminder }>("/api/reminders", { method: "POST", body: JSON.stringify(r) })).reminder;
    },
    async deleteReminder(id) {
      await api(`/api/reminders/${id}`, { method: "DELETE" });
    },
  };
}
