"use client";

import { useState, type CSSProperties } from "react";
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
import QrCode from "./QrCode";

export type ShareTarget = { kind: ShareKind; id: string | null; name: string; color: string };

const KIND_LABEL = { file: "File", folder: "Folder", profile: "Profile card" } as const;
const STATE_LABEL = { active: "Active", frozen: "Frozen", expired: "Expired", revoked: "Turned off" } as const;

/** The bank-card look, on screen. The PNG download draws the same card at print size. */
export function ShareCardView({ share, url, kind, title, color, owner }: { share?: Share | null; url: string | null; kind: ShareKind; title: string; color: string; owner: string | null }) {
  const state = share ? shareState(share) : "active";
  return (
    <div className={`scard ${state}`} style={{ "--c": color } as CSSProperties}>
      <div className="sc-top">
        <b>Mappe</b>
        <span className="mono">{KIND_LABEL[kind].toUpperCase()}</span>
      </div>
      <span className="sc-chip" aria-hidden />
      <div className="sc-bot">
        <b className="sc-title" data-len={title.length > 34 ? "xl" : title.length > 22 ? "l" : title.length > 16 ? "m" : undefined}>
          {title || "Untitled"}
        </b>
        {owner && <span>Shared by {owner}</span>}
        <span className="mono">
          {share ? expiryLabel(share.expiresAt).toUpperCase() : "NEW LINK"}
          {share?.hasPin ? " · PIN" : ""}
        </span>
      </div>
      <div className="sc-qr">{url ? <QrCode value={url} label={`QR code for ${title}`} /> : <span className="sc-qph" aria-hidden />}</div>
      {state === "frozen" && (
        <span className="sc-freeze" aria-hidden>
          Frozen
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

export default function ShareSheet({ store, target, existing, defaultOwner, onClose, onChange, say }: Props) {
  const [share, setShare] = useState<Share | null>(existing);
  const [title, setTitle] = useState(existing?.title ?? (target.kind === "file" ? target.name.replace(/\.[A-Za-z0-9]{1,6}$/, "") || target.name : target.name));
  const [note, setNote] = useState(existing?.note ?? "");
  const [owner, setOwner] = useState(existing?.ownerName ?? defaultOwner ?? "");
  const [expiry, setExpiry] = useState<ExpiryKey>(target.kind === "profile" ? "never" : "7d");
  const [download, setDownload] = useState(existing?.allowDownload ?? false);
  const [pin, setPin] = useState("");
  const [freezeMsg, setFreezeMsg] = useState(existing?.freezeMessage ?? "");
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  const url = share ? shareUrl(window.location.origin, share.slug) : null;
  const pinOk = pin === "" || /^\d{4,6}$/.test(pin);

  const run = async (work: () => Promise<Share | void>, done?: string) => {
    setBusy(true);
    try {
      const s = await work();
      if (s) {
        setShare(s);
        onChange(s);
      }
      if (done) say(done);
    } catch (e) {
      say(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  const update = (p: SharePatch, done: string) => (share ? run(() => store.updateShare(share.id, p), done) : Promise.resolve());

  const create = () =>
    run(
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
    ).then(() => setPin(""));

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
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <Sheet label={`Share ${target.name}`} onClose={onClose} className="sharesheet">
      <div className="shead">
        <h2>{share ? "Share card" : `Share ${KIND_LABEL[target.kind].toLowerCase()}`}</h2>
        {state && <span className={`sstate ${state}`}>{STATE_LABEL[state]}</span>}
      </div>

      <ShareCardView share={share} url={url} kind={target.kind} title={share?.title ?? title} color={target.color} owner={share ? share.ownerName : owner.trim() || null} />

      {!share ? (
        <div className="sform">
          <label className="field">
            <span>Title on the card</span>
            <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span>Your name for visitors (optional)</span>
            <input value={owner} maxLength={60} onChange={(e) => setOwner(e.target.value)} placeholder="Your email is never shown" />
          </label>
          <label className="field">
            <span>Note (optional)</span>
            <input value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} placeholder="For example: My residence permit, valid until 2027" />
          </label>
          <fieldset className="field">
            <legend>Link works for</legend>
            <div className="chips" role="radiogroup" aria-label="Link works for">
              {EXPIRY.map((e) => (
                <button key={e.key} type="button" role="radio" aria-checked={expiry === e.key} className={expiry === e.key ? "on" : ""} onClick={() => setExpiry(e.key)}>
                  {e.label}
                </button>
              ))}
            </div>
          </fieldset>
          {target.kind !== "profile" && (
            <label className="switch">
              <span>
                <b>Allow download</b>
                <small>Visitors can always view. Turn on to let them save a copy.</small>
              </span>
              <input type="checkbox" checked={download} onChange={(e) => setDownload(e.target.checked)} />
              <i aria-hidden />
            </label>
          )}
          <label className="field">
            <span>PIN (optional, 4 to 6 digits)</span>
            <input value={pin} inputMode="numeric" maxLength={6} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="No PIN" aria-invalid={!pinOk} />
          </label>
          <button className="pill dark sgo" type="button" disabled={busy || !pinOk || !title.trim()} onClick={create}>
            {busy ? "Making the link…" : "Create link and QR"}
          </button>
        </div>
      ) : (
        <div className="sform">
          <div className="slink">
            <input readOnly value={url ?? ""} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
            <button className="pill dark" type="button" onClick={copy}>
              Copy
            </button>
          </div>
          <div className="sacts">
            <button className="pill" type="button" onClick={() => url && downloadCard(share, url).then(() => say("Card saved"), () => say("Could not save the card"))}>
              Download card
            </button>
            {canShare && (
              <button className="pill" type="button" onClick={() => url && navigator.share({ title: share.title, url }).catch(() => {})}>
                Share…
              </button>
            )}
            <a className="pill" href={/^[A-Za-z0-9_-]+$/.test(share.slug) ? `/s/${share.slug}` : "#"} target="_blank" rel="noopener noreferrer">
              Open link
            </a>
          </div>

          {state !== "revoked" && state !== "expired" && (
            <section className={`sfreeze${share.frozen ? " on" : ""}`}>
              <label className="switch">
                <span>
                  <b>Freeze link</b>
                  <small>Pauses the link and QR. Visitors see your message instead. Unfreeze any time; the same link works again.</small>
                </span>
                <input
                  type="checkbox"
                  checked={share.frozen}
                  disabled={busy}
                  onChange={(e) => update({ frozen: e.target.checked, freezeMessage: freezeMsg.trim() || null }, e.target.checked ? "Link frozen" : "Link works again")}
                />
                <i aria-hidden />
              </label>
              <label className="field">
                <span>Message while frozen</span>
                <textarea rows={2} maxLength={MAX_FREEZE} value={freezeMsg} placeholder={DEFAULT_FREEZE_MESSAGE} onChange={(e) => setFreezeMsg(e.target.value)} />
              </label>
              {(freezeMsg.trim() || null) !== share.freezeMessage && (
                <button className="pill" type="button" disabled={busy} onClick={() => update({ freezeMessage: freezeMsg.trim() || null }, "Message saved")}>
                  Save message
                </button>
              )}
            </section>
          )}

          {state !== "revoked" && (
            <details className="smore">
              <summary>Settings</summary>
              <fieldset className="field">
                <legend>Link works for (from now)</legend>
                <div className="chips">
                  {EXPIRY.map((e) => (
                    <button key={e.key} type="button" disabled={busy} onClick={() => update({ expiresIn: e.key }, e.key === "never" ? "No expiry" : `Works for ${e.label}`)}>
                      {e.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              {share.kind !== "profile" && (
                <label className="switch">
                  <span>
                    <b>Allow download</b>
                  </span>
                  <input type="checkbox" checked={share.allowDownload} disabled={busy} onChange={(e) => update({ allowDownload: e.target.checked }, e.target.checked ? "Download on" : "Download off")} />
                  <i aria-hidden />
                </label>
              )}
              <div className="field">
                <span>{share.hasPin ? "PIN is on" : "No PIN"}</span>
                <div className="slink">
                  <input value={pin} inputMode="numeric" maxLength={6} placeholder={share.hasPin ? "New PIN" : "Set a PIN"} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} aria-label="PIN" />
                  <button className="pill" type="button" disabled={busy || !/^\d{4,6}$/.test(pin)} onClick={() => update({ pin }, "PIN saved").then(() => setPin(""))}>
                    Save
                  </button>
                  {share.hasPin && (
                    <button className="pill" type="button" disabled={busy} onClick={() => update({ pin: null }, "PIN removed")}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </details>
          )}

          <div className="soff">
            {state === "revoked" ? (
              <button className="pill" type="button" disabled={busy} onClick={() => run(async () => { await store.revokeShare(share.id, true); onChange(share, true); onClose(); }, "Card removed")}>
                Remove from list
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
            <span className="mono sviews">
              {share.views} {share.views === 1 ? "view" : "views"}
            </span>
          </div>
        </div>
      )}
    </Sheet>
  );
}
