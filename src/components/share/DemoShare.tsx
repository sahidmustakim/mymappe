"use client";

import { useState, useSyncExternalStore } from "react";
import { demoItems, demoProfile, demoShares, saveDemoShares } from "@/lib/storage/demo-store";
import { countryOf } from "@/lib/profile";
import { shareState } from "@/lib/shares";
import Countdown from "./Countdown";
import PinPad from "./PinPad";
import { ProfileShare, PublicShell, Unavailable, plainTitle } from "./PublicViews";

const subscribe = (fn: () => void) => {
  window.addEventListener("storage", fn);
  return () => window.removeEventListener("storage", fn);
};

/**
 * The share page in demo mode. Demo shares live in the browser that made them, so this page works there only.
 * Frozen, expired, PIN and the profile card behave like the real thing; files themselves stay in the demo.
 */
export default function DemoShare({ slug }: { slug: string }) {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem("mappe:demo-shares"), () => undefined);
  const [unlocked, setUnlocked] = useState(false);
  const [counted, setCounted] = useState(false);

  if (raw === undefined) return <main className="pub"><p className="mono pwait">Opening…</p></main>;
  const share = demoShares().find((s) => s.slug === slug);
  const state = share ? shareState(share) : "revoked";
  if (!share || state === "revoked")
    return (
      <PublicShell color="#6b7280">
        <Unavailable kind="missing" />
      </PublicShell>
    );
  if (state === "frozen" || state === "expired")
    return (
      <PublicShell color={share.color} design={share.design}>
        <Unavailable kind={state} share={share} />
      </PublicShell>
    );
  if (share.pin && !unlocked)
    return (
      <PublicShell color={share.color} design={share.design}>
        <PinPad
          title={share.kind === "file" ? plainTitle(share.title) : share.title}
          owner={share.ownerName}
          check={async (pin) => (pin === share.pin ? "ok" : "wrong")}
          onOpen={() => setUnlocked(true)}
        />
      </PublicShell>
    );

  if (!counted) {
    // Count once per visit, after the page is shown.
    queueMicrotask(() => {
      const all = demoShares();
      const s = all.find((x) => x.id === share.id);
      if (s) s.views += 1;
      saveDemoShares(all);
    });
    setCounted(true);
  }

  if (share.kind === "profile")
    return (
      <PublicShell color={share.color} design={share.design}>
        <ProfileShare share={share} profile={demoProfile()} contact={demoContact()} />
      </PublicShell>
    );
  return (
    <PublicShell color={share.color} design={share.design}>
      <section className="pcard glass wide">
        <header className="phead">
          <div className="pht">
            <h1>{share.kind === "file" ? plainTitle(share.title) : share.title}</h1>
            <p className="mono">{share.kind === "folder" ? "Shared folder" : "Shared file"}</p>
            {share.ownerName && <span className="pown">Shared by {share.ownerName}</span>}
          </div>
          <span className={`ptimer${share.expiresAt ? "" : " none"}`}>
            <span>
              <small>{share.expiresAt ? "Link expires in" : "Link"}</small>
              <Countdown expiresAt={share.expiresAt} reloadOnEnd />
            </span>
          </span>
        </header>
        {share.note && <p className="pnote">{share.note}</p>}
        <p className="pempty">This is a demo link. In your own copy of Mappe, the {share.kind} opens right here.</p>
      </section>
    </PublicShell>
  );
}

/** In the demo everything is in this browser, so the buttons can link straight to WhatsApp and mail. */
function demoContact() {
  const p = demoProfile();
  const phones = demoItems().filter((i) => i.section === "phones" && i.fields.whatsapp === "yes");
  const ph = phones.find((i) => i.fields.main === "yes") ?? phones[0];
  const c = ph && countryOf(ph.fields.country);
  return {
    whatsapp: p.show.whatsapp && c ? `https://wa.me/${c.dial}${ph.fields.number}` : null,
    email: p.show.email && p.email ? `mailto:${p.email}` : null,
  };
}
