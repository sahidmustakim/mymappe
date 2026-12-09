import type { FileItem } from "@/lib/folders";

/**
 * What Smart scan keeps about one file: the text that was read, and details that did not go
 * into the Profile ("Also on this document"). Sealed on the server like profile items.
 */
export type FileNote = {
  /** "Passport", "Tax ID letter"; null when nothing was recognised. */
  title: string | null;
  text: string;
  rest: { label: string; value: string }[];
  updatedAt: number;
};

/** A file whose name or text matches a search, with where it lives. */
export type FoundFile = FileItem & { folderId: string; folder: string; snippet: string | null };

export const MAX_NOTE_TEXT = 20_000;
const MAX_REST = 30;

const str = (v: unknown, n: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, n) : "";

export function parseNote(b: unknown): Omit<FileNote, "updatedAt"> | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const text = str(o.text, MAX_NOTE_TEXT);
  const rest = (Array.isArray(o.rest) ? o.rest : [])
    .slice(0, MAX_REST)
    .map((r) => ({ label: str((r as Record<string, unknown>)?.label, 60), value: str((r as Record<string, unknown>)?.value, 200) }))
    .filter((r) => r.label && r.value);
  const title = str(o.title, 60) || null;
  if (!text && !rest.length) return null;
  return { title, text, rest };
}

/** A short piece of text around the first match, for search results. */
export function snippet(text: string, q: string, width = 70): string | null {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return null;
  const start = Math.max(0, i - Math.floor((width - q.length) / 2));
  const piece = text.slice(start, start + width).replace(/\s+/g, " ").trim();
  return (start > 0 ? "…" : "") + piece + (start + width < text.length ? "…" : "");
}
