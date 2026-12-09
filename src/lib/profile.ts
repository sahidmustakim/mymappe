/*
 * The private profile: phone numbers, IDs, insurance, bank, education and work.
 * Shared by the browser and the server. The server encrypts every item at rest and only sends
 * the secret part (a document number, an IBAN) when you tap the eye.
 */

export type SectionKey = "phones" | "ids" | "insurance" | "bank" | "education" | "work";

export type Field = {
  key: string;
  label: string;
  type?: "text" | "date" | "select" | "country";
  options?: string[];
  placeholder?: string;
  /** Shown big on the card. */
  main?: boolean;
};

export type Section = {
  key: SectionKey;
  name: string;
  /** One item, for buttons like "Add an ID". */
  one: string;
  blurb: string;
  color: string;
  /** Cards like a wallet, or plain rows. */
  look: "wallet" | "rows";
  fields: Field[];
  /** The hidden number, if this section has one. */
  secret?: { label: string; placeholder: string };
  /** Items can expire and remind you. */
  expires?: boolean;
  /** Where attached scans go. */
  folder: string;
};

export const SECTIONS: Section[] = [
  { key: "phones", name: "Phones", one: "number", blurb: "Numbers in any country", color: "#34c759", look: "rows", fields: [], folder: "Profile" },
  {
    key: "ids",
    name: "IDs",
    one: "ID",
    blurb: "Passport, permit, tax ID",
    color: "#3d7bfa",
    look: "wallet",
    fields: [
      { key: "type", label: "Document", type: "select", options: ["Passport", "Residence permit", "National ID card", "Tax ID", "Driving licence", "Social security number", "Visa", "Other"], main: true },
      { key: "country", label: "Country", type: "country" },
      { key: "detail", label: "Detail", placeholder: "Blue Card, class B" },
      { key: "issued", label: "Issued", type: "date" },
    ],
    secret: { label: "Number", placeholder: "C01X00T47" },
    expires: true,
    folder: "IDs",
  },
  {
    key: "insurance",
    name: "Insurance",
    one: "policy",
    blurb: "Health, liability, home",
    color: "#e2532c",
    look: "wallet",
    fields: [
      { key: "type", label: "Kind", type: "select", options: ["Health", "Liability", "Household", "Legal", "Car", "Life", "Travel", "Pension", "Other"], main: true },
      { key: "provider", label: "Provider", placeholder: "TK, AOK, Allianz" },
      { key: "phone", label: "Hotline", placeholder: "+49 800 285 8585" },
    ],
    secret: { label: "Policy number", placeholder: "A123456789" },
    expires: true,
    folder: "Insurance",
  },
  {
    key: "bank",
    name: "Bank",
    one: "account",
    blurb: "IBAN, cards",
    color: "#64748b",
    look: "wallet",
    fields: [
      { key: "bank", label: "Bank", placeholder: "N26, Sparkasse", main: true },
      { key: "holder", label: "Account holder" },
      { key: "bic", label: "BIC", placeholder: "NTSBDEB1XXX" },
    ],
    secret: { label: "IBAN", placeholder: "DE89 3704 0044 0532 0130 00" },
    folder: "Bank",
  },
  {
    key: "education",
    name: "Education",
    one: "degree",
    blurb: "Degrees, certificates",
    color: "#7a45d6",
    look: "rows",
    fields: [
      { key: "degree", label: "Degree or certificate", placeholder: "BSc Computer Science", main: true },
      { key: "school", label: "School", placeholder: "University of Dhaka" },
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
    ],
    folder: "Education",
  },
  {
    key: "work",
    name: "Work",
    one: "job",
    blurb: "Jobs, contracts",
    color: "#00808a",
    look: "rows",
    fields: [
      { key: "role", label: "Role", placeholder: "Software developer", main: true },
      { key: "employer", label: "Employer" },
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To (empty if you still work there)", type: "date" },
    ],
    folder: "Work",
  },
];

export const sectionOf = (k: string) => SECTIONS.find((s) => s.key === k);

