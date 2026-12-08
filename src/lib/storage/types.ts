import type { Folder } from "@/lib/folders";

/**
 * Where folders and files are kept. The UI only talks to this interface, so
 * Google Drive, OneDrive or Dropbox can be plugged in without touching components.
 */
export interface FolderStore {
  readonly kind: "demo" | "google-drive";
  list(): Promise<Folder[]>;
  upsert(folder: Folder): Promise<void>;
  remove(id: string): Promise<void>;
  /** Adds files to a folder and returns the folder's new file count. */
  addFiles(id: string, files: File[]): Promise<number>;
}
