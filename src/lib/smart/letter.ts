/**
 * Sort a letter: which folder a letter belongs in. The AI's answer is checked here before it is used,
 * and the same question can be answered on the device alone, by the words official letters use.
 */

/** Only the start of a letter is needed to see what it is. */
export const MAX_LETTER_TEXT = 5000;
export const MAX_LETTER_FOLDERS = 100;
const MAX_FOLDER_NAME = 40;

/** folder: a position in the list of names that was asked about. Both null: no idea. */
export type LetterGuess = { folder: number | null; newName: string | null; what: string | null };

/** Lower case, without umlauts, so a misread ä still matches. */
const plain = (s: string) =>
  s.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

type Topic = { name: string; folders: string[]; strong: string[]; weak: string[] };

// folders: how people name a folder for it. strong: enough on its own. weak: only counts with others.
const TOPICS: Topic[] = [
  { name: "Letters & fines", folders: ["fine", "fines", "bussgeld", "mahnung", "letters"], strong: ["bussgeld", "verwarnungsgeld", "ordnungswidrigkeit", "mahnbescheid", "inkasso", "vollstreckung", "letzte mahnung"], weak: ["mahnung", "zahlungserinnerung", "ordnungsamt", "aktenzeichen"] },
  { name: "Residence", folders: ["residence", "aufenthalt", "visa", "visum", "immigration"], strong: ["aufenthaltstitel", "aufenthaltserlaubnis", "auslanderbehorde", "fiktionsbescheinigung", "niederlassungserlaubnis", "einburgerung", "residence permit"], weak: ["visum", "visa", "auslanderamt"] },
  { name: "Identity", folders: ["identity", "id", "ids", "ausweis", "passport"], strong: ["reisepass", "personalausweis", "geburtsurkunde", "meldebescheinigung", "wohnungsgeberbestatigung"], weak: ["passport", "burgerburo", "burgeramt"] },
  { name: "Tax", folders: ["tax", "taxes", "steuer", "steuern"], strong: ["finanzamt", "steuerbescheid", "einkommensteuer", "lohnsteuerbescheinigung", "steuererklarung", "bundeszentralamt fur steuern"], weak: ["steuernummer", "elster"] },
  { name: "Health", folders: ["health", "gesundheit", "medical", "krankenkasse", "doctor"], strong: ["krankenkasse", "krankenversicherung", "techniker krankenkasse", "gesundheitskarte", "krankenhaus", "arztbrief", "health insurance"], weak: ["barmer", "aok", "patient", "befund", "praxis", "klinik", "diagnose"] },
  { name: "Insurance", folders: ["insurance", "versicherung", "versicherungen"], strong: ["haftpflicht", "versicherungsschein", "hausratversicherung", "rechtsschutz", "unfallversicherung"], weak: ["versicherungsnummer", "versicherungsnehmer", "schadennummer", "insurance"] },
  { name: "Work", folders: ["work", "job", "arbeit", "employment"], strong: ["arbeitsvertrag", "gehaltsabrechnung", "entgeltabrechnung", "lohnabrechnung", "arbeitszeugnis", "employment contract"], weak: ["arbeitgeber", "arbeitnehmer", "gehalt", "personalabteilung"] },
  { name: "Education", folders: ["education", "uni", "university", "studies", "study", "studium", "school", "bildung"], strong: ["immatrikulation", "studierendenwerk", "semesterbeitrag", "semesterticket", "prufungsamt", "studienbescheinigung", "matrikelnummer"], weak: ["universitat", "hochschule", "university", "zeugnis"] },
  { name: "Housing", folders: ["housing", "rent", "miete", "wohnung", "apartment", "flat"], strong: ["mietvertrag", "nebenkostenabrechnung", "betriebskostenabrechnung", "hausverwaltung", "rundfunkbeitrag", "mietkaution"], weak: ["vermieter", "mieter", "miete", "kaution", "wohnung"] },
  { name: "Car", folders: ["car", "auto", "kfz", "vehicle"], strong: ["kfz-steuer", "kfz-versicherung", "fahrzeugschein", "zulassungsbescheinigung", "hauptuntersuchung", "fahrerlaubnis"], weak: ["kfz", "kennzeichen", "fahrzeug"] },
  { name: "Phone & energy", folders: ["phone", "energy", "strom", "internet", "utilities", "contracts", "vertrage"], strong: ["stromrechnung", "stromliefervertrag", "mobilfunkvertrag", "mobilfunkrechnung", "zahlerstand"], weak: ["strom", "vodafone", "telekom", "mobilfunk", "stadtwerke", "tarif"] },
  { name: "Banking", folders: ["bank", "banking", "konto", "finance"], strong: ["kontoauszug", "girokonto", "kreditkartenabrechnung", "depotauszug", "account statement"], weak: ["sparkasse", "commerzbank", "deutsche bank", "kreditkarte", "kontostand"] },
];

const nameWords = (name: string) => plain(name).split(/[^a-z0-9]+/).filter(Boolean);
/** At the start of a word, so "miete" is not found in "vermietet" but "mieter" endings still count. */
const has = (text: string, word: string) => new RegExp(`(?<![a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);

/** On the device, no AI: the topic whose words the letter uses, and the folder named for it. */
export function guessOnDevice(text: string, folders: string[]): LetterGuess {
  const t = plain(text);
  let best: { topic: Topic; score: number } | null = null;
  for (const topic of TOPICS) {
    const score = topic.strong.filter((w) => has(t, w)).length * 3 + topic.weak.filter((w) => has(t, w)).length;
    if (score >= 3 && score > (best?.score ?? 0)) best = { topic, score };
  }
  if (!best) return { folder: null, newName: null, what: null };
  const { topic } = best;
  const at = folders.findIndex((f) => plain(f) === plain(topic.name));
  const i = at >= 0 ? at : folders.findIndex((f) => nameWords(f).some((w) => topic.folders.includes(w)));
  return i >= 0 ? { folder: i, newName: null, what: null } : { folder: null, newName: topic.name, what: null };
}

const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() || null : null);

/** The AI's answer, checked: a folder from the list (numbered from 1), or a short name for a new one. Null if it is neither. */
export function parseGuess(v: unknown, folders: string[]): LetterGuess | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { folder?: unknown; new_name?: unknown; what?: unknown };
  const what = line(o.what, 120);
  if (typeof o.folder === "number" && Number.isInteger(o.folder) && o.folder >= 1 && o.folder <= folders.length) return { folder: o.folder - 1, newName: null, what };
  const newName = line(o.new_name, MAX_FOLDER_NAME);
  if (!newName) return null;
  // A "new" folder that is already there is that folder.
  const same = folders.findIndex((f) => plain(f) === plain(newName));
  return same >= 0 ? { folder: same, newName: null, what } : { folder: null, newName, what };
}

/** Too little to tell what it is: a blurry photo, or a picture without text. */
export const enoughText = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "").length >= 25;