/** A country for phone numbers and documents. Flags are drawn from stripes, no images needed. */
export type Country = { code: string; name: string; dial: string; example?: string; hint?: string; flag?: { dir: "h" | "v"; c: string[] } | { disc: string; bg: string } };

export const COUNTRIES: Country[] = [
  { code: "DE", name: "Germany", dial: "49", example: "151 2345 6789", hint: "Mobile numbers start with 15, 16 or 17. Leave out the first 0.", flag: { dir: "h", c: ["#000", "#dd0000", "#ffce00"] } },
  { code: "BD", name: "Bangladesh", dial: "880", example: "1712 345678", hint: "Mobile numbers have 10 digits and start with 1. Leave out the first 0.", flag: { disc: "#f42a41", bg: "#006a4e" } },
  { code: "AT", name: "Austria", dial: "43", example: "664 123 4567", hint: "Leave out the first 0.", flag: { dir: "h", c: ["#c8102e", "#fff", "#c8102e"] } },
  { code: "CH", name: "Switzerland", dial: "41", example: "78 123 45 67", hint: "Leave out the first 0." },
  { code: "NL", name: "Netherlands", dial: "31", example: "6 12345678", hint: "Mobile numbers start with 6. Leave out the first 0.", flag: { dir: "h", c: ["#ae1c28", "#fff", "#21468b"] } },
  { code: "BE", name: "Belgium", dial: "32", example: "470 12 34 56", hint: "Leave out the first 0.", flag: { dir: "v", c: ["#000", "#fdda24", "#ef3340"] } },
  { code: "FR", name: "France", dial: "33", example: "6 12 34 56 78", hint: "Leave out the first 0.", flag: { dir: "v", c: ["#0055a4", "#fff", "#ef4135"] } },
  { code: "IT", name: "Italy", dial: "39", example: "312 345 6789", flag: { dir: "v", c: ["#009246", "#fff", "#ce2b37"] } },
  { code: "ES", name: "Spain", dial: "34", example: "612 34 56 78", flag: { dir: "h", c: ["#aa151b", "#f1bf00", "#f1bf00", "#aa151b"] } },
  { code: "PL", name: "Poland", dial: "48", example: "512 345 678", flag: { dir: "h", c: ["#fff", "#dc143c"] } },
  { code: "GB", name: "United Kingdom", dial: "44", example: "7400 123456", hint: "Mobile numbers start with 7. Leave out the first 0." },
  { code: "IE", name: "Ireland", dial: "353", example: "85 012 3456", hint: "Leave out the first 0.", flag: { dir: "v", c: ["#169b62", "#fff", "#ff883e"] } },
  { code: "SE", name: "Sweden", dial: "46", example: "70 123 45 67", hint: "Leave out the first 0." },
  { code: "DK", name: "Denmark", dial: "45", example: "20 12 34 56" },
  { code: "NO", name: "Norway", dial: "47", example: "406 12 345" },
  { code: "FI", name: "Finland", dial: "358", example: "41 2345678", hint: "Leave out the first 0." },
  { code: "CZ", name: "Czechia", dial: "420", example: "601 123 456" },
  { code: "PT", name: "Portugal", dial: "351", example: "912 345 678" },
  { code: "GR", name: "Greece", dial: "30", example: "691 234 5678" },
  { code: "HU", name: "Hungary", dial: "36", example: "20 123 4567", flag: { dir: "h", c: ["#ce2939", "#fff", "#477050"] } },
  { code: "RO", name: "Romania", dial: "40", example: "712 034 567", flag: { dir: "v", c: ["#002b7f", "#fcd116", "#ce1126"] } },
  { code: "TR", name: "Türkiye", dial: "90", example: "501 234 5678", hint: "Leave out the first 0." },
  { code: "US", name: "United States", dial: "1", example: "201 555 0123" },
  { code: "CA", name: "Canada", dial: "1", example: "506 234 5678" },
  { code: "IN", name: "India", dial: "91", example: "81234 56789", flag: { dir: "h", c: ["#ff9933", "#fff", "#138808"] } },
  { code: "PK", name: "Pakistan", dial: "92", example: "301 2345678", hint: "Leave out the first 0." },
  { code: "NP", name: "Nepal", dial: "977", example: "984 1234567" },
  { code: "LK", name: "Sri Lanka", dial: "94", example: "71 234 5678", hint: "Leave out the first 0." },
  { code: "CN", name: "China", dial: "86", example: "131 2345 6789" },
  { code: "JP", name: "Japan", dial: "81", example: "90 1234 5678", hint: "Leave out the first 0.", flag: { disc: "#bc002d", bg: "#fff" } },
  { code: "KR", name: "South Korea", dial: "82", example: "10 2000 0000", hint: "Leave out the first 0." },
  { code: "MY", name: "Malaysia", dial: "60", example: "12 345 6789", hint: "Leave out the first 0." },
  { code: "SG", name: "Singapore", dial: "65", example: "8123 4567" },
  { code: "AE", name: "United Arab Emirates", dial: "971", example: "50 123 4567", hint: "Leave out the first 0." },
  { code: "SA", name: "Saudi Arabia", dial: "966", example: "51 234 5678", hint: "Leave out the first 0." },
  { code: "QA", name: "Qatar", dial: "974", example: "3312 3456" },
  { code: "EG", name: "Egypt", dial: "20", example: "100 123 4567", hint: "Leave out the first 0." },
  { code: "NG", name: "Nigeria", dial: "234", example: "802 123 4567", hint: "Leave out the first 0.", flag: { dir: "v", c: ["#008751", "#fff", "#008751"] } },
  { code: "ZA", name: "South Africa", dial: "27", example: "71 123 4567", hint: "Leave out the first 0." },
  { code: "BR", name: "Brazil", dial: "55", example: "11 96123 4567" },
  { code: "MX", name: "Mexico", dial: "52", example: "222 123 4567" },
  { code: "AU", name: "Australia", dial: "61", example: "412 345 678", hint: "Leave out the first 0." },
  { code: "UA", name: "Ukraine", dial: "380", example: "50 123 4567", hint: "Leave out the first 0.", flag: { dir: "h", c: ["#0057b7", "#ffd700"] } },
  { code: "RU", name: "Russia", dial: "7", example: "912 345 6789", flag: { dir: "h", c: ["#fff", "#0039a6", "#d52b1e"] } },
];

