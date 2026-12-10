"use client";

import DateField from "@/components/date/DateField";
import { applyOrder, type Orders } from "@/lib/order";
import { useArrange } from "@/lib/arrange";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Sheet from "@/components/files/Sheet";
import { ChevronLeftIcon, ChevronRightIcon, LinkIcon, PlusIcon } from "@/components/icons";
import { FOLDER_COLORS } from "@/lib/folders";
import { MAX_LINKS, safeUrl, type CardShow, type Profile } from "@/lib/shares";
import {
  COUNTRIES,
  PHONE_LABELS,
  QUICK_COUNTRIES,
  SECTIONS,
  countryOf,
  daysUntil,
  dueSoon,
  expiryText,
  isPhone,
  itemTitle,
  niceDate,
  sectionOf,
  type Country,
  type ProfileItem,
  type ProfileItemInput,
  type Section,
  type SectionKey,
} from "@/lib/profile";
import type { FolderStore } from "@/lib/storage/types";

export type ProfilePage = SectionKey | "card" | null;

/** Today, to the minute. 0 while the page is first drawn on the server, so nothing is "due" there. */
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;
const tick = (cb: () => void) => {
  const t = window.setInterval(cb, 60_000);
  return () => window.clearInterval(t);
};
export const useToday = () => useSyncExternalStore(tick, minute, () => 0);

type Props = {
  store: FolderStore;
  user: { name: string; email: string; picture: string | null } | null;
  items: ProfileItem[] | null;
  profile: Profile | null;
  page: ProfilePage;
  onPage: (p: ProfilePage) => void;
  onItems: (fn: (items: ProfileItem[]) => ProfileItem[]) => void;
  onSaveProfile: (p: Profile) => Promise<void>;
  onShareCard: () => void;
  onBack: () => void;
  onAccount: () => void;
  say: (msg: string) => void;
  /** Your own order of sections and of the items in each. */
  orders: Orders;
  onArrange: (key: string, ids: string[]) => void;
};

const REVEAL_MS = 30_000;

