/*
 * Share cards: a link and QR code for a file, a folder or your profile card.
 * Shared by the browser and the server, so both check input the same way.
 */

export type ShareKind = "file" | "folder" | "profile";

export type Share = {
  id: string;
  /** The public part of the link: /s/<slug>. Random and unguessable. */
  slug: string;
  kind: ShareKind;
  /** The shared file or folder. Null for the profile card. */
  targetId: string | null;
  title: string;
  note: string | null;
  color: string;
  /** The name visitors see. Your email is never shown. */
  ownerName: string | null;
  allowDownload: boolean;
  hasPin: boolean;
  expiresAt: number | null;
  frozen: boolean;
  freezeMessage: string | null;
  revoked: boolean;
  views: number;
  createdAt: number;
};

export type ExpiryKey = "1h" | "24h" | "7d" | "30d" | "never";
export const EXPIRY: ReadonlyArray<{ key: ExpiryKey; label: string; ms: number | null }> = [
  { key: "1h", label: "1 hour", ms: 3_600_000 },
  { key: "24h", label: "24 hours", ms: 86_400_000 },
  { key: "7d", label: "7 days", ms: 7 * 86_400_000 },
  { key: "30d", label: "30 days", ms: 30 * 86_400_000 },
  { key: "never", label: "Never", ms: null },
];
export const expiresFrom = (key: ExpiryKey, now = Date.now()) => {
  const e = EXPIRY.find((x) => x.key === key);
  return e?.ms ? now + e.ms : null;
};

export type ShareInput = {
  kind: ShareKind;
  targetId: string | null;
  title: string;
  note: string | null;
  color: string;
  ownerName: string | null;
  allowDownload: boolean;
  /** Exactly 6 digits, or null for no PIN. */
  pin: string | null;
  expiresIn: ExpiryKey;
};

/** What can change on an existing share. A pin of "" removes it. */
export type SharePatch = Partial<{
  title: string;
  note: string | null;
  color: string;
  ownerName: string | null;
  allowDownload: boolean;
  pin: string | null;
  expiresIn: ExpiryKey;
  frozen: boolean;
  freezeMessage: string | null;
}>;

/**
 * What the QR scanner learns about a scanned share link: only what its public page shows
 * before the PIN. "off" covers turned off, deleted and unknown links alike.
 */
export type ShareCheck =
  | { state: "off" }
  | {
      state: "active" | "frozen" | "expired";
      kind: ShareKind;
      title: string;
      ownerName: string | null;
      color: string;
      hasPin: boolean;
      expiresAt: number | null;
      /** Null while a PIN guards the link. */
      allowDownload: boolean | null;
      freezeMessage: string | null;
      /** The link is one of yours. */
      own: boolean;
    };

/** Builds the check from a share, keeping to what a visitor may see. */
export function toShareCheck(s: Share, state: ShareState | "missing", own: boolean): ShareCheck {
  if (state === "revoked" || state === "missing") return { state: "off" };
  return {
    state,
    kind: s.kind,
    title: s.title,
    ownerName: s.ownerName,
    color: s.color,
    hasPin: s.hasPin,
    expiresAt: s.expiresAt,
    allowDownload: s.hasPin && !own ? null : s.allowDownload,
    freezeMessage: state === "frozen" ? s.freezeMessage || DEFAULT_FREEZE_MESSAGE : null,
    own,
  };
}

export const DEFAULT_FREEZE_MESSAGE = "This link is paused right now. Try again in a few hours.";
export const MAX_FREEZE = 280;
export const MAX_NOTE = 280;

export type ShareState = "active" | "frozen" | "expired" | "revoked";
export function shareState(s: Pick<Share, "revoked" | "frozen" | "expiresAt">, now = Date.now()): ShareState {
  if (s.revoked) return "revoked";
  if (s.expiresAt !== null && s.expiresAt <= now) return "expired";
  if (s.frozen) return "frozen";
  return "active";
}

/** "Expires in 3 days", "Expires in 5 hours", "No expiry". */
export function expiryLabel(expiresAt: number | null, now = Date.now()) {
  if (expiresAt === null) return "No expiry";
  const ms = expiresAt - now;
  if (ms <= 0) return "Expired";
  const h = Math.ceil(ms / 3_600_000);
  if (h < 48) return `Expires in ${h} ${h === 1 ? "hour" : "hours"}`;
  const d = Math.round(ms / 86_400_000);
  return `Expires in ${d} days`;
}

