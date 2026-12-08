import type { Folder } from "@/lib/folders";

export type UploadOptions = {
  /** Photos from the camera are turned into a compact PDF unless keepOriginal is set. */
  scan?: boolean;
  keepOriginal?: boolean;
  onProgress?: (done: number, total: number) => void;
};

export type UploadResult = { files: number; saved: number; failed: number; note?: string };

/**
 * Where folders live. The demo store keeps them in this browser;
 * the Google Drive store talks to the server, which keeps Drive and the database in step.
 */
export interface FolderStore {
  readonly kind: "demo" | "google-drive";
  list(): Promise<Folder[]>;
  upsert(folder: Folder): Promise<void>;
  remove(id: string): Promise<void>;
  addFiles(id: string, files: File[], options?: UploadOptions): Promise<UploadResult>;
}
