"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { downloadCard } from "@/lib/card";
import {
  DEFAULT_FREEZE_MESSAGE,
  EXPIRY,
  MAX_FREEZE,
  expiryLabel,
  shareState,
  shareUrl,
  type ExpiryKey,
  type Share,
  type ShareKind,
  type SharePatch,
} from "@/lib/shares";
import type { FolderStore } from "@/lib/storage/types";
import Sheet from "@/components/files/Sheet";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import Countdown from "./Countdown";
import Frost from "./Frost";
import QrCode from "./QrCode";

export type ShareTarget = { kind: ShareKind; id: string | null; name: string; color: string };

const PlusSmallIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const KIND_LABEL = { file: "File", folder: "Folder", profile: "Profile card" } as const;
const STATE_LABEL = { active: "Active", frozen: "Frozen", expired: "Expired", revoked: "Turned off" } as const;
export const plainTitle = (t: string) => t.replace(/\.[A-Za-z0-9]{1,6}$/, "") || t;

/* Small line icons for the action buttons. */
const I = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const CopyIcon = () => (
  <I>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
    <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
  </I>
);
const CardIcon = () => (
  <I>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="M12 9.5v5M9.8 12.4 12 14.6l2.2-2.2" />
  </I>
);
export const SnowIcon = () => (
  <I>
    <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6 12 7l2.4-2.4M9.6 19.4 12 17l2.4 2.4M3.7 10.6l3.3.9-.9 3.3M20.3 13.4l-3.3-.9.9-3.3M6.1 9.2 7 12.5l-3.3.9M17.9 14.8 17 11.5l3.3-.9" />
  </I>
);
const SunIcon = () => (
  <I>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
  </I>
);
const GearIcon = () => (
  <I>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </I>
);
const ShareOutIcon = () => (
  <I>
    <path d="M12 15V3.5M8 7.5l4-4 4 4M5 11.5v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </I>
);

/** The bank-card look, on screen. The PNG download draws the same card at print size. */
export function ShareCardView({
  share,
  url,
  kind,
  title,
  color,
  owner,
  minted = false,
  small = false,
}: {
  share?: Share | null;
  url: string | null;
  kind: ShareKind;
  title: string;
  color: string;
  owner: string | null;
  /** Plays the "printing" animation: a light sweep and the QR drawing itself in. */
  minted?: boolean;
  small?: boolean;
}) {
  const state = share ? shareState(share) : "active";
  const shown = kind === "file" ? plainTitle(title) : title;
  return (
    <div className={`scard ${state}${minted ? " minted" : ""}${small ? " small" : ""}`} style={{ "--c": color } as CSSProperties}>
      <div className="sc-top">
        <b>Mappe</b>
        <span className="mono">{KIND_LABEL[kind].toUpperCase()}</span>
      </div>
      <span className="sc-chip" aria-hidden />
      <div className="sc-bot">
        <b className="sc-title" data-len={shown.length > 34 ? "xl" : shown.length > 22 ? "l" : shown.length > 16 ? "m" : undefined}>
          {shown || "Untitled"}
        </b>
        {owner && <span>Shared by {owner}</span>}
        <span className="mono">
          {share ? expiryLabel(share.expiresAt).toUpperCase() : "NEW LINK"}
          {share?.hasPin ? " · PIN" : ""}
        </span>
      </div>
      <div className="sc-qr">
        {url ? <QrCode value={url} label={`QR code for ${shown}`} className={minted ? "reveal" : ""} /> : <span className="sc-qph" aria-hidden />}
      </div>
      <Frost className={state === "frozen" ? "on" : ""} />
      {state === "frozen" && (
        <span className="sc-freeze">
          <SnowIcon /> Frozen
        </span>
      )}
    </div>
  );
}

type Props = {
  store: FolderStore;
  target: ShareTarget;
  existing: Share | null;
  defaultOwner: string | null;
  onClose: () => void;
  onChange: (share: Share, removed?: boolean) => void;
  say: (msg: string) => void;
};

type View = "main" | "freeze" | "settings";

