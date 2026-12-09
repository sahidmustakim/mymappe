"use client";

import { useState } from "react";
import { shareState, shareUrl, type Profile, type Share, type ShareState } from "@/lib/shares";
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
  onEditProfile: () => void;
  onProfileCard: () => void;
};

/** Every link you have made, with its state and views, plus your public profile card. */
export default function SharesView({ shares, profile, onBack, onOpen, onEditProfile, onProfileCard }: Props) {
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

      <section className="profed glass pe-row" aria-label="Profile card">
        <div className="pe-head">
          <div>
            <h2>Profile card</h2>
            <p>{profile?.name ? `${profile.name}: ` : ""}a public page with your name and links. Choose what it shows in Profile.</p>
          </div>
          <div className="pe-btns">
            <button className="pill" type="button" onClick={onEditProfile}>
              Edit in Profile
            </button>
            <button className="pill dark" type="button" onClick={onProfileCard}>
              Get link and QR
            </button>
          </div>
        </div>
      </section>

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
