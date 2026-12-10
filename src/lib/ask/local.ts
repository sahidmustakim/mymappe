/**
 * Questions Mappe answers by itself, from the Profile, without any AI: what expires and when.
 * Nothing leaves the server (or, in the demo, the browser) for these.
 */
import { daysUntil, itemTitle, niceDate, sectionOf, type ProfileItem } from "@/lib/profile";
import type { AskAction, AskSource } from "./types";
import { languageOf } from "./find";

const EXPIRY = /\b(expir\w*|run(s|ning)? out|valid until|ablauf\w*|läuft|laufen)\b/i;
/** Questions that need the documents themselves, not only dates. */
const DEEPER = /\b(need|bring|how|why|renew\w*|apply|letter|cost|price|documents? for|what do i)\b/i;
/** The same in German. Written without \b, which does not see umlauts as letters. */
const DEEPER_DE = /(^|[^\p{L}])(muss|müssen|brauch\w*|wie|warum|tun|mitbring\w*|verlänger\w*|beantrag\w*|kost\w*|unterlagen|brief)(?![\p{L}])/iu;

export function isProfileQuestion(q: string) {
  return EXPIRY.test(q) && !DEEPER.test(q) && !DEEPER_DE.test(q);
}

/** A date a few weeks before `date`, but never in the past. YYYY-MM-DD. */
function before(date: string, days: number, today: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = Math.max(new Date(y, m - 1, d - days).getTime(), today + 86_400_000);
  const x = new Date(t);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

type Lang = "German" | "English";
const span = (days: number, de: boolean) =>
  de
    ? days < 62 ? `in ${days} ${days === 1 ? "Tag" : "Tagen"}` : `in ${Math.round(days / 30.4)} Monaten`
    : days < 62 ? `in ${days} ${days === 1 ? "day" : "days"}` : `in ${Math.round(days / 30.4)} months`;
const dateIn = (date: string, lang: Lang) => {
  if (lang === "English") return niceDate(date);
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
};

export function profileAnswer(q: string, items: ProfileItem[], today = Date.now()): { text: string; sources: AskSource[]; action: AskAction | null } | null {
  if (!isProfileQuestion(q)) return null;
  const soon = items
    .filter((i) => i.expires && daysUntil(i.expires, today) <= 366)
    .sort((a, b) => a.expires!.localeCompare(b.expires!));
  const sources: AskSource[] = soon.map((i, k) => ({ n: k + 1, kind: "profile", id: i.id, title: itemTitle(i), detail: sectionOf(i.section)?.name ?? "", section: i.section }));
  const lang: Lang = languageOf(q);
  const de = lang === "German";
  if (!soon.length) {
    const any = items.some((i) => i.expires);
    const text = de
      ? any ? "In den nächsten 12 Monaten läuft in deinem Profil nichts ab." : "In deinem Profil sind noch keine Ablaufdaten gespeichert. Trage sie bei Ausweisen, Versicherungen oder Dokumenten ein, dann erinnert dich Mappe."
      : any ? "Nothing in your Profile expires in the next 12 months." : "No expiry dates are saved in your Profile yet. Add them to IDs, insurance or documents and Mappe will remind you.";
    return { text, sources: [], action: null };
  }
  const lines = soon.map((i, k) => {
    const days = daysUntil(i.expires!, today);
    const when = days < 0 ? (de ? `abgelaufen am ${dateIn(i.expires!, lang)}` : `expired on ${dateIn(i.expires!, lang)}`) : `${dateIn(i.expires!, lang)}, ${span(days, de)}`;
    return `- **${itemTitle(i)}**: ${when}${i.remind ? "" : de ? ", keine Erinnerung" : ", no reminder"} [${k + 1}]`;
  });
  const n = soon.filter((i) => daysUntil(i.expires!, today) >= 0).length;
  const head =
    n === soon.length
      ? de ? `In den nächsten 12 Monaten ${n === 1 ? "läuft 1 Sache" : `laufen ${n} Sachen`} ab:` : `${n === 1 ? "One thing expires" : `${n} things expire`} in the next 12 months:`
      : de ? "Aus deinem Profil:" : "From your Profile:";
  const quiet = soon.find((i) => !i.remind && daysUntil(i.expires!, today) > 0);
  const action: AskAction | null = quiet
    ? { kind: "reminder", title: de ? `${itemTitle(quiet)} läuft am ${dateIn(quiet.expires!, lang)} ab` : `${itemTitle(quiet)} expires on ${niceDate(quiet.expires!)}`, date: before(quiet.expires!, 30, today), fileId: quiet.file?.id ?? null }
    : null;
  return { text: [head, ...lines].join("\n"), sources, action };
}
