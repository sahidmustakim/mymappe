import type { AskEvent, AskStatus, AskTurn, Explanation, Reminder } from "@/lib/ask/types";
import type { FileItem, Folder, FolderContents, TrashItem } from "@/lib/folders";
import type { Profile, Share, ShareCheck, ShareInput, SharePatch } from "@/lib/shares";
import type { ProfileItem, ProfileItemInput } from "@/lib/profile";
import type { FileNote, FoundFile } from "@/lib/smart/notes";
import type { Orders } from "@/lib/order";
import type { LetterGuess } from "@/lib/smart/letter";
import type { Inventory } from "@/lib/inventory";

export type TrashRef = Pick<TrashItem, "kind" | "id">;

export type UploadOptions = {
  /** Photos from the camera are turned into a compact PDF unless keepOriginal is set. */
  scan?: boolean;
  keepOriginal?: boolean;
  onProgress?: (done: number, total: number) => void;
};

/** skipped: files left out because the folder already had them, or they were picked twice. */
export type UploadResult = { files: number; saved: number; failed: number; skipped?: number; added: FileItem[]; note?: string };

/**
 * Where folders live. The demo store keeps them in this browser;
 * the Google Drive store talks to the server, which keeps Drive and the database in step.
 */
export interface FolderStore {
  readonly kind: "demo" | "google-drive";
  /** Folders on the home screen. */
  list(): Promise<Folder[]>;
  /** An open folder with its path, subfolders and files. */
  open(id: string): Promise<FolderContents>;
  upsert(folder: Folder): Promise<void>;
  remove(id: string): Promise<void>;
  /** The folder with this name inside parentId (null: home), created if missing. */
  ensureFolder(parentId: string | null, name: string, color: string): Promise<Folder>;
  addFiles(id: string, files: File[], options?: UploadOptions): Promise<UploadResult>;
  renameFile(id: string, name: string): Promise<FileItem>;
  moveFile(id: string, folderId: string): Promise<FileItem>;
  removeFile(id: string): Promise<void>;
  restoreFile(id: string): Promise<void>;
  /** Every folder and file outside the Trash, flat: for Stats and folder downloads. */
  inventory(): Promise<Inventory>;
  /** Address to show or download the file. */
  fileUrl(file: FileItem, download?: boolean): string;
  /** large: a bigger preview, for holding a file to look at it. */
  thumbUrl(file: FileItem, large?: boolean): string | null;
  /** Address that opens the file in Google Drive, if it lives there. */
  driveUrl(file: FileItem): string | null;
  /** Deleted files and folders, newest first. */
  listTrash(): Promise<TrashItem[]>;
  restore(items: TrashRef[]): Promise<void>;
  /** Permanent: frees the storage and cannot be undone. */
  deleteForever(items: TrashRef[]): Promise<void>;
  emptyTrash(): Promise<void>;
  /** Share cards: links and QR codes for files, folders and the profile card. */
  listShares(): Promise<Share[]>;
  /** For the QR scanner: is this share link live, and whose is it? */
  checkShare(slug: string): Promise<ShareCheck>;
  createShare(input: ShareInput): Promise<Share>;
  updateShare(id: string, patch: SharePatch): Promise<Share>;
  /** Turns the link off for good. forever also removes it from the list. */
  revokeShare(id: string, forever?: boolean): Promise<void>;
  getProfile(): Promise<Profile>;
  saveProfile(profile: Profile): Promise<Profile>;
  /** The private profile: phones, IDs, insurance, bank, education, work. Secrets come masked. */
  listProfileItems(): Promise<ProfileItem[]>;
  /** Creates the item, or updates it when id is given. */
  saveProfileItem(input: ProfileItemInput, id?: string): Promise<ProfileItem>;
  deleteProfileItem(id: string): Promise<void>;
  /** The full hidden number, fetched only when you tap the eye. */
  revealProfileItem(id: string): Promise<string>;
  /** Smart scan: the text read from a file and its other details. Null when it was never read. */
  getFileNote(fileId: string): Promise<FileNote | null>;
  saveFileNote(fileId: string, note: Omit<FileNote, "updatedAt">): Promise<FileNote>;
  /** Forgets the text; the file stays. */
  deleteFileNote(fileId: string): Promise<void>;
  /** Files whose name or read text contains q. */
  searchFiles(q: string): Promise<FoundFile[]>;
  /** Your own order of lists, by key (home, pinned, folders:<id>, files:<id>, profile:<section>, shares). */
  getOrders(): Promise<Orders>;
  saveOrder(key: string, ids: string[]): Promise<void>;
  /** v1.0 Ask Mappe: one question, each step of the team reported through onEvent. */
  ask(question: string, history: AskTurn[], onEvent: (e: AskEvent) => void): Promise<void>;
  askStatus(): Promise<AskStatus>;
  /** A read file explained in plain words. */
  explain(fileId: string): Promise<Explanation>;
  /** Sort a letter: asks the AI which of these folders fits the masked text. Null when there is no AI to ask. */
  suggestFolder(maskedText: string, folders: string[]): Promise<LetterGuess | null>;
  listReminders(): Promise<Reminder[]>;
  addReminder(r: Omit<Reminder, "id">): Promise<Reminder>;
  deleteReminder(id: string): Promise<void>;
}
