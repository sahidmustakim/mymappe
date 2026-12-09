/**
 * Your own order for a list (folders, files, pinned, profile items, shares).
 * Saved as a list of ids per key. Items not in the list yet (new ones) come first,
 * in the list's usual order; ids that no longer exist are ignored.
 */
export type Orders = Record<string, string[]>;

export const MAX_ORDER_IDS = 2000;
const KEY = /^[a-z][a-z-]{0,30}(:[0-9a-z-]{1,64})?$/;
const ID = /^[0-9A-Za-z_-]{1,64}$/;

export const isOrderKey = (k: unknown): k is string => typeof k === "string" && KEY.test(k);

/** Checked ids for a save, or null when the input is not a list of ids. */
export function parseOrderIds(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > MAX_ORDER_IDS) return null;
  if (!v.every((x) => typeof x === "string" && ID.test(x))) return null;
  return [...new Set(v as string[])];
}

/** The items in your order. */
export function applyOrder<T>(items: T[], ids: string[] | undefined, idOf: (t: T) => string): T[] {
  if (!ids?.length) return items;
  const rank = new Map(ids.map((id, i) => [id, i]));
  const fresh = items.filter((t) => !rank.has(idOf(t)));
  const known = items.filter((t) => rank.has(idOf(t))).sort((a, b) => rank.get(idOf(a))! - rank.get(idOf(b))!);
  return [...fresh, ...known];
}

/**
 * A new full order after a part of the list was rearranged (a filtered view, for example):
 * the moved ids take the places the part had in the full list, the rest stay put.
 */
export function mergeOrder(full: string[], part: string[]): string[] {
  const inPart = new Set(part);
  const out = [...full];
  let k = 0;
  for (let i = 0; i < out.length; i++) if (inPart.has(out[i])) out[i] = part[k++];
  return out;
}

/** Moves one id by delta places (keyboard arranging). */
export function moveBy(ids: string[], id: string, delta: number): string[] {
  const i = ids.indexOf(id);
  const j = Math.max(0, Math.min(ids.length - 1, i + delta));
  if (i < 0 || i === j) return ids;
  const out = [...ids];
  out.splice(j, 0, out.splice(i, 1)[0]);
  return out;
}
