import type { CSSProperties, ReactNode } from "react";
import { expiryLabel, isLight, shareState, type CardCover, type CardDesign, type CardDetails, type Share, type ShareKind } from "@/lib/shares";
import Frost from "./Frost";
import QrCode from "./QrCode";

/*
 * A share card on screen, in any of the six designs. The PNG download (lib/card.ts) draws the same layouts.
 * Sizes are in cqw (the card's own width), so a card looks the same in a list and in the sheet.
 */

const KIND_LABEL = { file: "File", folder: "Folder", profile: "Profile card" } as const;
export const plainTitle = (t: string) => t.replace(/\.[A-Za-z0-9]{1,6}$/, "") || t;
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .filter((c) => c && /\p{L}/u.test(c))
    .slice(0, 2)
    .join("")
    .toUpperCase() || "M";

/** The width-to-height shape of the photo on each design that has one. */
export const COVER_ASPECT: Partial<Record<CardDesign, number>> = { ticket: 2.66, postcard: 2.44, personal: 1.38 };

export const SnowIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6 12 7l2.4-2.4M9.6 19.4 12 17l2.4 2.4M3.7 10.6l3.3.9-.9 3.3M20.3 13.4l-3.3-.9.9-3.3M6.1 9.2 7 12.5l-3.3.9M17.9 14.8 17 11.5l3.3-.9" />
  </svg>
);

/**
 * Only photo addresses Mappe makes itself: its own paths (/api/files/…, /s/…) or the demo's in-browser blob: links.
 * The address is rebuilt from its parts, each one escaped, so no outside or script address can ever reach an <img>.
 */
const OWN_PATH = /^\/(api\/files|s)((?:\/[A-Za-z0-9_-]+)+)(\?download=1)?$/;
const OWN_BLOB = /^blob:(https?:\/\/[^/\s]+)\/([A-Za-z0-9-]+)$/;
export function safeImageSrc(src: string | null | undefined): string | null {
  if (typeof src !== "string") return null;
  const p = OWN_PATH.exec(src);
  if (p) {
    const parts = p[2].split("/").filter(Boolean).map((x) => encodeURIComponent(x));
    return `/${p[1] === "s" ? "s" : "api/files"}/${parts.join("/")}${p[3] ? "?download=1" : ""}`;
  }
  const b = OWN_BLOB.exec(src);
  // A blob: link only works on the page that made it, so it must be this page's own origin.
  if (b && typeof window !== "undefined" && b[1] === window.location.origin) return `blob:${window.location.origin}/${encodeURIComponent(b[2])}`;
  return null;
}

