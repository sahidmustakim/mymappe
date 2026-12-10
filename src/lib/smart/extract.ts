/**
 * Smart scan: finds well-known details in text read from a document, without AI.
 * Everything here runs in the browser on text that never leaves the device.
 *
 * Only formats with a built-in check are trusted: the passport and ID card lines (MRZ, ICAO 9303),
 * IBANs (ISO 13616), the German tax ID (ISO 7064) and the German health insurance number.
 * When OCR may have misread a character, the check tells which reading is right; when more than
 * one reading passes, the person is asked.
 */
import type { SectionKey } from "@/lib/profile";

export type Line = { text: string; score: number };

/** One value the scan proposes. `value` is what is stored, `shown` what the person reads. */
export type Draft = {
  key: string;
  label: string;
  value: string;
  shown: string;
  /** Monospace and wide spacing, like a document number. */
  mono?: boolean;
  /** More than one reading passes the check: the person picks. */
  choices?: string[];
  /** Read, but nothing could confirm it. */
  unsure?: boolean;
};

export type Finding = {
  /** Where it goes in the Profile. */
  section: SectionKey;
  /** "Passport", "Tax ID", "IBAN" */
  title: string;
  /** "PASSPORT · BANGLADESH" */
  kicker: string;
  /** A check digit confirmed the number. */
  checked: boolean;
  /** Fields of the new Profile item: type, country, detail, issued, secret, expires… */
  fields: Draft[];
};

/** Everything a document gave: Profile items, and the rest for the file's Details. */
export type ScanResult = {
  findings: Finding[];
  rest: { label: string; value: string }[];
  text: string;
};

// ---------- small helpers ----------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const showDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const iso = (y: number, m: number, d: number) => {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/** ISO 3166 alpha-3 (as used in the MRZ) to the alpha-2 codes the Profile knows. */
const ALPHA3: Record<string, string> = {
  D: "DE", DEU: "DE", BGD: "BD", AUT: "AT", CHE: "CH", NLD: "NL", BEL: "BE", FRA: "FR", ITA: "IT", ESP: "ES",
  POL: "PL", GBR: "GB", GBD: "GB", IRL: "IE", SWE: "SE", DNK: "DK", NOR: "NO", FIN: "FI", CZE: "CZ", PRT: "PT",
  GRC: "GR", HUN: "HU", ROU: "RO", TUR: "TR", USA: "US", CAN: "CA", IND: "IN", PAK: "PK", NPL: "NP", LKA: "LK",
  CHN: "CN", JPN: "JP", KOR: "KR", MYS: "MY", SGP: "SG", ARE: "AE", SAU: "SA", QAT: "QA", EGY: "EG", NGA: "NG",
  ZAF: "ZA", BRA: "BR", MEX: "MX", AUS: "AU", UKR: "UA", RUS: "RU",
};
const NAMES: Record<string, string> = {
  DE: "Germany", BD: "Bangladesh", AT: "Austria", CH: "Switzerland", NL: "Netherlands", BE: "Belgium", FR: "France",
  IT: "Italy", ES: "Spain", PL: "Poland", GB: "United Kingdom", IE: "Ireland", SE: "Sweden", DK: "Denmark",
  NO: "Norway", FI: "Finland", CZ: "Czechia", PT: "Portugal", GR: "Greece", HU: "Hungary", RO: "Romania",
  TR: "Türkiye", US: "United States", CA: "Canada", IN: "India", PK: "Pakistan", NP: "Nepal", LK: "Sri Lanka",
  CN: "China", JP: "Japan", KR: "South Korea", MY: "Malaysia", SG: "Singapore", AE: "United Arab Emirates",
  SA: "Saudi Arabia", QA: "Qatar", EG: "Egypt", NG: "Nigeria", ZA: "South Africa", BR: "Brazil", MX: "Mexico",
  AU: "Australia", UA: "Ukraine", RU: "Russia",
};
export const countryName = (code: string) => NAMES[code] ?? code;