/** Your details in one place: phones, IDs, insurance, bank, education and work, plus the public card. */
export default function ProfileView(props: Props) {
  const { items, page } = props;
  const [edit, setEdit] = useState<{ section: Section; item: ProfileItem | null } | null>(null);
  const [shown, setShown] = useState<Record<string, string>>({});
  const timers = useRef<Record<string, number>>({});

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach((x) => window.clearTimeout(x));
  }, []);

  const hide = useCallback((id: string) => {
    window.clearTimeout(timers.current[id]);
    setShown(({ [id]: _gone, ...rest }) => {
      void _gone;
      return rest;
    });
  }, []);

  const fetchSecret = useCallback(
    async (id: string) => {
      const v = await props.store.revealProfileItem(id);
      setShown((s) => ({ ...s, [id]: v }));
      window.clearTimeout(timers.current[id]);
      // Shown numbers hide themselves again, so a phone left on the table does not keep them open.
      timers.current[id] = window.setTimeout(() => hide(id), REVEAL_MS);
      return v;
    },
    [props.store, hide],
  );

  const toggleSecret = async (id: string) => {
    if (shown[id] != null) return hide(id);
    try {
      await fetchSecret(id);
    } catch {
      props.say("Could not show the number");
    }
  };
  const copySecret = async (id: string, label: string) => {
    try {
      const v = shown[id] ?? (await fetchSecret(id));
      await navigator.clipboard.writeText(v);
      props.say(`${label} copied`);
    } catch {
      props.say("Could not copy");
    }
  };

  const section = page && page !== "card" ? sectionOf(page) : null;

  return (
    <main className="wrap fv prof">
      <nav className="crumbs" aria-label="Path">
        <button type="button" className="back glass" onClick={() => (page ? props.onPage(null) : props.onBack())} aria-label={page ? "Back to Profile" : "Back to Home"}>
          <ChevronLeftIcon />
        </button>
        <ol>
          <li>
            <button type="button" onClick={props.onBack}>
              Home
            </button>
          </li>
          <li aria-hidden className="sep">
            /
          </li>
          <li>{page ? <button type="button" onClick={() => props.onPage(null)}>Profile</button> : <span aria-current="page">Profile</span>}</li>
          {page && (
            <>
              <li aria-hidden className="sep">
                /
              </li>
              <li>
                <span aria-current="page">{page === "card" ? "Public card" : section?.name}</span>
              </li>
            </>
          )}
        </ol>
      </nav>

      {!items ? (
        <p className="mono pf-wait">Opening your profile…</p>
      ) : page === "card" ? (
        <CardPage {...props} items={items} />
      ) : section ? (
        <SectionPage
          section={section}
          items={applyOrder(items.filter((i) => i.section === section.key), props.orders[`profile:${section.key}`], (i) => i.id)}
          onArrange={(ids) => props.onArrange(`profile:${section.key}`, ids)}
          shown={shown}
          onAdd={() => setEdit({ section, item: null })}
          onEdit={(item) => setEdit({ section, item })}
          onToggle={toggleSecret}
          onCopy={copySecret}
          onOpenFile={(f) => window.open(props.store.fileUrl({ ...f, size: 0, createdAt: 0 }), "_blank", "noopener")}
        />
      ) : (
        <HomePage {...props} items={items} />
      )}

      {edit && (
        <ItemSheet
          store={props.store}
          section={edit.section}
          item={edit.item}
          onClose={() => setEdit(null)}
          onSaved={(saved, isNew) => {
            props.onItems((list) => {
              const next = isNew ? [...list, saved] : list.map((x) => (x.id === saved.id ? saved : x));
              // Only one main number: the server cleared the others, so mirror that here.
              return saved.section === "phones" && saved.fields.main === "yes"
                ? next.map((x) => (x.section === "phones" && x.id !== saved.id && x.fields.main ? { ...x, fields: { ...x.fields, main: "" } } : x))
                : next;
            });
            hide(saved.id);
            setEdit(null);
            props.say(isNew ? `${cap(edit.section.one)} added` : "Saved");
          }}
          onDeleted={(id) => {
            props.onItems((list) => list.filter((x) => x.id !== id));
            hide(id);
            setEdit(null);
            props.say("Deleted");
          }}
          say={props.say}
        />
      )}
    </main>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/* ---------- Home: you, reminders, sections, public card ---------- */

function HomePage({ user, items, profile, onPage, onAccount, orders, onArrange }: Props & { items: ProfileItem[] }) {
  const sections = applyOrder([...SECTIONS], orders["profile-sections"], (s) => s.key);
  const secArr = useArrange({ ids: sections.map((s) => s.key), onArrange: (ids) => onArrange("profile-sections", ids), layout: "grid", skip: "input,[data-no-arrange]" });
  const name = profile?.name || user?.name || "Your profile";
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const filled = SECTIONS.filter((s) => items.some((i) => i.section === s.key)).length;
  const now = useToday();
  const due = dueSoon(items, now);
  const show = profile?.show;
  const shownBits = show ? [show.headline && "about line", show.whatsapp && "WhatsApp", show.email && "email", show.links && profile.links.length && `${profile.links.length} ${profile.links.length === 1 ? "link" : "links"}`].filter(Boolean) : [];

  return (
    <div className="pf-home">
      <section className="pf-hero glass">
        <div className="pf-me">
          {user?.picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="pf-av" src={user.picture} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="pf-av" aria-hidden>
              {initials}
            </span>
          )}
          <div>
            <h1>{name}</h1>
            <p>Your details, in one safe place</p>
          </div>
          <button type="button" className="pill pf-acct" onClick={onAccount}>
            Account
          </button>
        </div>
        <div className="pf-prog">
          <div className="mono">
            <span>
              {filled} of {SECTIONS.length} filled
            </span>
            <span>{Math.round((filled / SECTIONS.length) * 100)}%</span>
          </div>
          <div className="pf-bar" role="progressbar" aria-label="Sections filled" aria-valuemin={0} aria-valuemax={SECTIONS.length} aria-valuenow={filled}>
            <i style={{ width: `${(filled / SECTIONS.length) * 100}%` }} />
          </div>
        </div>
        <p className="pf-safe">
          <LockIcon /> Encrypted. Only you can see it.
        </p>
      </section>

      {due.map((d) => (
        <button key={d.id} type="button" className={`pf-due${daysUntil(d.expires!, now) < 0 ? " over" : ""}`} onClick={() => onPage(d.section)}>
          <span className="pf-dueic" aria-hidden>
            <ClockIcon />
          </span>
          <span>
            <b>
              {itemTitle(d)} {daysUntil(d.expires!, now) < 0 ? "has expired" : "expires soon"}
            </b>
            <small>
              {niceDate(d.expires!)} · {expiryText(d.expires!, now)}
            </small>
          </span>
          <ChevronRightIcon />
        </button>
      ))}

      <div className="pf-h">
        <h2>Sections</h2>
        <span className="mono">{SECTIONS.length}</span>
      </div>
      <div className="pf-tiles">
        {secArr.order.map((k) => SECTIONS.find((s) => s.key === k)!).map((s) => {
          const n = items.filter((i) => i.section === s.key).length;
          return (
            <button key={s.key} type="button" {...secArr.item(s.key)} aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight" className={`pf-tile${n ? " glass" : " empty"}`} style={{ "--c": s.color } as CSSProperties} onClick={() => onPage(s.key)}>
              <span className="pf-ic" aria-hidden>
                {ICONS[s.key]}
              </span>
              <span className="pf-tt">
                <b>{s.name}</b>
                <small>{n ? summary(s, items) : s.blurb}</small>
              </span>
              <span className="mono pf-n">{n ? `${n} ${n === 1 ? s.one : plural(s.one)}` : "+ Add"}</span>
            </button>
          );
        })}
      </div>

      <div className="pf-h">
        <h2>Public card</h2>
        <button type="button" className="linkbtn" onClick={() => onPage("card")}>
          Choose what shows
        </button>
      </div>
      <button type="button" className="pf-cardrow glass" onClick={() => onPage("card")}>
        <span className="pf-mini" style={{ "--c": profile?.color ?? "#3D7BFA" } as CSSProperties} aria-hidden>
          <i />
          <b />
        </span>
        <span className="pf-tt">
          <b>{shownBits.length ? cap(`Name, ${shownBits.join(", ")}`) : "Name only"}</b>
          <small>IDs, bank and insurance are never shown</small>
        </span>
        <ChevronRightIcon />
      </button>
      <p className="pf-foot">Details are encrypted in your database. Scans stay in your own Google Drive.</p>
    </div>
  );
}

