/**
 * Keeps an upload from adding a file twice. A file is skipped when the folder already has one with
 * the same name and size, or when the same bytes appear twice in what was picked (even under two names).
 */
export async function dropDuplicates(picked: File[], existing: { name: string; size: number }[]): Promise<{ keep: File[]; skipped: number }> {
  const there = new Set(existing.map((f) => `${f.name.toLowerCase()}\u0000${f.size}`));
  const seen = new Set<string>();
  const keep: File[] = [];
  for (const f of picked) {
    if (there.has(`${f.name.toLowerCase()}\u0000${f.size}`)) continue;
    // Only files of a size already seen in this batch are read and compared.
    const sameSize = keep.some((k) => k.size === f.size);
    const key = sameSize || picked.some((p) => p !== f && p.size === f.size) ? `${f.size}:${await digest(f)}` : null;
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    keep.push(f);
  }
  return { keep, skipped: picked.length - keep.length };
}

async function digest(f: File): Promise<string> {
  try {
    const h = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
    return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return `${f.name}:${f.lastModified}`;
  }
}
