"use client";

import { useState } from "react";
import { FOLDER_COLORS } from "@/lib/folders";
import { MAX_LINKS, shareState, shareUrl, type Profile, type Share, type ShareState } from "@/lib/shares";
import { ChevronLeftIcon } from "@/components/icons";
import { ShareCardView } from "./ShareSheet";

type Filter = "all" | ShareState;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "frozen", label: "Frozen" },
  { key: "expired", label: "Expired" },
  { key: "revoked", label: "Turned off" },
];

type Props = {
  shares: Share[] | null;
  profile: Profile | null;
  onBack: () => void;
  onOpen: (share: Share) => void;
  onSaveProfile: (p: Profile) => Promise<void>;
  onProfileCard: () => void;
};

/** Every link you have made, with its state and views, plus your public profile card. */
export default function SharesView({ shares, profile, onBack, onOpen, onSaveProfile, onProfileCard }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const list = (shares ?? []).filter((s) => filter === "all" || shareState(s) === filter);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  return (
    <main className="wrap fv shares">
      <nav className="crumbs" aria-label="Path">
        <button type="button" className="back glass" onClick={onBack} aria-label="Back to Home">
          <ChevronLeftIcon />
        </button>
        <ol>
          <li>
            <button type="button" onClick={onBack}>
              Home
            </button>
          </li>
          <li aria-hidden className="sep">
            /
          </li>
          <li>
            <span aria-current="page">Shares</span>
          </li>
        </ol>
      </nav>

      <section className="fvh">
        <div className="fvt">
          <h1>Shares</h1>
          <p className="mono">{shares ? `${shares.length} ${shares.length === 1 ? "card" : "cards"}` : "Opening…"}</p>
        </div>
      </section>

      {profile && <ProfileEditor key={JSON.stringify(profile)} profile={profile} onSave={onSaveProfile} onCard={onProfileCard} />}

      <div className="filters shf" role="group" aria-label="Filter cards">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter === f.key} className={filter === f.key ? "on" : ""} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {shares && !shares.length ? (
        <div className="emptyf tempty">
          <b>No share cards yet</b>
          <span>Open the menu on any file or folder and choose Share to make a link and QR card.</span>
        </div>
      ) : (
        <div className="sgrid">
          {list.map((s) => (
            <button key={s.id} type="button" className="sitem" onClick={() => onOpen(s)} aria-label={`${s.title}, ${shareState(s)}, ${s.views} views`}>
              <ShareCardView share={s} url={shareUrl(origin, s.slug)} kind={s.kind} title={s.title} color={s.color} owner={s.ownerName} />
              <span className="smeta">
                <span className={`sstate ${shareState(s)}`}>{shareState(s) === "revoked" ? "Turned off" : shareState(s)[0].toUpperCase() + shareState(s).slice(1)}</span>
                <span className="mono">
                  {s.views} {s.views === 1 ? "view" : "views"}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}

function ProfileEditor({ profile, onSave, onCard }: { profile: Profile; onSave: (p: Profile) => Promise<void>; onCard: () => void }) {
  const [p, setP] = useState<Profile>(profile.links.length ? profile : { ...profile, links: [{ label: "", url: "" }] });
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(p) !== JSON.stringify(profile);
  const setLink = (i: number, k: "label" | "url", v: string) => setP((cur) => ({ ...cur, links: cur.links.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));

  return (
    <section className="profed glass" aria-label="Profile card">
      <div className="pe-head">
        <div>
          <h2>Profile card</h2>
          <p>A public page with your name and links, like a digital business card. Share it as a link or QR.</p>
        </div>
        <button className="pill dark" type="button" onClick={onCard}>
          Get link and QR
        </button>
      </div>
      <div className="pe-grid">
        <label className="field">
          <span>Name</span>
          <input value={p.name} maxLength={60} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Your name" />
        </label>
        <label className="field">
          <span>About you</span>
          <input value={p.headline} maxLength={140} onChange={(e) => setP({ ...p, headline: e.target.value })} placeholder="For example: Nurse in Dresden" />
        </label>
      </div>
      <div className="field">
        <span>Links</span>
        <ul className="pe-links">
          {p.links.map((l, i) => (
            <li key={i}>
              <input value={l.label} maxLength={40} placeholder="Label, e.g. LinkedIn" aria-label={`Link ${i + 1} label`} onChange={(e) => setLink(i, "label", e.target.value)} />
              <input value={l.url} maxLength={500} placeholder="https://…" aria-label={`Link ${i + 1} address`} inputMode="url" onChange={(e) => setLink(i, "url", e.target.value)} />
              <button type="button" className="ib" aria-label={`Remove link ${i + 1}`} onClick={() => setP({ ...p, links: p.links.filter((_, j) => j !== i) })}>
                ×
              </button>
            </li>
          ))}
        </ul>
        {p.links.length < MAX_LINKS && (
          <button type="button" className="linkbtn" onClick={() => setP({ ...p, links: [...p.links, { label: "", url: "" }] })}>
            + Add link
          </button>
        )}
      </div>
      <div className="pe-foot">
        <div className="dots" role="radiogroup" aria-label="Card colour">
          {FOLDER_COLORS.map((c) => (
            <button key={c.hex} type="button" role="radio" aria-checked={p.color === c.hex} aria-label={c.name} style={{ background: c.hex }} className={p.color === c.hex ? "on" : ""} onClick={() => setP({ ...p, color: c.hex })} />
          ))}
        </div>
        <button
          className="pill dark"
          type="button"
          disabled={!dirty || busy}
          onClick={async () => {
            setBusy(true);
            await onSave({ ...p, links: p.links.filter((l) => l.label.trim() && l.url.trim()) }).finally(() => setBusy(false));
          }}
        >
          {busy ? "Saving…" : "Save profile"}
        </button>
      </div>
    </section>
  );
}
