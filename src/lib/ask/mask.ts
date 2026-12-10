/**
 * Hides numbers that identify a person or an account before any text leaves Mappe for an AI:
 * ID and passport numbers, the lines at the bottom of an ID, IBANs, tax and insurance numbers,
 * card and account numbers, and online-banking logins. Dates, amounts and words stay, so answers still make sense.
 */
// Labels a bank puts before a login or customer ID. The value after them is hidden, whatever it looks like.
const LOGIN = /\b((?:Deutsche Bank|Online[- ]?Banking|Postbank|Sparkasse|Commerzbank|Comdirect|Banking)[- ]?(?:ID|Login)|Login[- ]?(?:ID|Name)?|Legitimations[- ]?(?:ID|Nummer)|Anmelde[- ]?name|Benutzer[- ]?(?:name|kennung)|Zugangs[- ]?(?:nummer|kennung)|Teilnehmer[- ]?nummer|Kunden[- ]?(?:nummer|ID)|Customer[- ]?(?:number|ID)|User[- ]?(?:name|ID))(\s*[:.]?\s*)([^\s,;]{4,})/gi;

export function mask(text: string): string {
  return (
    text
      // Online-banking logins and customer IDs, even when they are only letters.
      .replace(LOGIN, (_, label: string, gap: string) => `${label}${gap}[login hidden]`)
      // The machine-readable lines of a passport or ID card.
      .split("\n")
      .map((l) => ((l.match(/[<«]/g)?.length ?? 0) >= 3 && l.replace(/\s/g, "").length >= 25 ? "[ID lines hidden]" : l))
      .join("\n")
      // IBAN, with or without spaces.
      .replace(/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?\b/g, "[IBAN hidden]")
      // German tax number (Steuernummer) like 203/123/45678.
      .replace(/\b\d{2,3}\/\d{3,4}\/\d{4,5}\b/g, "[tax number hidden]")
      // Tax ID (11 digits, maybe grouped) and other long numbers: accounts, cards, phone numbers.
      .replace(/(?<![\d.,])\d(?:[ ]?\d){7,}(?![\d.,]\d)/g, "[number hidden]")
      // Health insurance number (KVNR), and ID or passport numbers: letters mixed with digits.
      .replace(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,12}\b/g, "[number hidden]")
  );
}
