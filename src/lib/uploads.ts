/** Upload rules shared by the browser and the server. */

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

export const isAllowedType = (mime: string) => mime === "application/pdf" || /^image\/(jpeg|png|webp|heic|heif|gif)$/.test(mime);

export function cleanFileName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const name = v.replace(/[\u0000-\u001f\u007f/\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
  return name || null;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}