/** Characters OCR mixes up, in both directions. */
const LOOKALIKE: Record<string, string[]> = {
  "0": ["O", "D", "Q"], O: ["0"], D: ["0"], Q: ["0"],
  "1": ["I", "L"], I: ["1"], L: ["1"],
  "2": ["Z"], Z: ["2"], "5": ["S"], S: ["5"], "8": ["B"], B: ["8"], "6": ["G"], G: ["6"],
};
const toDigits = (s: string) =>
  s.replace(/[OQD]/g, "0").replace(/[IL]/g, "1").replace(/Z/g, "2").replace(/S/g, "5").replace(/B/g, "8").replace(/G/g, "6");

/**
 * Readings of `s` that pass `ok`, trying lookalike swaps when it does not pass as read.
 * Check digits are weak against swaps, so the likeliest fixes are tried first and the first
 * group that passes wins: one letter read as a digit, then one digit read as a letter, then two swaps.
 */
function readings(s: string, ok: (v: string) => boolean, max = 4): string[] {
  if (ok(s)) return [s];
  const swap = (v: string, i: number, c: string) => v.slice(0, i) + c + v.slice(i + 1);
  const spots = [...s].map((c, i) => (LOOKALIKE[c] ? i : -1)).filter((i) => i >= 0);
  const isDigit = (c: string) => c >= "0" && c <= "9";
  const singles = (toDigit: boolean) => {
    const out = new Set<string>();
    for (const i of spots)
      for (const a of LOOKALIKE[s[i]])
        if (isDigit(a) === toDigit && ok(swap(s, i, a))) out.add(swap(s, i, a));
    return [...out];
  };
  for (const group of [singles(true), singles(false)]) if (group.length) return group.slice(0, max);
  const out = new Set<string>();
  if (spots.length <= 12)
    for (const i of spots)
      for (const j of spots)
        if (j > i)
          for (const a of LOOKALIKE[s[i]])
            for (const b of LOOKALIKE[s[j]]) {
              const two = swap(swap(s, i, a), j, b);
              if (ok(two)) out.add(two);
            }
  return [...out].slice(0, max);
}

// ---------- MRZ (passports, ID cards, residence permits, visas) ----------

const mrzValue = (c: string) => (c === "<" ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55);
export function mrzCheck(s: string) {
  let sum = 0;
  for (let i = 0; i < s.length; i++) sum += mrzValue(s[i]) * [7, 3, 1][i % 3];
  return String(sum % 10);
}

/** Lines that look like MRZ, cleaned: capitals, digits and < only. */
function mrzLines(lines: Line[]) {
  return lines
    .map((l) => l.text.toUpperCase().replace(/[«‹Λλ∧^]/g, "<").replace(/\s+/g, "").replace(/[^A-Z0-9<]/g, ""))
    .filter((t) => t.length >= 28 && (t.includes("<<") || /\d{6}/.test(t)));
}
const fit = (s: string, n: number) => (s.length >= n ? s.slice(0, n) : s + "<".repeat(n - s.length));

type Mrz = {
  doc: string;
  issuer: string;
  number: string[];
  numberOk: boolean;
  nationality: string;
  birth: string | null;
  sex: string;
  expiry: string | null;
  surname: string;
  given: string;
  personal: string;
};

/** A date field with its check digit, fixing lookalikes; null when it cannot be trusted. */
function mrzDate(raw: string, cd: string, kind: "birth" | "expiry"): string | null {
  const [v] = readings(raw, (x) => /^\d{6}$/.test(x) && mrzCheck(x) === toDigits(cd));
  const d = v ?? (/^\d{6}$/.test(toDigits(raw)) ? toDigits(raw) : null);
  if (!d) return null;
  const yy = Number(d.slice(0, 2));
  const now = new Date().getUTCFullYear() % 100;
  const year = kind === "birth" ? (yy > now ? 1900 + yy : 2000 + yy) : 2000 + yy;
  return iso(year, Number(d.slice(2, 4)), Number(d.slice(4, 6)));
}

