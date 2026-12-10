"use client";

import { useRef, type PointerEvent } from "react";
import { shareState, shareUrl, type Profile, type Share } from "@/lib/shares";
import { applyOrder } from "@/lib/order";
import { useArrange } from "@/lib/arrange";
import { ChevronLeftIcon, TrashIcon } from "@/components/icons";
import { ShareCardView } from "./ShareSheet";

type Props = {
  shares: Share[] | null;
  profile: Profile | null;
  /** Your own order of the live cards. */
  order?: string[];
  onArrange: (ids: string[]) => void;
  onBack: () => void;
  onOpen: (share: Share) => void;
  /** Ended cards to take off the list (with Undo). */
  onDelete: (shares: Share[]) => void;
  onEditProfile: () => void;
  onProfileCard: () => void;
  /** The address of a card's cover photo, for designs that show one. */
  coverSrc?: (share: Share) => string | null;
};

const LABEL = { active: "Active", frozen: "Frozen", expired: "Expired", revoked: "Turned off" } as const;
const isLive = (s: Share) => ["active", "frozen"].includes(shareState(s));

/** Swipe an ended card left to delete it. */
function useSwipe(onGone: () => void) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const reset = () => {
    start.current = null;
    if (el.current) {
      el.current.style.transform = "";
      el.current.style.opacity = "";
    }
  };
  return {
    ref: el,
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType !== "mouse") start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    },
    onPointerMove: (e: PointerEvent) => {
      const s = start.current;
      if (!s || s.id !== e.pointerId || !el.current) return;
      const dx = Math.min(0, e.clientX - s.x);
      if (Math.abs(e.clientY - s.y) > 24 && dx > -20) return reset();
      el.current.style.transform = `translateX(${dx}px)`;
      el.current.style.opacity = String(Math.max(0.3, 1 + dx / 300));
    },
    onPointerUp: (e: PointerEvent) => {
      const s = start.current;
      if (s && s.id === e.pointerId && e.clientX - s.x < -110) {
        start.current = null;
        onGone();
        return;
      }
      reset();
    },
    onPointerCancel: reset,
  };
}

function EndedCard({ s, origin, onOpen, onDelete, coverSrc }: { s: Share; origin: string; onOpen: () => void; onDelete: () => void; coverSrc?: (share: Share) => string | null }) {
  const swipe = useSwipe(onDelete);
  return (
    <div className="sitem-w ended" {...swipe}>
      <button type="button" className="sitem" onClick={onOpen} aria-label={`${s.title}, ${LABEL[shareState(s)].toLowerCase()}, ${s.views} views`}>
        <ShareCardView share={s} url={shareUrl(origin, s.slug)} kind={s.kind} title={s.title} color={s.color} owner={s.ownerName} design={s.design} details={s.details} coverSrc={coverSrc?.(s)} />
        <span className="smeta">
          <span className={`sstate ${shareState(s)}`}>{LABEL[shareState(s)]}</span>
          <span className="mono">
            {s.views} {s.views === 1 ? "view" : "views"}
          </span>
        </span>
      </button>
      <button type="button" className="sbin" aria-label={`Delete ${s.title} card`} onClick={onDelete}>
        <TrashIcon />
      </button>
    </div>
  );
}

/** Every link you have made: live ones you can arrange, ended ones you can delete. Plus your public profile card. */
export default function SharesView({ shares, profile, order, onArrange, onBack, onOpen, onDelete, onEditProfile, onProfileCard, coverSrc }: Props) {
  const all = shares ?? [];
  const live = applyOrder(all.filter(isLive), order, (s) => s.id);
  const ended = all.filter((s) => !isLive(s));
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const byId = new Map(live.map((s) => [s.id, s]));
  const arrange = useArrange({ ids: live.map((s) => s.id), onArrange, layout: "grid", skip: "input,[data-no-arrange]" });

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
          <p className="mono">{shares ? `${live.length} live · ${ended.length} ended` : "Opening…"}</p>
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

      {shares && !shares.length ? (
        <div className="emptyf tempty">
          <b>No share cards yet</b>
          <span>Open the menu on any file or folder and choose Share to make a link and QR card.</span>
        </div>
      ) : (
        <>
          <section className="sgroup2" aria-label="Live cards">
            <div className="sghead">
              <h2 className="mono">Live</h2>
              {live.length > 1 && <span className="sghint">Drag to arrange</span>}
            </div>
            {live.length ? (
              <div className="sgrid">
                {arrange.order.map((id) => {
                  const s = byId.get(id);
                  if (!s) return null;
                  return (
                    <div key={s.id} className="sitem-w" {...arrange.item(s.id)}>
                      <button type="button" className="sitem" onClick={() => onOpen(s)} aria-label={`${s.title}, ${LABEL[shareState(s)].toLowerCase()}, ${s.views} views`} aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight">
                        <ShareCardView share={s} url={shareUrl(origin, s.slug)} kind={s.kind} title={s.title} color={s.color} owner={s.ownerName} design={s.design} details={s.details} coverSrc={coverSrc?.(s)} />
                        <span className="smeta">
                          <span className={`sstate ${shareState(s)}`}>{LABEL[shareState(s)]}</span>
                          <span className="mono">
                            {s.views} {s.views === 1 ? "view" : "views"}
                          </span>
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="sgnone">No live links right now.</p>
            )}
          </section>

          {ended.length > 0 && (
            <section className="sgroup2" aria-label="Ended cards">
              <div className="sghead">
                <h2 className="mono">Ended</h2>
                <button type="button" className="sdelall" onClick={() => onDelete(ended)}>
                  {ended.length === 1 ? "Delete it" : `Delete all ${ended.length}`}
                </button>
              </div>
              <div className="sgrid">
                {ended.map((s) => (
                  <EndedCard key={s.id} s={s} origin={origin} onOpen={() => onOpen(s)} onDelete={() => onDelete([s])} coverSrc={coverSrc} />
                ))}
              </div>
              <p className="sgnone">Swipe a card left or tap the bin. Only the card goes; your files stay in your Drive.</p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
