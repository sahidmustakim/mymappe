/** The Finder: picks the few passages of your files that answer a question. No AI. */

export type Doc = { id: string; name: string; folder: string; folderId?: string; text: string };
export type Passage = { doc: Doc; text: string; score: number };

const STOP = new Set(
  "the a an and or of to in on for is are was were be my me i you your do does did what when where which who how why can could should would will this that these those with from at by it its as about any all have has had there their them they we our us not no yes please mappe der die das und oder ein eine ist sind war mein meine was wann wo wie warum für mit von bei zu im am den dem des".split(" "),
);

/** Words worth searching for, from a question or from the Planner's terms. */
export function termsOf(text: string): string[] {
  const words = text.toLowerCase().normalize("NFC").match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu) ?? [];
  return [...new Set(words.filter((w) => !STOP.has(w)))].slice(0, 24);
}

const WINDOW = 1800;

/** The best window of a text for these terms, and how well it matches. */
function best(text: string, terms: string[]): { text: string; score: number } {
  const low = text.toLowerCase();
  let score = 0;
  const hits: number[] = [];
  for (const t of terms) {
    let i = low.indexOf(t);
    let n = 0;
    while (i >= 0 && n < 20) {
      hits.push(i);
      n++;
      i = low.indexOf(t, i + t.length);
    }
    if (n) score += 1 + Math.log(n);
  }
  if (!score) return { text: "", score: 0 };
  if (text.length <= WINDOW) return { text, score };
  hits.sort((a, b) => a - b);
  // The window that holds the most hits.
  let start = 0;
  let most = 0;
  for (const h of hits) {
    const from = Math.max(0, h - 300);
    const count = hits.filter((x) => x >= from && x < from + WINDOW).length;
    if (count > most) {
      most = count;
      start = from;
    }
  }
  return { text: (start ? "…" : "") + text.slice(start, start + WINDOW) + (start + WINDOW < text.length ? "…" : ""), score };
}

/** Up to `max` passages, best first. File names count double. */
export function findPassages(docs: Doc[], terms: string[], max = 4): Passage[] {
  if (!terms.length) return [];
  return docs
    .map((doc) => {
      const b = best(doc.text, terms);
      const name = doc.name.toLowerCase();
      const inName = terms.filter((t) => name.includes(t)).length * 2;
      return { doc, text: b.text || doc.text.slice(0, WINDOW), score: b.score + inName };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max);
}

const DE = new Set("ich mein meine meinen meinem mich mir wann was wie wo warum welche welcher welches ist sind habe hat der die das den dem und oder nicht bis zum zur für mit von bitte muss kann gibt noch schon".split(" "));
const EN = new Set("i my me mine when what how where why which is are do does did have has the and or not until for with from please must can there any".split(" "));

/** The language to answer in: German when the question reads as German, otherwise English. */
export function languageOf(q: string): "German" | "English" {
  const words = q.toLowerCase().match(/[\p{L}]+/gu) ?? [];
  let de = /[äöüß]/i.test(q) ? 2 : 0;
  let en = 0;
  for (const w of words) {
    if (DE.has(w)) de++;
    if (EN.has(w)) en++;
  }
  return de > en ? "German" : "English";
}