function names(line: string) {
  const [sur, giv = ""] = line.replace(/<+$/, "").split("<<");
  const clean = (s: string) => s.replace(/</g, " ").replace(/\d/g, "").replace(/\s+/g, " ").trim();
  return { surname: clean(sur), given: clean(giv) };
}

function parseMrz(cands: string[]): Mrz | null {
  for (let i = 0; i < cands.length; i++) {
    const a = cands[i], b = cands[i + 1], c = cands[i + 2];
    // TD1: three lines of 30 (ID cards, residence permits).
    if (b && c && Math.abs(a.length - 30) <= 2 && Math.abs(b.length - 30) <= 2 && /^[ACIR]/.test(a)) {
      const l1 = fit(a, 30), l2 = fit(b, 30), l3 = fit(c, 30);
      const raw = l1.slice(5, 14), cd = toDigits(l1[14]);
      const number = readings(raw, (x) => mrzCheck(x) === cd);
      return {
        doc: l1.slice(0, 2), issuer: l1.slice(2, 5).replace(/</g, ""), number: number.length ? number : [raw], numberOk: number.length > 0,
        birth: mrzDate(l2.slice(0, 6), l2[6], "birth"), sex: l2[7], expiry: mrzDate(l2.slice(8, 14), l2[14], "expiry"),
        nationality: l2.slice(15, 18).replace(/</g, ""), personal: "", ...names(l3),
      };
    }
    // TD3 (passports, 2 × 44) and TD2 (2 × 36): same second line up to the expiry date.
    if (b && /^[PVACI]/.test(a) && a.includes("<<") && b.length >= 34) {
      const len = a.length >= 40 ? 44 : 36;
      const l1 = fit(a, len), l2 = fit(b, len);
      const raw = l2.slice(0, 9), cd = toDigits(l2[9]);
      const number = readings(raw, (x) => mrzCheck(x) === cd);
      return {
        doc: l1.slice(0, 2), issuer: l1.slice(2, 5).replace(/</g, ""), number: number.length ? number : [raw], numberOk: number.length > 0,
        nationality: l2.slice(10, 13).replace(/</g, ""), birth: mrzDate(l2.slice(13, 19), l2[19], "birth"), sex: l2[20],
        expiry: mrzDate(l2.slice(21, 27), l2[27], "expiry"), personal: len === 44 ? l2.slice(28, 42).replace(/</g, "") : "",
        ...names(l1.slice(5)),
      };
    }
  }
  return null;
}

function mrzFinding(m: Mrz, rest: ScanResult["rest"]): Finding {
  const type = m.doc.startsWith("P") ? "Passport" : m.doc.startsWith("V") ? "Visa" : /^(A|R|IR)/.test(m.doc) ? "Residence permit" : "National ID card";
  const country = ALPHA3[m.issuer] ?? "";
  const number = m.number.map((n) => n.replace(/</g, ""));
  const fields: Draft[] = [
    { key: "type", label: "Document", value: type, shown: type },
    { key: "secret", label: `${type === "Passport" ? "Passport" : "Document"} number`, value: number[0], shown: number[0], mono: true, ...(number.length > 1 ? { choices: number } : {}), ...(m.numberOk ? {} : { unsure: true }) },
  ];
  if (country) fields.push({ key: "country", label: "Issued by", value: country, shown: countryName(country) });
  if (m.expiry) fields.push({ key: "expires", label: "Expires", value: m.expiry, shown: showDate(m.expiry) });
  const name = [m.given, m.surname].filter(Boolean).join(" ");
  if (name) rest.push({ label: "Name", value: name.replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase()) });
  if (m.birth) rest.push({ label: "Date of birth", value: showDate(m.birth) });
  const nat = ALPHA3[m.nationality];
  if (m.nationality) rest.push({ label: "Nationality", value: nat ? countryName(nat) : m.nationality });
  if (m.sex === "M" || m.sex === "F") rest.push({ label: "Sex", value: m.sex });
  if (m.personal) rest.push({ label: "Personal number", value: m.personal });
  return {
    section: "ids", title: type, checked: m.numberOk && m.number.length === 1,
    kicker: [type, country ? countryName(country) : ""].filter(Boolean).join(" · ").toUpperCase(), fields,
  };
}

