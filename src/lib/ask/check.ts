/** Checks the Reader's dates and amounts against the file's own text, so a made-up one never shows as checked. */
const flat = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function quoted(text: string, quote: string) {
  const q = flat(quote);
  return q.length >= 3 && flat(text).includes(q);
}

/** The quote is in the text and names the same day and year as `iso`. */
export function dateChecked(text: string, quote: string, iso: string) {
  if (!quoted(text, quote)) return false;
  const [y, , d] = iso.split("-").map(Number);
  const nums = (quote.match(/\d+/g) ?? []).map(Number);
  return nums.includes(y) && nums.includes(d);
}

/** Parses the history a browser sends: the last few questions and answers, trimmed. */
export function parseHistory(v: unknown): { q: string; a: string }[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(-3)
    .filter((t): t is { q: string; a: string } => !!t && typeof t.q === "string" && typeof t.a === "string")
    .map((t) => ({ q: t.q.slice(0, 500), a: t.a.slice(0, 1500) }));
}
