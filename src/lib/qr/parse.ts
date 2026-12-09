import { ibanOk } from "@/lib/smart/extract";

/** What a scanned QR code holds, decided on the device before anything is opened. */
export type QrResult =
  /** A share link of this Mappe. Its state is checked with the server next. */
  | { kind: "mappe"; url: string; slug: string }
  /** An address made to look like this Mappe: never opened from the scanner. */
  | { kind: "fake"; url: string; host: string; own: string; mark: [number, number] }
  | { kind: "web"; url: string; host: string; secure: boolean }
  | { kind: "bank"; name: string; iban: string; ibanOk: boolean; bic: string; amount: string; reference: string }
  | { kind: "wifi"; ssid: string; password: string; security: string; hidden: boolean }
  | { kind: "text"; text: string };

const SLUG = /^\/s\/([A-Za-z0-9_-]{10,40})(?:\/.*)?$/;

/** Edit distance, for "looks almost like your address". Small strings only. */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

/** The part of `host` that differs from `own`, as [start, end) in `host`. */
export function differs(host: string, own: string): [number, number] {
  let p = 0;
  while (p < host.length && p < own.length && host[p] === own[p]) p++;
  let s = 0;
  while (s < host.length - p && s < own.length - p && host[host.length - 1 - s] === own[own.length - 1 - s]) s++;
  return [p, Math.max(p, host.length - s)];
}

/** True when `host` is not `own` but is made to be mistaken for it. */
export function looksLike(host: string, own: string, path = "/") {
  if (host === own) return false;
  const label = own.split(".")[0];
  if (/^xn--|\.xn--/.test(host)) return true;
  if (label.length >= 4 && label !== "localhost" && host.includes(label)) return true;
  if (own.includes(".") && distance(host, own) <= 3) return true;
  // Someone else's address with a Mappe-style share path and "mappe" in it.
  return /mappe/i.test(host) && SLUG.test(path);
}

function wifi(text: string): QrResult | null {
  if (!/^WIFI:/i.test(text)) return null;
  const fields: Record<string, string> = {};
  // Fields are K:value; with \ escaping ; , : and \ itself.
  const body = text.slice(5);
  let key = "";
  let val = "";
  let inKey = true;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "\\" && i + 1 < body.length) {
      i++;
      if (inKey) key += body[i];
      else val += body[i];
    } else if (inKey && c === ":") inKey = false;
    else if (!inKey && c === ";") {
      if (key) fields[key.toUpperCase()] = val;
      key = val = "";
      inKey = true;
    } else if (inKey) key += c;
    else val += c;
  }
  if (key && !inKey) fields[key.toUpperCase()] = val;
  if (!fields.S) return null;
  const t = (fields.T || "").toUpperCase();
  return { kind: "wifi", ssid: fields.S, password: fields.P ?? "", security: t === "NOPASS" || !t ? "None" : t, hidden: fields.H === "true" };
}

/** EPC "GiroCode" bank transfer codes (BCD, version 001 or 002, SCT). */
function bank(text: string): QrResult | null {
  const l = text.split(/\r?\n/);
  if (l[0]?.trim() !== "BCD" || l[3]?.trim() !== "SCT") return null;
  const iban = (l[6] ?? "").replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(iban)) return null;
  const m = /^EUR(\d+(?:\.\d{1,2})?)$/.exec((l[7] ?? "").trim());
  const amount = m ? `${Number(m[1]).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €` : "";
  return {
    kind: "bank",
    name: (l[5] ?? "").trim(),
    iban,
    ibanOk: ibanOk(iban),
    bic: (l[4] ?? "").trim(),
    amount,
    reference: ((l[9] ?? "").trim() || (l[10] ?? "").trim()).slice(0, 140),
  };
}

/**
 * Decides what a code is. `ownOrigin` is this Mappe's address (location.origin):
 * only links to it can be checked, and only those can turn green.
 */
export function parseQr(raw: string, ownOrigin: string): QrResult {
  const text = raw.trim();
  const special = wifi(text) ?? bank(text);
  if (special) return special;

  if (/^https?:\/\//i.test(text) && !/\s/.test(text)) {
    let u: URL | null = null;
    try {
      u = new URL(text);
    } catch {
      /* not a usable address: shown as text */
    }
    if (u && u.hostname) {
      const own = new URL(ownOrigin);
      const host = u.hostname.toLowerCase();
      const slug = SLUG.exec(u.pathname);
      if (host === own.hostname && u.port === own.port && slug && (u.protocol === "https:" || own.protocol === "http:"))
        return { kind: "mappe", url: u.href, slug: slug[1] };
      if (looksLike(host, own.hostname, u.pathname) || /^\d+\.\d+\.\d+\.\d+$/.test(host) && SLUG.test(u.pathname))
        return { kind: "fake", url: u.href, host, own: own.hostname, mark: differs(host, own.hostname) };
      return { kind: "web", url: u.href, host: host.replace(/^www\./, ""), secure: u.protocol === "https:" };
    }
  }
  return { kind: "text", text: text.slice(0, 2000) };
}
