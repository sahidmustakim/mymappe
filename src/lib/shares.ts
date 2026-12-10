/*
 * Share cards: a link and QR code for a file, a folder or your profile card.
 * Shared by the browser and the server, so both check input the same way.
 */

export type ShareKind = "file" | "folder" | "profile";

/* v1.2 Card designs: one look per reason you share. "documents" is the original bank card. */
export type CardDesign = "documents" | "ticket" | "postcard" | "work" | "personal" | "minimal";
export const CARD_DESIGNS: ReadonlyArray<{ key: CardDesign; label: string; hint: string; photo: boolean; soft: boolean }> = [
  { key: "documents", label: "Documents", hint: "A bank card. For IDs, contracts, letters.", photo: false, soft: true },
  { key: "work", label: "Work", hint: "A business card. For job applications.", photo: false, soft: false },
  { key: "postcard", label: "Photos", hint: "A postcard. Opens as a gallery.", photo: true, soft: true },
  { key: "ticket", label: "Travel", hint: "A boarding pass. Tickets, bookings, insurance.", photo: true, soft: true },
  { key: "personal", label: "Personal", hint: "Round and playful. For friends and family.", photo: true, soft: true },
  { key: "minimal", label: "Minimal", hint: "Dark, just a dot of colour. For quick links.", photo: false, soft: false },
];
export const isDesign = (v: unknown): v is CardDesign => CARD_DESIGNS.some((d) => d.key === v);

/** Strong colours work on every design; soft ones only where the card itself is coloured. */
export const STRONG_COLORS = [
  ["Blue", "#3D7BFA"], ["Green", "#2FA84F"], ["Coral", "#E8552F"], ["Purple", "#7A5AF0"], ["Teal", "#0E9F8E"], ["Rose", "#D9456F"], ["Amber", "#D9900F"], ["Navy", "#1C3041"],
] as const;
export const SOFT_COLORS = [
  ["Sky", "#DCEAFA"], ["Peach", "#FFE9DF"], ["Mint", "#DCF1E5"], ["Lilac", "#EAE4FA"], ["Butter", "#FFF1C9"], ["Ivory", "#FCF8EE"],
] as const;
/** True when dark text reads better than white on this colour. */
export function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) > 0.36;
}

/** Where a cover photo sits: zoom 1 to 3, x and y 0 to 1 (0.5 is centred). */
export type CardCover = { fileId: string; zoom: number; x: number; y: number };
/** The extra words a design prints. All short, all optional. */
export type CardDetails = Partial<{
  from: string; to: string; city: string; dest: string; dates: string; count: string; role: string; label: string; forWho: string;
  cover: CardCover;
}>;
export const DETAIL_FIELDS: Record<CardDesign, ReadonlyArray<{ key: Exclude<keyof CardDetails, "cover">; label: string; max: number; placeholder: string }>> = {
  documents: [],
  work: [
    { key: "role", label: "Role or field", max: 40, placeholder: "Researcher · Essen, Germany" },
    { key: "label", label: "Label", max: 16, placeholder: "APPLICATION" },
  ],
  postcard: [
    { key: "count", label: "Photo count", max: 18, placeholder: "42 photos" },
    { key: "dates", label: "Dates", max: 30, placeholder: "12 – 18 June 2027" },
  ],
  ticket: [
    { key: "from", label: "From", max: 4, placeholder: "DUS" },
    { key: "to", label: "To", max: 4, placeholder: "LIS" },
    { key: "city", label: "Departure city", max: 20, placeholder: "Düsseldorf" },
    { key: "dest", label: "Arrival city", max: 20, placeholder: "Lisbon" },
    { key: "dates", label: "Trip dates", max: 30, placeholder: "12 – 18 June 2027" },
  ],
  personal: [{ key: "forWho", label: "For", max: 20, placeholder: "Anna" }],
  minimal: [],
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
/** Keeps only the fields the design uses, cleaned and cut to length. Unknown keys are dropped. */
export function parseDetails(design: CardDesign, v: unknown): CardDetails | null {
  if (v == null) return {};
  if (typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const out: CardDetails = {};
  for (const f of DETAIL_FIELDS[design]) {
    const t = clean(o[f.key], f.max);
    if (t) out[f.key] = t;
  }
  const c = o.cover as Record<string, unknown> | null | undefined;
  if (c != null) {
    if (typeof c !== "object" || typeof c.fileId !== "string" || !UUID_RE.test(c.fileId)) return null;
    if (CARD_DESIGNS.find((d) => d.key === design)?.photo) out.cover = { fileId: c.fileId, zoom: num(c.zoom, 1, 3, 1), x: num(c.x, 0, 1, 0.5), y: num(c.y, 0, 1, 0.5) };
  }
  return out;
}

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
  design: CardDesign;
  details: CardDetails;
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
  design: CardDesign;
  details: CardDetails;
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
  /** Design and details always travel together: details are checked against the design. */
  design: CardDesign;
  details: CardDetails;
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
  const design = o.design == null ? "documents" : o.design;
  if (!isDesign(design)) return null;
  const details = parseDetails(design, o.details);
  if (!details) return null;
  return {
    design,
    details,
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
  if ("design" in o || "details" in o) {
    if (!isDesign(o.design)) return null;
    const details = parseDetails(o.design, o.details);
    if (!details) return null;
    p.design = o.design;
    p.details = details;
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