/** A cropped photo: same maths as the PNG, so what you set is what you download. */
export function Cover({ src: raw, cover, className }: { src: string | null; cover?: CardCover; className?: string }) {
  const src = safeImageSrc(raw);
  if (!src || !cover) return <span className={`cv-ph ${className ?? ""}`} aria-hidden />;
  const pos = `${cover.x * 100}% ${cover.y * 100}%`;
  return (
    <span className={`cv ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} style={{ objectPosition: pos, transformOrigin: pos, transform: `scale(${cover.zoom})` }} />
    </span>
  );
}

const lenClass = (t: string, steps: [number, number, number]) => (t.length > steps[2] ? "xl" : t.length > steps[1] ? "l" : t.length > steps[0] ? "m" : undefined);

export type CardFaceProps = {
  share?: Share | null;
  url: string | null;
  kind: ShareKind;
  title: string;
  color: string;
  owner: string | null;
  design?: CardDesign;
  details?: CardDetails;
  /** The cover photo's address, when the design has one and it is set. */
  coverSrc?: string | null;
  /** Plays the "printing" animation: a light sweep and the QR drawing itself in. */
  minted?: boolean;
  small?: boolean;
};

export function ShareCardView({ share, url, kind, title, color, owner, design = "documents", details = {}, coverSrc = null, minted = false, small = false }: CardFaceProps) {
  const state = share ? shareState(share) : "active";
  const shown = (kind === "file" ? plainTitle(title) : title) || "Untitled";
  const lock = share ? `${expiryLabel(share.expiresAt)}${share.hasPin ? " · PIN" : ""}` : "New link";
  const light = design !== "work" && design !== "minimal" && isLight(color);
  const qr = (
    <div className="sc-qr">
      {url ? <QrCode value={url} label={`QR code for ${shown}`} className={minted ? "reveal" : ""} /> : <span className="sc-qph" aria-hidden />}
    </div>
  );

  let face: ReactNode;
  switch (design) {
    case "work": {
      const name = owner || shown;
      face = (
        <>
          <span className="wk-mono" aria-hidden>
            {initials(name)}
          </span>
          <span className="wk-label">{details.label || "Mappe"}</span>
          <div className="wk-main">
            <b className="wk-name" data-len={lenClass(name, [18, 26, 36])}>
              {name}
            </b>
            {details.role && <span className="wk-role">{details.role}</span>}
            <i className="wk-line" aria-hidden />
            {owner && <span className="wk-what">{shown}</span>}
          </div>
          {qr}
        </>
      );
      break;
    }
    case "postcard":
      face = (
        <>
          <Cover src={coverSrc} cover={details.cover} className="pc-photo" />
          <span className="sc-pill">Mappe / Postcard</span>
          <div className="pc-text">
            <b className="pc-title" data-len={lenClass(shown, [16, 24, 32])}>
              {shown}
            </b>
            <span className="pc-meta">{[details.count, details.dates].filter(Boolean).join("  /  ") || (owner ? `Shared by ${owner}` : lock)}</span>
          </div>
          {qr}
        </>
      );
      break;
    case "ticket":
      face = (
        <>
          <div className="tk-main">
            <Cover src={coverSrc} cover={details.cover} className="tk-photo" />
            <span className="sc-pill">Mappe / Trip pass</span>
            {details.from || details.to ? (
              <div className="tk-route">
                <span>
                  <b>{details.from || "···"}</b>
                  <small>{details.city}</small>
                </span>
                <svg viewBox="-44 -40 100 80" aria-hidden>
                  <path d="M-42 -5 L-40 -17 L-30 -17 L-20 -6 L-6 -6 L-21 -38 L-10 -38 L14 -7 L34 -7 Q54 0 34 7 L14 7 L-10 38 L-21 38 L-6 6 L-20 6 L-30 17 L-40 17Z" />
                </svg>
                <span>
                  <b>{details.to || "···"}</b>
                  <small>{details.dest}</small>
                </span>
              </div>
            ) : (
              <b className="tk-solo" data-len={lenClass(shown, [14, 22, 30])}>
                {shown}
              </b>
            )}
            <div className="tk-foot">
              <span>
                <small>Travel dates</small>
                <b>{details.dates || "Any time"}</b>
              </span>
              <span>
                <small>{details.from || details.to ? "Trip" : "Shared by"}</small>
                <b>{details.from || details.to ? shown : owner || "Mappe"}</b>
              </span>
            </div>
          </div>
          <div className="tk-stub">
            <b>mappe</b>
            <small>Trip documents</small>
            {qr}
            <span>
              <b>Scan to open</b>
              <small>{lock}</small>
            </span>
          </div>
        </>
      );
      break;
    case "personal":
      face = (
        <>
          <i className="ps-blob" aria-hidden />
          <i className="ps-dot" aria-hidden />
          <i className="ps-dot2" aria-hidden />
          <span className="ps-polaroid" aria-hidden>
            <Cover src={coverSrc} cover={details.cover} className="ps-photo" />
          </span>
          <span className="ps-heart" aria-hidden>
            <svg viewBox="0 0 24 24">
              <path d="M12 21s-7-4.5-9-9.5C1.6 7.8 4 4.5 7.3 4.5c2 0 3.4 1.1 4.7 2.7 1.3-1.6 2.7-2.7 4.7-2.7 3.3 0 5.7 3.3 4.3 7C19 16.5 12 21 12 21z" />
            </svg>
          </span>
          <div className="ps-text">
            {(details.forWho || owner) && <span>{details.forWho ? `For ${details.forWho}` : `From ${owner}`}</span>}
            <b data-len={lenClass(shown, [12, 20, 28])}>{shown}</b>
          </div>
          {qr}
        </>
      );
      break;
    case "minimal":
      face = (
        <>
          <span className="mn-top">
            <i aria-hidden /> mappe / share
          </span>
          <div className="mn-main">
            <b data-len={lenClass(shown, [14, 22, 30])}>{shown}</b>
            <span>
              {lock.toLowerCase()}
              {owner ? ` · ${owner}` : ""}
            </span>
          </div>
          {qr}
        </>
      );
      break;
    default:
      face = (
        <>
          <div className="sc-top">
            <b>Mappe</b>
            <span className="mono">{KIND_LABEL[kind].toUpperCase()}</span>
          </div>
          <span className="sc-chip" aria-hidden />
          <div className="sc-bot">
            <b className="sc-title" data-len={lenClass(shown, [16, 22, 34])}>
              {shown}
            </b>
            {owner && <span>Shared by {owner}</span>}
            <span className="mono">{lock.toUpperCase()}</span>
          </div>
          {qr}
        </>
      );
  }

  return (
    <div
      className={`scard d-${design} ${state}${light ? " light" : ""}${minted ? " minted" : ""}${small ? " small" : ""}`}
      style={{ "--c": color } as CSSProperties}
      data-design={design}
    >
      {face}
      <Frost className={state === "frozen" ? "on" : ""} />
      {state === "frozen" && (
        <span className="sc-freeze">
          <SnowIcon /> Frozen
        </span>
      )}
    </div>
  );
}