// ---------- IBAN ----------

const IBAN_LEN: Record<string, number> = {
  DE: 22, AT: 20, CH: 21, NL: 18, BE: 16, FR: 27, IT: 27, ES: 24, PL: 28, GB: 22, IE: 22, SE: 24, DK: 18, NO: 15,
  FI: 18, CZ: 24, PT: 25, GR: 27, HU: 28, RO: 24, TR: 26, LU: 20, LT: 20, LV: 21, EE: 20, SK: 24, SI: 19, HR: 21,
  BG: 22, MT: 31, CY: 28, LI: 21, IS: 26, AE: 23, SA: 24, QA: 29, PK: 24, EG: 29, UA: 29, BR: 29,
};
export function ibanOk(iban: string) {
  const len = IBAN_LEN[iban.slice(0, 2)];
  if (!len || iban.length !== len || !/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return false;
  const moved = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let r = 0;
  for (const ch of moved) r = (r * 10 + Number(ch)) % 97;
  return r === 1;
}
export const groupIban = (s: string) => s.replace(/(.{4})/g, "$1 ").trim();

function findIbans(text: string): { iban: string[]; ok: boolean }[] {
  const out: { iban: string[]; ok: boolean }[] = [];
  const seen = new Set<string>();
  const re = /\b([A-Z]{2}[0-9OIl]{2}(?:\s?[A-Z0-9]{2,4}){3,8})\b/g;
  for (const m of text.toUpperCase().matchAll(re)) {
    let s = m[1].replace(/\s/g, "");
    const len = IBAN_LEN[s.slice(0, 2)];
    if (!len || s.length < len) continue;
    s = s.slice(0, len);
    // German and most other IBANs are digits after the country: fix lookalikes there first.
    const head = s.slice(0, 2), body = s.slice(2);
    const digitsOnly = ["DE", "AT", "CH", "BE", "DK", "FI", "NO", "PL", "CZ", "SK", "SE", "ES", "PT", "HU", "LT", "EE", "SI", "HR", "TR", "LU"].includes(head);
    const first = head + (digitsOnly ? toDigits(body) : body);
    const r = readings(first, ibanOk);
    const key = (r[0] ?? first);
    if (seen.has(key)) continue;
    seen.add(key);
    if (r.length) out.push({ iban: r, ok: true });
  }
  return out;
}

// ---------- German tax ID (Steuerliche Identifikationsnummer) ----------

export function taxIdOk(id: string) {
  if (!/^[1-9]\d{10}$/.test(id)) return false;
  let product = 10;
  for (let i = 0; i < 10; i++) {
    let sum = (Number(id[i]) + product) % 10;
    if (sum === 0) sum = 10;
    product = (sum * 2) % 11;
  }
  const check = (11 - product) % 10;
  if (check !== Number(id[10])) return false;
  // In the first ten digits exactly one digit repeats, two or three times.
  const counts = new Map<string, number>();
  for (const d of id.slice(0, 10)) counts.set(d, (counts.get(d) ?? 0) + 1);
  const repeats = [...counts.values()].filter((n) => n > 1);
  return repeats.length === 1 && repeats[0] <= 3;
}
export const groupTaxId = (s: string) => `${s.slice(0, 2)} ${s.slice(2, 5)} ${s.slice(5, 8)} ${s.slice(8)}`;

function findTaxIds(text: string): string[] {
  if (!/(identifikationsnummer|steuer-?id|idnr|tax id|steuerliche)/i.test(text)) return [];
  const out = new Set<string>();
  for (const m of text.matchAll(/\b([0-9OIlSB]{2}\s?[0-9OIlSB]{3}\s?[0-9OIlSB]{3}\s?[0-9OIlSB]{3})\b/g)) {
    const r = readings(toDigits(m[1].replace(/\s/g, "")), taxIdOk);
    if (r.length) out.add(r[0]);
  }
  return [...out];
}

// ---------- German health insurance number (Krankenversichertennummer) ----------

export function kvnrOk(id: string) {
  if (!/^[A-Z]\d{9}$/.test(id)) return false;
  const digits = String(id.charCodeAt(0) - 64).padStart(2, "0") + id.slice(1, 9);
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const p = Number(digits[i]) * (i % 2 ? 2 : 1);
    sum += p > 9 ? p - 9 : p;
  }
  return sum % 10 === Number(id[9]);
}

