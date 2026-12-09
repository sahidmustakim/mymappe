/** Upload rules shared by the browser and the server. Any kind of file can be stored. */

export const MAX_UPLOAD_BYTES = 1024 ** 3;
export const MAX_UPLOAD_LABEL = "1 GB";

/** A well-formed MIME type such as "text/csv". Files without one are stored as application/octet-stream. */
export const isValidMime = (m: unknown): m is string => typeof m === "string" && m.length <= 127 && /^[\w.+-]+\/[\w.+-]+$/.test(m);

export const mimeOf = (f: { type: string }) => (isValidMime(f.type) ? f.type : "application/octet-stream");

const TEXT = /^(text\/(plain|csv|markdown|tab-separated-values)|application\/json)$/;
const INLINE = /^(application\/pdf|image\/(jpeg|png|webp|gif|heic|heif|avif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|aac|wav|x-wav|ogg|webm|flac))$/;

/**
 * How a file may be shown inside Mappe, or null if it must be downloaded.
 * Text is always sent as plain text and never as HTML or SVG, so a stored file can never run as a web page.
 */
export function inlineType(mime: string): string | null {
  if (TEXT.test(mime)) return "text/plain; charset=utf-8";
  return INLINE.test(mime) ? mime : null;
}

export type FileKind = "pdf" | "image" | "video" | "audio" | "text" | "other";

export function fileKind(mime: string): FileKind {
  if (mime === "application/pdf") return "pdf";
  if (TEXT.test(mime)) return "text";
  if (!INLINE.test(mime)) return "other";
  return mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "audio";
}

export function cleanFileName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const name = v.replace(/[\u0000-\u001f\u007f/\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
  return name || null;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
/** A file's date for lists. Lives here, not in a client component, so server pages can use it too. */
export const fileDate = (t: number) => day.format(t);