const plural = (w: string) => (w === "policy" ? "policies" : `${w}s`);

function summary(s: Section, items: ProfileItem[]) {
  const mine = items.filter((i) => i.section === s.key);
  if (s.key === "phones") return [...new Set(mine.map((i) => countryOf(i.fields.country)?.name).filter(Boolean))].join(", ");
  return [...new Set(mine.map(itemTitle))].slice(0, 3).join(", ");
}

/* ---------- One section: a wallet of cards, or rows ---------- */

function SectionPage({
  section,
  items,
  shown,
  onAdd,
  onEdit,
  onToggle,
  onCopy,
  onOpenFile,
  onArrange,
}: {
  section: Section;
  items: ProfileItem[];
  onArrange: (ids: string[]) => void;
  shown: Record<string, string>;
  onAdd: () => void;
  onEdit: (i: ProfileItem) => void;
  onToggle: (id: string) => void;
  onCopy: (id: string, label: string) => void;
  onOpenFile: (f: NonNullable<ProfileItem["file"]>) => void;
}) {
  const now = useToday();
  const arr = useArrange({ ids: items.map((i) => i.id), onArrange, skip: "input,.pf-acts button,.pf-scan,[data-no-arrange]" });
  const byId = new Map(items.map((i) => [i.id, i]));
  const ordered = arr.order.map((id) => byId.get(id)).filter((i): i is ProfileItem => !!i);
  return (
    <div className="pf-sec">
      <section className="fvh">
        <div className="fvt">
          <h1>{section.name}</h1>
          <p className="mono">{items.length ? `${items.length} ${items.length === 1 ? section.one : plural(section.one)}` : section.blurb}</p>
        </div>
        <button type="button" className="pill dark" onClick={onAdd}>
          <PlusIcon /> Add {section.key === "ids" ? "an ID" : `a ${section.one}`}
        </button>
      </section>
      {section.secret && items.length > 0 && <p className="pf-note">Numbers stay hidden until you tap the eye. They hide again after 30 seconds.</p>}

      {!items.length ? (
        <button type="button" className="emptyf pf-empty" onClick={onAdd} style={{ "--c": section.color } as CSSProperties}>
          <span className="pf-ic" aria-hidden>
            {ICONS[section.key]}
          </span>
          <b>No {plural(section.one)} yet</b>
          <span>{EMPTY_TEXT[section.key]}</span>
        </button>
      ) : section.look === "wallet" ? (
        <div className="pf-wallet">
          {ordered.map((i) => {
            const tone = toneOf(i);
            const days = i.expires ? daysUntil(i.expires, now) : null;
            const chip = days == null ? (section.expires ? "No expiry" : null) : days < 0 ? "Expired" : days <= 90 ? `in ${days} days` : "Valid";
            const facts = factsOf(section, i);
            const open = shown[i.id] != null;
            return (
              <article key={i.id} {...arr.item(i.id)} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" className={`pf-idc${tone.light ? " light" : ""}`} style={{ "--bg": tone.bg } as CSSProperties}>
                <button type="button" className="pf-hit" aria-label={`Edit ${itemTitle(i)}`} onClick={() => onEdit(i)} />
                <div className="pf-idtop">
                  <div>
                    <span className="pf-kind">{(i.fields.country && countryOf(i.fields.country)?.name) || i.fields.provider || section.name}</span>
                    <b>{itemTitle(i)}</b>
                  </div>
                  {chip && <span className={`pf-chip${days != null && days <= 90 ? " warn" : ""}`}>{chip}</span>}
                </div>
                {i.hasSecret && section.secret && (
                  <div className="pf-num">
                    <div>
                      <span className="pf-kind">{section.secret.label}</span>
                      <span className="pf-digits" aria-live="polite">
                        {open ? shown[i.id] : i.secret}
                      </span>
                    </div>
                    <div className="pf-acts">
                      <button type="button" aria-label={open ? `Hide ${section.secret.label}` : `Show ${section.secret.label}`} aria-pressed={open} onClick={() => onToggle(i.id)}>
                        {open ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                      <button type="button" aria-label={`Copy ${section.secret.label}`} onClick={() => onCopy(i.id, section.secret!.label)}>
                        <CopyIcon />
                      </button>
                    </div>
                  </div>
                )}
                {(facts.length > 0 || i.file) && (
                  <div className="pf-facts">
                    {facts.map(([k, v]) => (
                      <span key={k}>
                        <small>{k}</small>
                        {v}
                      </span>
                    ))}
                    {i.file && (
                      <button type="button" className="pf-scan" onClick={() => onOpenFile(i.file!)}>
                        <ClipIcon /> Scan
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="pf-rows glass">
          {ordered.map((i) => (
            <button key={i.id} type="button" className="pf-row" {...arr.item(i.id)} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" onClick={() => onEdit(i)}>
              {section.key === "phones" ? <Flag c={countryOf(i.fields.country)} /> : <span className="pf-ic sm" style={{ "--c": section.color } as CSSProperties} aria-hidden>{ICONS[section.key]}</span>}
              <span className="pf-tt">
                <b className={section.key === "phones" ? "pf-mono" : ""}>{itemTitle(i)}</b>
                {section.key === "phones" ? (
                  <span className="pf-tags">
                    {i.fields.main === "yes" && <span className="dark">Main</span>}
                    <span>{i.fields.label || "Mobile"}</span>
                    {i.fields.whatsapp === "yes" && <span className="wa">WhatsApp</span>}
                  </span>
                ) : (
                  <small>{rowSub(section, i)}</small>
                )}
              </span>
              {i.file && <ClipIcon />}
              <ChevronRightIcon />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const EMPTY_TEXT: Record<SectionKey, string> = {
  phones: "Add your numbers from any country, and mark which one has WhatsApp.",
  ids: "Passport, residence permit, tax ID. Mappe reminds you before they expire.",
  insurance: "Health, liability and other policies, with their numbers and hotlines.",
  bank: "Your IBAN and BIC, ready to copy when a form asks for them.",
  education: "Degrees and certificates, with the scans attached.",
  work: "Jobs and contracts, for applications and the Anmeldung.",
};

function rowSub(s: Section, i: ProfileItem) {
  const where = i.fields.school || i.fields.employer || "";
  const years = [i.fields.from?.slice(0, 4), i.fields.to ? i.fields.to.slice(0, 4) : i.fields.from ? (s.key === "work" ? "now" : "") : ""].filter(Boolean).join(" to ");
  return [where, years].filter(Boolean).join(" · ") || s.name;
}

function factsOf(s: Section, i: ProfileItem): [string, string][] {
  const out: [string, string][] = [];
  if (i.expires) out.push(["EXPIRES", niceDate(i.expires)]);
  if (s.key === "ids") {
    if (i.fields.detail) out.push(["DETAIL", i.fields.detail]);
    else if (i.fields.issued) out.push(["ISSUED", niceDate(i.fields.issued)]);
  }
  if (s.key === "insurance" && i.fields.phone) out.push(["HOTLINE", i.fields.phone]);
  if (s.key === "bank") {
    if (i.fields.holder) out.push(["HOLDER", i.fields.holder]);
    if (i.fields.bic) out.push(["BIC", i.fields.bic]);
  }
  return out.slice(0, 2);
}

const TONES: Record<string, string> = {
  Passport: "#14422e",
  "Residence permit": "#2b3a55",
  "National ID card": "#45386b",
  "Driving licence": "#7a2f3a",
  "Social security number": "#2f5d62",
  Visa: "#5b4a2f",
  Health: "#8f3320",
  Liability: "#2f4f6b",
  Household: "#5a4a30",
  Legal: "#3d3a5c",
  Car: "#4a4f55",
  Life: "#2f5d4a",
  Travel: "#1f5873",
  Pension: "#5c4033",
};
function toneOf(i: ProfileItem): { bg: string; light: boolean } {
  if (i.fields.type === "Tax ID") return { bg: "#fffdf8", light: true };
  if (i.section === "bank") return { bg: "#1c1c1e", light: false };
  return { bg: TONES[i.fields.type] ?? "#3a3a40", light: false };
}

/* ---------- The public card: what visitors see ---------- */

function CardPage({ profile, items, onSaveProfile, onShareCard, user }: Props & { items: ProfileItem[] }) {
  if (!profile) return <p className="mono pf-wait">Opening your card…</p>;
  return <CardEditor key={JSON.stringify(profile)} profile={profile} items={items} onSave={onSaveProfile} onShare={onShareCard} fallbackName={user?.name ?? ""} />;
}

function CardEditor({ profile, items, onSave, onShare, fallbackName }: { profile: Profile; items: ProfileItem[]; onSave: (p: Profile) => Promise<void>; onShare: () => void; fallbackName: string }) {
  const [p, setP] = useState<Profile>(profile.links.length ? profile : { ...profile, links: [{ label: "", url: "" }] });
  const [busy, setBusy] = useState(false);
  // Same rules as the server: plain web, mail and phone links only, "https://" added when missing.
  const clean = (x: Profile) => ({
    ...x,
    links: x.links.flatMap((l) => {
      const url = l.label.trim() ? safeUrl(l.url) : null;
      return url ? [{ label: l.label.trim(), url }] : [];
    }),
  });
  const dirty = JSON.stringify(clean(p)) !== JSON.stringify(clean(profile));
  const wa = items.filter((i) => i.section === "phones" && i.fields.whatsapp === "yes");
  const waMain = wa.find((i) => i.fields.main === "yes") ?? wa[0];
  const emailOk = !p.email || /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(p.email);
  const setShow = (k: keyof CardShow, v: boolean) => setP({ ...p, show: { ...p.show, [k]: v } });
  const setLink = (i: number, k: "label" | "url", v: string) => setP((cur) => ({ ...cur, links: cur.links.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));
  const name = p.name || fallbackName || "Your name";
  const links = clean(p).links;

  const rows: { k: keyof CardShow; label: string; sub: string; off?: string }[] = [
    { k: "headline", label: "About line", sub: p.headline || "Add one below" },
    {
      k: "whatsapp",
      label: "WhatsApp",
      sub: waMain ? `+${countryOf(waMain.fields.country)?.dial ?? ""} •••• ${waMain.fields.number.slice(-4)}. Not printed on the card` : "",
      off: waMain ? undefined : "Mark a number as WhatsApp under Phones first",
    },
    { k: "email", label: "Email", sub: p.email ? "Opens their mail app. Not printed on the card" : "", off: p.email ? undefined : "Add your email below first" },
    { k: "links", label: "Links", sub: links.length ? links.map((l) => l.label).join(", ") : "Add some below" },
  ];

  return (
    <div className="pf-card">
      <section className="fvh">
        <div className="fvt">
          <h1>Public card</h1>
          <p className="mono">What visitors see</p>
        </div>
        <button className="pill dark" type="button" onClick={onShare}>
          <LinkIcon /> Get link and QR
        </button>
      </section>

      <div className="pf-cardgrid">
        <section className="pf-preview glass" aria-label="Preview">
          <span className="pf-av big" style={{ background: p.color }} aria-hidden>
            {name
              .split(/\s+/)
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <h2>{name}</h2>
          {p.show.headline && p.headline && <p>{p.headline}</p>}
          <div className="pf-plinks">
            {p.show.whatsapp && waMain && <span className="dark">Message on WhatsApp</span>}
            {p.show.email && p.email && <span>Email</span>}
            {p.show.links && links.map((l, i) => <span key={i}>{l.label}</span>)}
          </div>
        </section>

        <div className="pf-cardside">
          <span className="mono pf-lbl">Show on the card</span>
          <section className="pf-switches glass">
            {rows.map((r) => (
              <label key={r.k} className="switch">
                <span>
                  <b>{r.label}</b>
                  <small>{r.off ?? r.sub}</small>
                </span>
                <input type="checkbox" checked={!r.off && p.show[r.k]} disabled={!!r.off} onChange={(e) => setShow(r.k, e.target.checked)} />
                <i />
              </label>
            ))}
          </section>
          <section className="pf-never">
            <span aria-hidden>
              <LockIcon />
            </span>
            <span>
              <b>Never on the card</b>
              <small>IDs, bank, insurance, education and work stay private. Share a single document with its own link instead.</small>
            </span>
          </section>
        </div>
      </div>

      <section className="profed glass" aria-label="Card details">
        <div className="pe-grid">
          <label className="field">
            <span>Name</span>
            <input value={p.name} maxLength={60} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder={fallbackName || "Your name"} />
          </label>
          <label className="field">
            <span>About you</span>
            <input value={p.headline} maxLength={140} onChange={(e) => setP({ ...p, headline: e.target.value })} placeholder="For example: Nurse in Dresden" />
          </label>
          <label className="field">
            <span>Email for the Email button</span>
            <input value={p.email} maxLength={120} type="email" inputMode="email" aria-invalid={!emailOk} onChange={(e) => setP({ ...p, email: e.target.value.trim(), show: e.target.value.trim() ? p.show : { ...p.show, email: false } })} placeholder="name@example.com" />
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
            disabled={!dirty || busy || !emailOk}
            onClick={async () => {
              setBusy(true);
              await onSave(clean(p)).finally(() => setBusy(false));
            }}
          >
            {busy ? "Saving…" : "Save card"}
          </button>
        </div>
      </section>
    </div>
  );
}

/* ---------- Add or edit one item ---------- */

function ItemSheet({
  store,
  section,
  item,
  onClose,
  onSaved,
  onDeleted,
  say,
}: {
  store: FolderStore;
  section: Section;
  item: ProfileItem | null;
  onClose: () => void;
  onSaved: (i: ProfileItem, isNew: boolean) => void;
  onDeleted: (id: string) => void;
  say: (msg: string) => void;
}) {
  const [fields, setFields] = useState<Record<string, string>>(() => item?.fields ?? (section.key === "phones" ? { country: "DE", label: "Mobile" } : {}));
  const [secret, setSecret] = useState("");
  const [expires, setExpires] = useState(item?.expires ?? "");
  const [remind, setRemind] = useState(item ? item.remind : true);
  const [file, setFile] = useState(item?.file ?? null);
  const [busy, setBusy] = useState<"" | "save" | "upload" | "delete">("");
  const [sure, setSure] = useState(false);
  /** v0.9.1: an attached scan is read on this device and fills the form, after its check digits are tested. */
  const [scan, setScan] = useState<ScanNote | null>(null);
  const [filled, setFilled] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const uid = useId();
  const set = (k: string, v: string) => setFields((f) => ({ ...f, [k]: v }));

  const phone = section.key === "phones";
  const country = countryOf(fields.country) ?? COUNTRIES[0];
  const digits = (fields.number ?? "").replace(/\D/g, "").replace(/^0+/, "");
  const phoneOk = !phone || isPhone(country.dial, digits);
  const main = section.fields.find((f) => f.main);
  const ok = phone ? phoneOk : !main || !!fields[main.key]?.trim();
  const title = item ? (phone ? "Edit number" : `Edit ${item.fields[main?.key ?? ""] || section.one}`) : phone ? "Add a number" : `Add ${section.key === "ids" ? "an ID" : `a ${section.one}`}`;

  const save = async () => {
    if (!ok || busy) return;
    setBusy("save");
    const input: ProfileItemInput = {
      section: section.key,
      fields: phone ? { ...fields, number: digits } : fields,
      ...(secret.trim() || !item ? { secret: secret.trim() } : {}),
      expires: section.expires && expires ? expires : null,
      remind: section.expires ? remind && !!expires : false,
      fileId: file?.id ?? null,
    };
    try {
      onSaved(await store.saveProfileItem(input, item?.id), !item);
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not save");
      setBusy("");
    }
  };

  /** Reads the scan and fills empty fields with what it finds for this section. */
  const readScan = async (f: File) => {
    const readable = f.type === "application/pdf" || /^image\/(jpeg|png|webp|bmp|gif)$/.test(f.type);
    if (!readable) return;
    setScan({ state: "reading" });
    try {
      const [{ extract }, lines] = await Promise.all([
        import("@/lib/smart/extract"),
        f.type === "application/pdf"
          ? import("@/lib/smart/pdfscan").then((m) => m.scanPdf(f)).then((r) => r.lines)
          : import("@/lib/smart/ocr").then((m) => m.readText(f)),
      ]);
      const found = extract(lines).findings.filter((x) => x.section === section.key);
      const best = found.find((x) => x.checked) ?? found[0];
      if (!best) return setScan({ state: "none" });
      const keys = new Set(section.fields.map((x) => x.key));
      const done: string[] = [];
      const unsure: string[] = [];
      const next: Record<string, string> = {};
      for (const d of best.fields) {
        if (d.choices || !d.value) {
          unsure.push(d.label);
          continue;
        }
        if (d.key === "secret" && section.secret) {
          if (!secret.trim()) {
            setSecret(d.value);
            done.push("secret");
          }
        } else if (d.key === "expires" && section.expires) {
          if (!expires) {
            setExpires(d.value);
            done.push("expires");
          }
        } else if (keys.has(d.key) && !fields[d.key]?.trim()) {
          next[d.key] = d.value;
          done.push(d.key);
        }
        if (d.unsure) unsure.push(d.label);
      }
      setFields((x) => ({ ...x, ...next }));
      setFilled(done);
      const exp = best.fields.find((d) => d.key === "expires")?.value;
      setScan({
        state: "done",
        title: best.title,
        checked: best.checked,
        count: done.length,
        unsure,
        expired: exp && exp < new Date().toISOString().slice(0, 10) ? exp : undefined,
      });
    } catch {
      setScan({ state: "error" });
    }
  };

  const attach = async (f: File) => {
    void readScan(f);
    setBusy("upload");
    try {
      const folder = await store.ensureFolder(null, section.folder, section.color);
      const r = await store.addFiles(folder.id, [f], { scan: f.type.startsWith("image/") });
      const added = r.added[0];
      if (!added) throw new Error(r.note ?? "Could not upload");
      setFile({ id: added.id, name: added.name, mime: added.mime });
      say(`Saved to your ${section.folder} folder`);
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not upload");
    } finally {
      setBusy("");
    }
  };

  return (
    <Sheet label={title} onClose={onClose} className="pf-sheet">
      <h2>{title}</h2>
      <form
        className="pf-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {phone ? (
          <PhoneFields fields={fields} set={set} country={country} ok={phoneOk || !digits} />
        ) : (
          section.fields.map((f) => (
            <label key={f.key} className="field">
              <span>
                {f.label}
                {f.main ? "" : " (optional)"}
              </span>
              {f.type === "select" ? (
                <select value={fields[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} required={f.main}>
                  <option value="" disabled>
                    Choose
                  </option>
                  {f.options!.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : f.type === "country" ? (
                <select value={fields[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)}>
                  <option value="">None</option>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                f.type === "date" ? (
                  <DateField className={filled.includes(f.key) ? "pf-filled" : undefined} label={f.label} kind="past" value={fields[f.key] ?? ""} onChange={(v) => set(f.key, v)} />
                ) : (
                  <input className={filled.includes(f.key) ? "pf-filled" : undefined} type="text" value={fields[f.key] ?? ""} maxLength={120} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
                )
              )}
            </label>
          ))
        )}

        {section.secret && (
          <div className="field">
            <label htmlFor={`${uid}-secret`}>{section.secret.label}</label>
            <input
              id={`${uid}-secret`}
              aria-describedby={`${uid}-secret-hint`}
              value={secret}
              maxLength={60}
              autoComplete="off"
              spellCheck={false}
              className="pf-mono"
              placeholder={item?.hasSecret ? `${item.secret}  (type to change)` : section.secret.placeholder}
              onChange={(e) => setSecret(e.target.value)}
            />
            <small className="pf-hint" id={`${uid}-secret-hint`}>
              Encrypted before it is stored. Hidden on screen until you tap the eye.
            </small>
          </div>
        )}

        {section.expires && (
          <>
            <label className="field">
              <span>Expires (optional)</span>
              <DateField className={filled.includes("expires") ? "pf-filled" : undefined} label="Expires" kind="future" value={expires} onChange={setExpires} />
            </label>
            {expires && (
              <label className="switch">
                <span>
                  <b>Remind me before it expires</b>
                  <small>Shows on Home and Profile from 90 days before</small>
                </span>
                <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} />
                <i />
              </label>
            )}
          </>
        )}

        {!phone && (
          <div className="field">
            <span>Scan (optional)</span>
            {file ? (
              <div className="pf-file">
                <span className="pf-pdf">{(file.name.split(".").pop() ?? "").slice(0, 4).toUpperCase() || "FILE"}</span>
                <span className="pf-tt">
                  <b>{file.name}</b>
                  <small>In your {section.folder} folder</small>
                </span>
                <button type="button" className="ib" aria-label="Remove scan from this item" onClick={() => setFile(null)}>
                  ×
                </button>
              </div>
            ) : (
              <button type="button" className="pill" disabled={!!busy} onClick={() => fileInput.current?.click()}>
                <ClipIcon /> {busy === "upload" ? "Uploading…" : "Attach a scan or photo"}
              </button>
            )}
            {scan ? <ScanResultNote scan={scan} /> : !file && <small className="pf-hint">Mappe reads it on this device, checks the numbers and fills the form for you.</small>}
            <input
              ref={fileInput}
              type="file"
              accept="image/*,application/pdf"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void attach(f);
              }}
            />
          </div>
        )}

        <div className="pf-sheetacts">
          {item && (
            <button
              type="button"
              className="pill danger"
              disabled={!!busy}
              onClick={async () => {
                if (!sure) return setSure(true);
                setBusy("delete");
                try {
                  await store.deleteProfileItem(item.id);
                  onDeleted(item.id);
                } catch {
                  say("Could not delete");
                  setBusy("");
                }
              }}
            >
              {sure ? "Tap again to delete" : "Delete"}
            </button>
          )}
          <button type="submit" className="pill dark" disabled={!ok || !!busy}>
            {busy === "save" ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function PhoneFields({ fields, set, country, ok }: { fields: Record<string, string>; set: (k: string, v: string) => void; country: Country; ok: boolean }) {
  const uid = useId();
  const quick = QUICK_COUNTRIES.map((c) => countryOf(c)!).concat(QUICK_COUNTRIES.includes(country.code) ? [] : [country]);
  return (
    <>
      <div className="field">
        <span>Country</span>
        <div className="pf-cchips" role="radiogroup" aria-label="Country">
          {quick.map((c) => (
            <button key={c.code} type="button" role="radio" aria-checked={c.code === country.code} className={c.code === country.code ? "on" : ""} onClick={() => set("country", c.code)}>
              <Flag c={c} small />
              {c.name}
            </button>
          ))}
          <label className="pf-more">
            <span className="sr">All countries</span>
            <select value="" onChange={(e) => e.target.value && set("country", e.target.value)}>
              <option value="">More…</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} +{c.dial}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${uid}-tel`}>Number</label>
        <span className={`pf-tel${ok ? "" : " bad"}`}>
          <b className="pf-mono" aria-hidden>
            +{country.dial}
          </b>
          <input
            id={`${uid}-tel`}
            aria-describedby={`${uid}-tel-hint`}
            className="pf-mono"
            value={fields.number ?? ""}
            inputMode="tel"
            autoComplete="tel-national"
            maxLength={20}
            aria-invalid={!ok}
            placeholder={country.example ?? ""}
            onChange={(e) => set("number", e.target.value.replace(/[^\d\s-]/g, ""))}
          />
        </span>
        <small className="pf-hint" id={`${uid}-tel-hint`}>
          {ok ? `+${country.dial}. ${country.hint ?? "Type the number without the country code."}` : "That number looks too short or too long."}
        </small>
      </div>
      <div className="field">
        <span>Label</span>
        <div className="pf-cchips">
          {PHONE_LABELS.map((l) => (
            <button key={l} type="button" aria-pressed={fields.label === l} className={fields.label === l ? "on" : ""} onClick={() => set("label", l)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <label className="switch">
        <span>
          <b>On WhatsApp</b>
          <small>Lets your public card show a WhatsApp button</small>
        </span>
        <input type="checkbox" checked={fields.whatsapp === "yes"} onChange={(e) => set("whatsapp", e.target.checked ? "yes" : "")} />
        <i />
      </label>
      <label className="switch">
        <span>
          <b>Main number</b>
          <small>Shown first, and used by the WhatsApp button</small>
        </span>
        <input type="checkbox" checked={fields.main === "yes"} onChange={(e) => set("main", e.target.checked ? "yes" : "")} />
        <i />
      </label>
    </>
  );
}

/** A round flag drawn from stripes; countries without one get their two-letter code. */
function Flag({ c, small }: { c: Country | undefined; small?: boolean }) {
  const s = small ? 18 : 40;
  const f = c?.flag;
  return (
    <svg className="pf-flag" width={s} height={s} viewBox="0 0 40 40" aria-hidden>
      <clipPath id={`fc${c?.code}${s}`}>
        <circle cx="20" cy="20" r="20" />
      </clipPath>
      <g clipPath={`url(#fc${c?.code}${s})`}>
        {!f ? (
          <>
            <rect width="40" height="40" fill="#e9e8e4" />
            <text x="20" y="25" textAnchor="middle" fontSize="13" fontWeight="600" fill="#3a3a3e" fontFamily="system-ui">
              {c?.code ?? "?"}
            </text>
          </>
        ) : "disc" in f ? (
          <>
            <rect width="40" height="40" fill={f.bg} />
            <circle cx={f.bg === "#fff" ? 20 : 18} cy="20" r="9" fill={f.disc} />
          </>
        ) : (
          f.c.map((col, i) =>
            f.dir === "h" ? <rect key={i} y={(40 / f.c.length) * i} width="40" height={40 / f.c.length + 0.5} fill={col} /> : <rect key={i} x={(40 / f.c.length) * i} width={40 / f.c.length + 0.5} height="40" fill={col} />,
          )
        )}
      </g>
      <circle cx="20" cy="20" r="19.5" fill="none" stroke="rgba(0,0,0,.08)" />
    </svg>
  );
}

/* ---------- Icons ---------- */

const I = ({ children, size = 20 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const LockIcon = () => (
  <I size={15}>
    <rect x="4" y="11" width="16" height="10" rx="3" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </I>
);
const ClockIcon = () => (
  <I>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </I>
);
const EyeIcon = () => (
  <I size={18}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12" />
    <circle cx="12" cy="12" r="3" />
  </I>
);
const EyeOffIcon = () => (
  <I size={18}>
    <path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </I>
);
const CopyIcon = () => (
  <I size={18}>
    <rect x="9" y="9" width="12" height="12" rx="3" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </I>
);
const ClipIcon = () => (
  <I size={16}>
    <path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7" />
  </I>
);
const ICONS: Record<SectionKey, ReactNode> = {
  phones: (
    <I>
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </I>
  ),
  ids: (
    <I>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <circle cx="9" cy="12" r="2.2" />
      <path d="M14 10h4M14 14h3" />
    </I>
  ),
  insurance: (
    <I>
      <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
      <path d="M12 9v6M9 12h6" />
    </I>
  ),
  bank: (
    <I>
      <path d="M3 10 12 4l9 6" />
      <path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" />
    </I>
  ),
  education: (
    <I>
      <path d="m2 9 10-5 10 5-10 5z" />
      <path d="M6 11v5c3 2 9 2 12 0v-5" />
    </I>
  ),
  work: (
    <I>
      <rect x="3" y="7" width="18" height="13" rx="3" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
    </I>
  ),
};

type ScanNote =
  | { state: "reading" | "none" | "error" }
  | { state: "done"; title: string; checked: boolean; count: number; unsure: string[]; expired?: string };

/** What reading the attached scan gave: filled fields, whether the check digits matched, and what to look at. */
function ScanResultNote({ scan }: { scan: ScanNote }) {
  if (scan.state === "reading")
    return (
      <p className="pf-scan-note reading" role="status">
        <i aria-hidden />
        Reading the scan on this device…
      </p>
    );
  if (scan.state === "error") return <p className="pf-scan-note warn" role="status">This scan could not be read. Fill the form by hand.</p>;
  if (scan.state !== "done") return <p className="pf-scan-note" role="status">Nothing for this section was found in the scan. It is still attached.</p>;
  return (
    <div className={`pf-scan-note ${scan.checked ? "ok" : "warn"}`} role="status">
      <b>{scan.checked ? `${scan.title}: check digits match` : `${scan.title}: the check digits do not match`}</b>
      <span>
        {scan.count ? `Filled ${scan.count} ${scan.count === 1 ? "field" : "fields"} above. ` : "Your fields were already filled, so nothing was changed. "}
        {scan.checked ? "Look them over, then save." : "The scan may be blurred: check every number against the document."}
      </span>
      {scan.unsure.length > 0 && <span>Not sure about: {scan.unsure.join(", ")}.</span>}
      {scan.expired && <span className="pf-scan-exp">This document expired on {scan.expired.split("-").reverse().join(".")}.</span>}
    </div>
  );
}