function findKvnr(text: string): string[] {
  if (!/(versicherten|krankenkasse|krankenversicherung|gesundheitskarte|health insurance)/i.test(text)) return [];
  const out = new Set<string>();
  for (const m of text.toUpperCase().matchAll(/\b([A-Z][0-9OIlSB]{9})\b/g)) {
    const r = readings(m[1][0] + toDigits(m[1].slice(1)), kvnrOk);
    if (r.length) out.add(r[0]);
  }
  return [...out];
}

// ---------- labelled dates ("gültig bis 03.03.2031") ----------

const DATE_RE = /(\d{1,2})[./-](\d{1,2})[./-](\d{4})|(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\s+([A-Za-zäÄ]{3,9})\.?\s+(\d{4})/;
const MONTH_WORDS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, mär: 3, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dez: 12,
};
function parseDate(s: string): string | null {
  const m = s.match(DATE_RE);
  if (!m) return null;
  if (m[1]) return iso(Number(m[3]), Number(m[2]), Number(m[1]));
  if (m[4]) return iso(Number(m[4]), Number(m[5]), Number(m[6]));
  const mon = MONTH_WORDS[m[8].slice(0, 3).toLowerCase()];
  return mon ? iso(Number(m[9]), mon, Number(m[7])) : null;
}
function labelledDate(lines: Line[], label: RegExp): string | null {
  for (let i = 0; i < lines.length; i++) {
    if (!label.test(lines[i].text)) continue;
    const here = parseDate(lines[i].text.split(label).pop() ?? "") ?? (lines[i + 1] ? parseDate(lines[i + 1].text) : null);
    if (here) return here;
  }
  return null;
}
const ISSUED = /(date of issue|issued on|ausstellungsdatum|ausgestellt am|datum der ausstellung)/i;
/** Labelled values worth keeping with the file, read from the line after (or after) the label. */
const LABELS: [RegExp, string][] = [
  [/^(place of birth|geburtsort)\b/i, "Place of birth"],
  [/^(issuing authority|authority|behörde|ausstellende behörde)\b/i, "Issuing authority"],
  [/^(address|anschrift|wohnort)\b/i, "Address"],
];
function labelled(lines: Line[], rest: ScanResult["rest"]) {
  for (let i = 0; i < lines.length; i++)
    for (const [re, label] of LABELS) {
      if (!re.test(lines[i].text) || rest.some((r) => r.label === label)) continue;
      const after = lines[i].text.replace(re, "").replace(/^[\s:/.-]+/, "").trim();
      const value = after || lines[i + 1]?.text.trim() || "";
      if (value && value.length <= 80) rest.push({ label, value: value.replace(/\b([A-ZÄÖÜ])([A-ZÄÖÜ]{3,})\b/g, (_, a, b) => a + b.toLowerCase()) });
    }
}
const EXPIRY = /(gültig bis|gueltig bis|valid until|valid to|date of expiry|expiry date|expires|ablaufdatum|karte gültig)/i;

// ---------- all together ----------