/** The countries offered first when adding a number. */
export const QUICK_COUNTRIES = ["DE", "BD", "AT", "GB"];
export const countryOf = (code: string | undefined) => COUNTRIES.find((c) => c.code === code);

export type PhoneLabel = "Mobile" | "Work" | "Home" | "Family" | "Other";
export const PHONE_LABELS: PhoneLabel[] = ["Mobile", "Work", "Home", "Family", "Other"];

/** What the browser gets. secret is masked unless it was just revealed. */
export type ProfileItem = {
  id: string;
  section: SectionKey;
  fields: Record<string, string>;
  /** Masked, like "C01•••••7". Empty when there is none. */
  secret: string;
  hasSecret: boolean;
  /** YYYY-MM-DD */
  expires: string | null;
  remind: boolean;
  /** An attached scan in your Drive. */
  file: { id: string; name: string; mime: string } | null;
  updatedAt: number;
};

/** What the browser sends when saving. secret undefined keeps the stored one. */
export type ProfileItemInput = {
  section: SectionKey;
  fields: Record<string, string>;
  secret?: string;
  expires: string | null;
  remind: boolean;
  fileId: string | null;
};

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export const MAX_ITEMS = 60;

/** Checks and cleans an item from the browser. Null when something does not fit. */
export function parseItemInput(b: unknown): ProfileItemInput | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const s = sectionOf(String(o.section));
  if (!s) return null;
  const raw = (o.fields && typeof o.fields === "object" ? o.fields : {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  if (s.key === "phones") {
    const c = countryOf(clean(raw.country, 2));
    const number = clean(raw.number, 20).replace(/\D/g, "");
    if (!c || !isPhone(c.dial, number)) return null;
    fields.country = c.code;
    fields.number = number;
    fields.label = PHONE_LABELS.includes(raw.label as PhoneLabel) ? String(raw.label) : "Mobile";
    if (raw.whatsapp === "yes") fields.whatsapp = "yes";
    if (raw.main === "yes") fields.main = "yes";
  } else {
    for (const f of s.fields) {
      const v = clean(raw[f.key], 120);
      if (!v) continue;
      if (f.type === "date" && !isDate(v)) return null;
      if (f.type === "country" && !countryOf(v)) return null;
      if (f.type === "select" && !f.options?.includes(v)) return null;
      fields[f.key] = v;
    }
    const main = s.fields.find((f) => f.main);
    if (main && !fields[main.key]) return null;
  }
  let secret: string | undefined;
  if (s.secret && typeof o.secret === "string") secret = clean(o.secret, 60);
  const expires = s.expires && isDate(o.expires) ? o.expires : null;
  const fileId = typeof o.fileId === "string" && /^[0-9a-f-]{36}$/i.test(o.fileId) ? o.fileId : null;
  return { section: s.key, fields, secret, expires, remind: !!expires && o.remind === true, fileId };
}

/** E.164 allows at most 15 digits with the country code. */
export const isPhone = (dial: string, number: string) => /^\d{4,14}$/.test(number) && dial.length + number.length <= 15;

/** "+49 151 2345 6789": groups of 3 or 4 so it reads well in any country. */
export function formatPhone(dial: string, number: string) {
  const d = number.replace(/\D/g, "");
  const groups = d.length <= 7 ? [d.slice(0, 3), d.slice(3)] : d.length <= 10 ? [d.slice(0, 3), d.slice(3, 6), d.slice(6)] : [d.slice(0, 3), d.slice(3, 7), d.slice(7)];
  return `+${dial} ${groups.filter(Boolean).join(" ")}`;
}

/** Keeps the first 3 and the last character (or last 3 when long): enough to recognise it, not to use it. */
export function maskSecret(v: string) {
  const t = v.replace(/\s+/g, "");
  if (!t) return "";
  if (t.length <= 4) return "•".repeat(t.length);
  const tail = t.length > 12 ? 3 : 1;
  return t.slice(0, 3) + "•".repeat(Math.min(t.length - 3 - tail, 8)) + t.slice(-tail);
}

/** Days from today until a YYYY-MM-DD date, in the browser's time zone. */
export function daysUntil(date: string, now = Date.now()) {
  const [y, m, d] = date.split("-").map(Number);
  const end = new Date(y, m - 1, d).getTime();
  const start = new Date(new Date(now).toDateString()).getTime();
  return Math.round((end - start) / 86_400_000);
}

export const REMIND_DAYS = 90;

export function expiryText(date: string, now = Date.now()) {
  const n = daysUntil(date, now);
  if (n < 0) return n === -1 ? "Expired yesterday" : `Expired ${-n} days ago`;
  if (n === 0) return "Expires today";
  if (n === 1) return "Expires tomorrow";
  return `in ${n} days`;
}

export const niceDate = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

/** Items that should be renewed soon, soonest first. */
export function dueSoon(items: ProfileItem[], now = Date.now()) {
  return items
    .filter((i) => i.remind && i.expires && daysUntil(i.expires, now) <= REMIND_DAYS)
    .sort((a, b) => (a.expires! < b.expires! ? -1 : 1));
}

/** The big name on a card or row: "Passport", "BSc Computer Science", "+49 151 …". */
export function itemTitle(i: ProfileItem) {
  if (i.section === "phones") {
    const c = countryOf(i.fields.country);
    return c ? formatPhone(c.dial, i.fields.number) : i.fields.number;
  }
  const s = sectionOf(i.section);
  const main = s?.fields.find((f) => f.main);
  return (main && i.fields[main.key]) || s?.one || "Item";
}
