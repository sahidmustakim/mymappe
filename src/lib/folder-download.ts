import type { FolderStore } from "@/lib/storage/types";
import { pathOf, subtree, type InvFile } from "@/lib/inventory";
import { formatBytes } from "@/lib/uploads";
import { ZIP_LIMIT, makeZip, uniquePath, type ZipEntry } from "@/lib/zip";

export type DownloadResult = { files: number; failed: number; bytes: number; name: string };

/** Hands a file to the browser to save. Works on desktop, iPhone Safari and Android Chrome. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Some phones read the file after the click returns, so the address stays alive for a while.
  window.setTimeout(() => URL.revokeObjectURL(url), 120_000);
}

/** Runs fn over items, n at a time, in order of the items. */
async function pool<T>(items: T[], n: number, fn: (t: T, i: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      for (let i = next++; i < items.length; i = next++) await fn(items[i], i);
    }),
  );
}

/**
 * The folder and everything inside it as one ZIP, with the subfolders kept.
 * Files come through Mappe's own server, so nothing about them goes anywhere else.
 */
export async function downloadFolder(store: FolderStore, folderId: string, onStatus: (msg: string) => void): Promise<DownloadResult> {
  const inv = await store.inventory();
  const root = inv.folders.find((f) => f.id === folderId);
  if (!root) throw new Error("This folder no longer exists");
  const ids = subtree(inv, folderId);
  const skip = pathOf(inv, root.parentId).length;
  const files = inv.files.filter((f) => ids.has(f.folderId));
  if (!files.length) throw new Error(`${root.name} has no files to download`);
  const bytes = files.reduce((a, f) => a + f.size, 0);
  if (bytes > ZIP_LIMIT) throw new Error(`${root.name} is ${formatBytes(bytes)}. Download its folders one at a time.`);

  const taken = new Set<string>();
  const named = files
    .map((f) => ({ f, dir: pathOf(inv, f.folderId).slice(skip).map(safe).join("/") }))
    .sort((a, b) => (a.dir + "/" + a.f.name).localeCompare(b.dir + "/" + b.f.name))
    .map(({ f, dir }) => ({ f, path: uniquePath(`${dir}/${safe(f.name)}`, taken) }));

  const entries: (ZipEntry | null)[] = new Array(named.length).fill(null);
  let done = 0;
  let failed = 0;
  await pool(named, 3, async ({ f, path }: { f: InvFile; path: string }, i) => {
    try {
      const res = await fetch(store.fileUrl(f), { credentials: "same-origin" });
      if (!res.ok) throw new Error();
      entries[i] = { path, data: new Uint8Array(await res.arrayBuffer()), date: new Date(f.createdAt) };
    } catch {
      failed++;
    }
    done++;
    onStatus(`Getting ${done} of ${named.length} from ${root.name}`);
  });
  const got = entries.filter((e): e is ZipEntry => !!e);
  if (!got.length) throw new Error("Could not get the files. Try again.");
  onStatus("Making the ZIP");
  const name = `${safe(root.name)}.zip`;
  saveBlob(makeZip(got), name);
  return { files: got.length, failed, bytes: got.reduce((a, e) => a + e.data.length, 0), name };
}

/** Names that work on Windows, macOS, iOS and Android. */
function safe(name: string) {
  return name.replace(/[\u0000-\u001f<>:"/\\|?*]/g, "_").replace(/[. ]+$/, "") || "file";
}