export type ProfileLink = { label: string; url: string };
/** What the public profile card shows. Phone numbers and email are never printed on the page. */
export type CardShow = { headline: boolean; whatsapp: boolean; email: boolean; links: boolean };
export type Profile = { name: string; headline: string; links: ProfileLink[]; color: string; email: string; show: CardShow };
export const MAX_LINKS = 12;
export const DEFAULT_SHOW: CardShow = { headline: true, whatsapp: false, email: false, links: true };
export const EMPTY_PROFILE: Profile = { name: "", headline: "", links: [], color: "#3D7BFA", email: "", show: DEFAULT_SHOW };
export const isEmail = (v: unknown): v is string => typeof v === "string" && v.length <= 120 && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(v);

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
/** A new PIN: exactly 6 digits. */
export const isPin = (v: unknown): v is string => typeof v === "string" && /^\d{6}$/.test(v);
/** What a visitor may type: 4 to 6 digits, so PINs set before 6 became the rule still open. */
export const isPinAttempt = (v: unknown): v is string => typeof v === "string" && /^\d{4,6}$/.test(v);
const isExpiry = (v: unknown): v is ExpiryKey => EXPIRY.some((e) => e.key === v);

/** Only plain web links, mail and phone. Never javascript: or data:. */
export function safeUrl(v: unknown): string | null {
  const s = clean(v, 500);
  if (!s) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return ["https:", "http:", "mailto:", "tel:"].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

export function parseShareInput(b: unknown): ShareInput | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const kind = o.kind;
  if (kind !== "file" && kind !== "folder" && kind !== "profile") return null;
  const targetId = kind === "profile" ? null : typeof o.targetId === "string" ? o.targetId : null;
  if (kind !== "profile" && !targetId) return null;
  const title = clean(o.title, 80);
  if (!title || !isHex(o.color) || !isExpiry(o.expiresIn)) return null;
  if (o.pin != null && o.pin !== "" && !isPin(o.pin)) return null;
  return {
    kind,
    targetId,
    title,
    note: clean(o.note, MAX_NOTE) || null,
    color: o.color,
    ownerName: clean(o.ownerName, 60) || null,
    allowDownload: o.allowDownload === true && kind !== "profile",
    pin: isPin(o.pin) ? o.pin : null,
    expiresIn: o.expiresIn,
  };
}

export function parseSharePatch(b: unknown): SharePatch | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const p: SharePatch = {};
  if ("title" in o) {
    const t = clean(o.title, 80);
    if (!t) return null;
    p.title = t;
  }
  if ("note" in o) p.note = clean(o.note, MAX_NOTE) || null;
  if ("color" in o) {
    if (!isHex(o.color)) return null;
    p.color = o.color;
  }
  if ("ownerName" in o) p.ownerName = clean(o.ownerName, 60) || null;
  if ("allowDownload" in o) p.allowDownload = o.allowDownload === true;
  if ("pin" in o) {
    if (o.pin === null || o.pin === "") p.pin = null;
    else if (isPin(o.pin)) p.pin = o.pin;
    else return null;
  }
  if ("expiresIn" in o) {
    if (!isExpiry(o.expiresIn)) return null;
    p.expiresIn = o.expiresIn;
  }
  if ("frozen" in o) p.frozen = o.frozen === true;
  if ("freezeMessage" in o) p.freezeMessage = clean(o.freezeMessage, MAX_FREEZE) || null;
  return Object.keys(p).length ? p : null;
}

export function parseProfile(b: unknown): Profile | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  if (!isHex(o.color)) return null;
  const links = Array.isArray(o.links) ? o.links : [];
  const out: ProfileLink[] = [];
  for (const l of links.slice(0, MAX_LINKS)) {
    const label = clean((l as ProfileLink)?.label, 40);
    const url = safeUrl((l as ProfileLink)?.url);
    if (label && url) out.push({ label, url });
  }
  const email = clean(o.email, 120);
  if (email && !isEmail(email)) return null;
  const s = (o.show && typeof o.show === "object" ? o.show : {}) as Record<string, unknown>;
  const show: CardShow = { headline: s.headline !== false, whatsapp: s.whatsapp === true, email: s.email === true && !!email, links: s.links !== false };
  return { name: clean(o.name, 60), headline: clean(o.headline, 140), links: out, color: o.color, email, show };
}

export const shareUrl = (origin: string, slug: string) => `${origin}/s/${slug}`;