/** Banks named on the letter, or known from the first four letters of the BIC. */
const BANK_NAMES = ["Deutsche Bank", "Commerzbank", "Postbank", "Sparkasse", "Volksbank", "Raiffeisenbank", "HypoVereinsbank", "Targobank", "Santander", "comdirect", "Consorsbank", "DKB", "ING", "N26", "Revolut", "Trade Republic", "Wise", "bunq", "Qonto"];
const BIC_BANKS: Record<string, string> = {
  DEUT: "Deutsche Bank", COBA: "Commerzbank", DRES: "Commerzbank", PBNK: "Postbank", HYVE: "HypoVereinsbank",
  CMCI: "Targobank", SCFB: "Santander", COBM: "comdirect", CSDB: "Consorsbank", INGD: "ING", NTSB: "N26",
  REVO: "Revolut", TRBK: "Trade Republic", TRWI: "Wise", BUNQ: "bunq", QNTO: "Qonto", GENO: "Volksbank",
};
export function bankName(text: string, bic?: string): string | null {
  for (const name of BANK_NAMES) if (new RegExp(`(^|[^A-Za-z])${name}([^A-Za-z]|$)`).test(text)) return name;
  if (bic && BIC_BANKS[bic.slice(0, 4)]) return BIC_BANKS[bic.slice(0, 4)];
  return null;
}

export function extract(lines: Line[]): ScanResult {
  const text = lines.map((l) => l.text).join("\n");
  const rest: ScanResult["rest"] = [];
  const findings: Finding[] = [];

  const mrz = parseMrz(mrzLines(lines));
  if (mrz) findings.push(mrzFinding(mrz, rest));

  for (const id of findTaxIds(text))
    findings.push({
      section: "ids", title: "Tax ID", kicker: "TAX ID · GERMANY", checked: true,
      fields: [
        { key: "type", label: "Document", value: "Tax ID", shown: "Tax ID" },
        { key: "secret", label: "Tax ID (Steuer-ID)", value: id, shown: groupTaxId(id), mono: true },
        { key: "country", label: "Issued by", value: "DE", shown: "Germany" },
      ],
    });

  for (const id of findKvnr(text)) {
    const expires = labelledDate(lines, EXPIRY);
    findings.push({
      section: "insurance", title: "Health insurance", kicker: "HEALTH INSURANCE · GERMANY", checked: true,
      fields: [
        { key: "type", label: "Kind", value: "Health", shown: "Health" },
        { key: "secret", label: "Insurance number", value: id, shown: id, mono: true },
        ...(expires ? [{ key: "expires", label: "Card valid until", value: expires, shown: showDate(expires) }] : []),
      ],
    });
  }

  for (const { iban } of findIbans(text)) {
    const bic = text.toUpperCase().match(/\b(?:BIC|SWIFT)\W{0,3}([A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/);
    const bank = bankName(text, bic?.[1]);
    findings.push({
      section: "bank", title: "Bank account", kicker: `IBAN · ${countryName(iban[0].slice(0, 2)).toUpperCase()}`, checked: iban.length === 1,
      fields: [
        bank ? { key: "bank", label: "Bank", value: bank, shown: bank } : { key: "bank", label: "Bank", value: "", shown: "", unsure: true },
        { key: "secret", label: "IBAN", value: iban[0], shown: groupIban(iban[0]), mono: true, ...(iban.length > 1 ? { choices: iban } : {}) },
        ...(bic ? [{ key: "bic", label: "BIC", value: bic[1], shown: bic[1], mono: true }] : []),
      ],
    });
  }

  labelled(lines, rest);
  const issued = labelledDate(lines, ISSUED);
  const ids = findings.find((f) => f.section === "ids" && f.title !== "Tax ID");
  if (issued && ids) ids.fields.splice(3, 0, { key: "issued", label: "Issued", value: issued, shown: showDate(issued) });

  // A labelled expiry date helps a card that has none yet (a driving licence, a permit letter).
  const exp = labelledDate(lines, EXPIRY);
  const first = findings[0];
  if (exp && first && !first.fields.some((f) => f.key === "expires") && first.section !== "bank")
    first.fields.push({ key: "expires", label: "Expires", value: exp, shown: showDate(exp), unsure: true });

  return { findings, rest, text };
}