export default function ShareSheet({ store, target, existing, defaultOwner, onClose, onChange, say }: Props) {
  const [share, setShare] = useState<Share | null>(existing);
  const [title, setTitle] = useState(existing?.title ?? (target.kind === "file" ? plainTitle(target.name) : target.name));
  const [note, setNote] = useState(existing?.note ?? "");
  const [owner, setOwner] = useState(existing?.ownerName ?? defaultOwner ?? "");
  const [expiry, setExpiry] = useState<ExpiryKey>(target.kind === "profile" ? "never" : "7d");
  const [download, setDownload] = useState(existing?.allowDownload ?? false);
  const [pin, setPin] = useState("");
  const [freezeMsg, setFreezeMsg] = useState(existing?.freezeMessage ?? "");
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [view, setView] = useState<View>("main");
  const [minted, setMinted] = useState(false);
  /** The create form keeps one row open at a time. */
  const [row, setRow] = useState<"exp" | "pin" | null>(null);
  const [more, setMore] = useState(false);

  const url = share ? shareUrl(window.location.origin, share.slug) : null;
  const pinOk = pin === "" || /^\d{6}$/.test(pin);

  const run = async (work: () => Promise<Share | void>, done?: string) => {
    setBusy(true);
    try {
      const s = await work();
      if (s) {
        setShare(s);
        onChange(s);
      }
      if (done) say(done);
      return true;
    } catch (e) {
      say(e instanceof Error ? e.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const update = (p: SharePatch, done: string) => (share ? run(() => store.updateShare(share.id, p), done) : Promise.resolve(false));

  const create = async () => {
    const ok = await run(
      () =>
        store.createShare({
          kind: target.kind,
          targetId: target.id,
          title: title.trim() || target.name,
          note: note.trim() || null,
          color: target.color,
          ownerName: owner.trim() || null,
          allowDownload: download,
          pin: pin || null,
          expiresIn: expiry,
        }),
      "Link ready",
    );
    setPin("");
    if (ok) setMinted(true);
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied");
    } catch {
      say(url);
    }
  };

  const state = share ? shareState(share) : null;
  const live = state === "active" || state === "frozen";
  const shown = target.kind === "file" ? plainTitle(share?.title ?? title) : (share?.title ?? title);
  const card = (small = false) => (
    <ShareCardView share={share} url={url} kind={target.kind} title={share?.title ?? title} color={target.color} owner={share ? share.ownerName : owner.trim() || null} minted={minted} small={small} />
  );

  /* ---------- Freeze: its own frosty screen, like pausing a bank card ---------- */
  if (share && view === "freeze")
    return (
      <Sheet label="Freeze link" onClose={onClose} className="sharesheet freezesheet">
        <Frost className="on bg" />
        <div className="vhead">
          <button type="button" className="ib" aria-label="Back" onClick={() => setView("main")}>
            <ChevronLeftIcon />
          </button>
          <h2>Freeze link</h2>
          <span />
        </div>
        <div className="fz-card">{card(true)}</div>
        <div className="fz-text">
          <h3>“{shown}” will be paused</h3>
          <p>The link and the QR stop working until you unfreeze them. Visitors see your message instead. Nothing is deleted.</p>
        </div>
        <label className="field">
          <span>Message for visitors</span>
          <textarea rows={2} maxLength={MAX_FREEZE} value={freezeMsg} placeholder={DEFAULT_FREEZE_MESSAGE} onChange={(e) => setFreezeMsg(e.target.value)} />
        </label>
        <div className="fz-acts">
          <button
            className="pill dark big"
            type="button"
            disabled={busy}
            onClick={async () => {
              if (await update({ frozen: true, freezeMessage: freezeMsg.trim() || null }, "Link frozen")) setView("main");
            }}
          >
            <SnowIcon /> Freeze link
          </button>
          <button className="pill big" type="button" onClick={() => setView("main")}>
            Cancel
          </button>
        </div>
      </Sheet>
    );

  /* ---------- Settings: one quiet list, nothing squeezed ---------- */
  if (share && view === "settings")
    return (
      <Sheet label="Link settings" onClose={onClose} className="sharesheet">
        <div className="vhead">
          <button type="button" className="ib" aria-label="Back" onClick={() => setView("main")}>
            <ChevronLeftIcon />
          </button>
          <h2>Settings</h2>
          <span />
        </div>
        <section className="sgroup">
          <h3>Link works for</h3>
          <p>From now. The current time left: {share.expiresAt ? <Countdown expiresAt={share.expiresAt} /> : "no expiry"}.</p>
          <div className="chips five">
            {EXPIRY.map((e) => (
              <button key={e.key} type="button" disabled={busy} onClick={() => update({ expiresIn: e.key }, e.key === "never" ? "No expiry" : `Works for ${e.label}`)}>
                {e.label}
              </button>
            ))}
          </div>
        </section>
        {share.kind !== "profile" && (
          <section className="sgroup">
            <label className="switch">
              <span>
                <b>Allow download</b>
                <small>Visitors can always view. Turn on to let them save a copy.</small>
              </span>
              <input type="checkbox" checked={share.allowDownload} disabled={busy} onChange={(e) => update({ allowDownload: e.target.checked }, e.target.checked ? "Download on" : "Download off")} />
              <i aria-hidden />
            </label>
          </section>
        )}
        <section className="sgroup">
          <h3>PIN</h3>
          <p>{share.hasPin ? "A PIN is on. Set a new one or remove it." : "Visitors type a 6 digit PIN before the link opens."}</p>
          <div className="slink">
            <input value={pin} inputMode="numeric" maxLength={6} placeholder={share.hasPin ? "New PIN" : "Set a PIN"} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} aria-label="PIN" />
            <button className="pill dark" type="button" disabled={busy || !/^\d{6}$/.test(pin)} onClick={() => update({ pin }, "PIN saved").then(() => setPin(""))}>
              Save
            </button>
          </div>
          {share.hasPin && (
            <button className="linkbtn danger" type="button" disabled={busy} onClick={() => update({ pin: null }, "PIN removed")}>
              Remove PIN
            </button>
          )}
        </section>
        <section className="sgroup">
          <h3>Message while frozen</h3>
          <textarea className="ta" rows={2} maxLength={MAX_FREEZE} value={freezeMsg} placeholder={DEFAULT_FREEZE_MESSAGE} aria-label="Message while frozen" onChange={(e) => setFreezeMsg(e.target.value)} />
          {(freezeMsg.trim() || null) !== share.freezeMessage && (
            <button className="pill" type="button" disabled={busy} onClick={() => update({ freezeMessage: freezeMsg.trim() || null }, "Message saved")}>
              Save message
            </button>
          )}
        </section>
      </Sheet>
    );

  return (
    <Sheet label={`Share ${target.name}`} onClose={onClose} className="sharesheet">
      <div className="shead">
        <h2>{share ? "Share card" : `Share ${KIND_LABEL[target.kind].toLowerCase()}`}</h2>
        {state && <span className={`sstate ${state}`}>{STATE_LABEL[state]}</span>}
      </div>

      {card()}

      {!share ? (
        <div className="sform calm">
          <label className="field">
            <span>Title on the card</span>
            <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>

          <div className="srows">
            <button type="button" className="srow" aria-expanded={row === "exp"} onClick={() => setRow(row === "exp" ? null : "exp")}>
              <span>Works for</span>
              <em>{EXPIRY.find((e) => e.key === expiry)?.label}</em>
              <ChevronRightIcon />
            </button>
            {row === "exp" && (
              <div className="srow-open chips" role="radiogroup" aria-label="Link works for">
                {EXPIRY.map((e) => (
                  <button
                    key={e.key}
                    type="button"
                    role="radio"
                    aria-checked={expiry === e.key}
                    onClick={() => {
                      setExpiry(e.key);
                      setRow(null);
                    }}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            )}
            {target.kind !== "profile" && (
              <label className="srow switch">
                <span>Allow download</span>
                <input type="checkbox" checked={download} onChange={(e) => setDownload(e.target.checked)} />
                <i aria-hidden />
              </label>
            )}
            <button type="button" className="srow" aria-expanded={row === "pin"} onClick={() => setRow(row === "pin" ? null : "pin")}>
              <span>PIN</span>
              <em>{pin.length === 6 ? "Set" : "None"}</em>
              <ChevronRightIcon />
            </button>
            {(row === "pin" || !pinOk) && (
              <div className="srow-open">
                <input
                  className="spin"
                  value={pin}
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus={row === "pin"}
                  placeholder="6 digits"
                  aria-label="PIN, 6 digits"
                  aria-invalid={!pinOk}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                />
                <small>Visitors type it before anything opens.</small>
              </div>
            )}
          </div>

          {more ? (
            <>
              <label className="field">
                <span>Your name for visitors (optional)</span>
                <input value={owner} maxLength={60} onChange={(e) => setOwner(e.target.value)} placeholder="Your email is never shown" />
              </label>
              <label className="field">
                <span>Note (optional)</span>
                <input value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} placeholder="For example: My residence permit, valid until 2027" />
              </label>
            </>
          ) : (
            <button type="button" className="smore" onClick={() => setMore(true)}>
              <PlusSmallIcon />
              {owner.trim() ? `Shown as ${owner.trim()} · add a note` : "Add your name or a note"}
            </button>
          )}

          <button className="pill dark sgo" type="button" disabled={busy || !pinOk || !title.trim()} onClick={create}>
            {busy ? "Making the link…" : "Create link and QR"}
          </button>
        </div>
      ) : (
        <div className="sform">
          <div className="sround" role="group" aria-label="Card actions">
            <button type="button" onClick={copy}>
              <span>
                <CopyIcon />
              </span>
              Copy link
            </button>
            <button type="button" onClick={() => url && downloadCard(share, url).then(() => say("Card saved"), () => say("Could not save the card"))}>
              <span>
                <CardIcon />
              </span>
              Save card
            </button>
            {live && (
              <button
                type="button"
                className={share.frozen ? "thaw" : "ice"}
                disabled={busy}
                onClick={() => (share.frozen ? update({ frozen: false }, "Link works again") : setView("freeze"))}
              >
                <span>{share.frozen ? <SunIcon /> : <SnowIcon />}</span>
                {share.frozen ? "Unfreeze" : "Freeze"}
              </button>
            )}
            {state !== "revoked" && (
              <button type="button" onClick={() => setView("settings")}>
                <span>
                  <GearIcon />
                </span>
                Settings
              </button>
            )}
          </div>

          <div className="stile">
            <small>Link</small>
            <div className="slinkrow">
              <input readOnly value={url ?? ""} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className="ib" aria-label="Copy link" onClick={copy}>
                <CopyIcon />
              </button>
            </div>
          </div>
          <div className="stiles">
            <div className="stile">
              <small>{share.frozen ? "Frozen, expires in" : "Expires in"}</small>
              <b>{state === "revoked" ? "Turned off" : <Countdown expiresAt={share.expiresAt} />}</b>
            </div>
            <div className="stile">
              <small>Views</small>
              <b>{share.views}</b>
            </div>
          </div>
          {share.frozen && (
            <p className="sfrozen">
              <SnowIcon /> Visitors see: “{share.freezeMessage || DEFAULT_FREEZE_MESSAGE}”
            </p>
          )}

          <button
            className="pill dark big"
            type="button"
            onClick={() =>
              url && typeof navigator.share === "function" ? navigator.share({ title: shown, url }).catch(() => {}) : window.open(`/s/${encodeURIComponent(share.slug)}`, "_blank", "noopener")
            }
          >
            <ShareOutIcon /> Share link
          </button>

          <div className="soff">
            {state === "revoked" || state === "expired" ? (
              <button className="linkbtn danger" type="button" disabled={busy} onClick={() => run(async () => { await store.revokeShare(share.id, true); onChange(share, true); onClose(); }, "Card deleted")}>
                Delete card
              </button>
            ) : confirmOff ? (
              <>
                <span>Turn this link off for good? Anyone with it, or the QR, will see that it is not available.</span>
                <button className="pill" type="button" onClick={() => setConfirmOff(false)}>
                  Keep it
                </button>
                <button
                  className="pill danger"
                  type="button"
                  disabled={busy}
                  onClick={() => run(async () => { await store.revokeShare(share.id); const s = { ...share, revoked: true }; setShare(s); onChange(s); setConfirmOff(false); }, "Link turned off")}
                >
                  Turn off
                </button>
              </>
            ) : (
              <button className="linkbtn danger" type="button" onClick={() => setConfirmOff(true)}>
                Turn off link for good
              </button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}
