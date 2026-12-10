/**
 * Questions Mappe answers by itself, from the Profile, without any AI: what expires and when.
 * Nothing leaves the server (or, in the demo, the browser) for these.
 */
import { daysUntil, itemTitle, niceDate, sectionOf, type ProfileItem } from "@/lib/profile";
import type { AskAction, AskSource } from "./types";

const EXPIRY = /\b(expir\w*|run(s|ning)? out|valid until|ablauf\w*|läuft|laufen)\b/i;
/** Questions that need the documents themselves, not only dates. */
const DEEPER = /\b(need|bring|how|why|renew\w*|apply|letter|cost|price|documents? for|what do i)\b/i;

export function isProfileQuestion(q: string) {
  return EXPIRY.test(q) && !DEEPER.test(q);
}

/** A date a few weeks before `date`, but never in the past. YYYY-MM-DD. */
function before(date: string, days: number, today: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = Math.max(new Date(y, m - 1, d - days).getTime(), today + 86_400_000);
  const x = new Date(t);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

const span = (days: number) => (days < 0 ? "expired" : days < 62 ? `in ${days} ${days === 1 ? "day" : "days"}` : `in ${Math.round(days / 30.4)} months`);

export function profileAnswer(q: string, items: ProfileItem[], today = Date.now()): { text: string; sources: AskSource[]; action: AskAction | null } | null {
  if (!isProfileQuestion(q)) return null;
  const soon = items
    .filter((i) => i.expires && daysUntil(i.expires, today) <= 366)
    .sort((a, b) => a.expires!.localeCompare(b.expires!));
  const sources: AskSource[] = soon.map((i, k) => ({ n: k + 1, kind: "profile", id: i.id, title: itemTitle(i), detail: sectionOf(i.section)?.name ?? "", section: i.section }));
  if (!soon.length) {
    const any = items.some((i) => i.expires);
    return { text: any ? "Nothing in your Profile expires in the next 12 months." : "No expiry dates are saved in your Profile yet. Add them to IDs, insurance or documents and Mappe will remind you.", sources: [], action: null };
  }
  const lines = soon.map((i, k) => {
    const days = daysUntil(i.expires!, today);
    return `- **${itemTitle(i)}**: ${days < 0 ? `expired on ${niceDate(i.expires!)}` : `${niceDate(i.expires!)}, ${span(days)}`}${i.remind ? "" : ", no reminder"} [${k + 1}]`;
  });
  const n = soon.filter((i) => daysUntil(i.expires!, today) >= 0).length;
  const head = n === soon.length ? `${n === 1 ? "One thing expires" : `${n} things expire`} in the next 12 months:` : "From your Profile:";
  const quiet = soon.find((i) => !i.remind && daysUntil(i.expires!, today) > 0);
  const action: AskAction | null = quiet ? { kind: "reminder", title: `${itemTitle(quiet)} expires on ${niceDate(quiet.expires!)}`, date: before(quiet.expires!, 30, today), fileId: quiet.file?.id ?? null } : null;
  return { text: [head, ...lines].join("\n"), sources, action };
}
