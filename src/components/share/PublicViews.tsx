import type { CSSProperties, ReactNode } from "react";
import type { FileItem } from "@/lib/folders";
import { DEFAULT_FREEZE_MESSAGE, isLight, type CardDesign, type Profile, type Share } from "@/lib/shares";
import { Cover } from "./CardFace";
import Countdown from "./Countdown";
import { fileDate, fileKind, formatBytes } from "@/lib/uploads";
import FolderIcon from "@/components/folders/FolderIcon";
import { FileGlyph } from "@/components/files/FileCard";
import { DownloadIcon } from "@/components/icons";

/*
 * What a visitor sees at /s/<link>. No hooks here: the server page and the demo page both use it.
 * Nothing about the owner shows except the public name they chose.
 */

/** The page takes on the card's design: a business page for Work, a gallery for Photos, dark for Minimal. */
export function PublicShell({ color, design = "documents", children }: { color: string; design?: CardDesign; children: ReactNode }) {
  const light = design !== "work" && design !== "minimal" && isLight(color);
  return (
    <main className={`pub pd-${design}${light ? " plight" : ""}`} style={{ "--c": color } as CSSProperties}>
      <div className="pubbg" aria-hidden />
      <div className="pubin">{children}</div>
      <footer className="pubft">
        <a href="https://github.com/sahidmustakim/mymappe" rel="noopener noreferrer">
          Shared with <b>Mappe</b>
        </a>
      </footer>
    </main>
  );
}

const PauseIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden>
    <rect x="6.5" y="5" width="4" height="14" rx="1.6" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.6" />
  </svg>
);
/** "PNG image", "PDF document", "ZIP file". */
function kindLabel(f: FileItem) {
  const ext = f.name.match(/\.([A-Za-z0-9]{1,6})$/)?.[1]?.toUpperCase();
  const k = fileKind(f.mime);
  const word = k === "image" ? "image" : k === "pdf" ? "document" : k === "video" ? "video" : k === "audio" ? "audio" : k === "text" ? "text" : "file";
  return ext ? `${ext} ${word}` : word[0].toUpperCase() + word.slice(1);
}

const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);
const GoneIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M9.5 14.5 14.5 9.5M10 6.5l1.4-1.4a4 4 0 0 1 5.6 5.6L15.6 12M14 17.5l-1.4 1.4a4 4 0 0 1-5.6-5.6L8.4 12" />
  </svg>
);

/** Frozen, expired or missing: a calm card that says why, never what is behind it. */
export function Unavailable({ kind, share }: { kind: "frozen" | "expired" | "missing"; share?: Share }) {
  const who = share?.ownerName;
  const text =
    kind === "frozen"
      ? {
          icon: <PauseIcon />,
          title: "Link paused",
          body: share?.freezeMessage || DEFAULT_FREEZE_MESSAGE,
          foot: who ? `${who} paused this link for now.` : "The owner paused this link for now.",
        }
      : kind === "expired"
        ? { icon: <ClockIcon />, title: "Link expired", body: "This link has run out of time.", foot: who ? `Ask ${who} for a new one.` : "Ask the person who sent it for a new one." }
        : { icon: <GoneIcon />, title: "Link not available", body: "This link does not exist or was turned off.", foot: "Check the address, or ask for a new link." };
  return (
    <section className={`pcard glass state ${kind}`} aria-live="polite">
      <span className="picon">{text.icon}</span>
      <h1>{text.title}</h1>
      <p className="pmsg">{text.body}</p>
      <p className="pfoot">{text.foot}</p>
    </section>
  );
}


/** A title without its file extension: "Passport" rather than "Passport.pdf". */
export const plainTitle = (t: string) => t.replace(/\.[A-Za-z0-9]{1,6}$/, "") || t;

/** The top of a shared page in the card's design: its cover photo, the route of a trip, who it is for. */
function Band({ share, coverSrc }: { share: Share; coverSrc: string | null }) {
  const d = share.details;
  const cover = share.details.cover && coverSrc ? <Cover src={coverSrc} cover={share.details.cover} className="pband-photo" /> : null;
  if (share.design === "ticket")
    return (
      <div className="pband">
        {cover}
        {(d.from || d.to) && (
          <p className="proute">
            <b>{d.from || "···"}</b>
            <span aria-hidden>✈</span>
            <span className="sr-only">to</span>
            <b>{d.to || "···"}</b>
            <small>{[d.city && d.dest ? `${d.city} to ${d.dest}` : d.city || d.dest, d.dates].filter(Boolean).join(" · ")}</small>
          </p>
        )}
      </div>
    );
  if (share.design === "postcard" || share.design === "personal")
    return cover || d.forWho ? (
      <div className="pband">
        {cover}
        {d.forWho && <p className="pfor">For {d.forWho}</p>}
      </div>
    ) : null;
  if (share.design === "work" && d.label) return <p className="plabel mono">{d.label}</p>;
  return null;
}

function Head({ share, sub }: { share: Share; sub: string }) {
  const d = share.details;
  const extra = share.design === "work" ? d.role : share.design === "postcard" ? [d.count, d.dates].filter(Boolean).join(" · ") : null;
  return (
    <header className="phead">
      <div className="pht">
        <h1>{plainTitle(share.title)}</h1>
        {extra && <p className="pextra">{extra}</p>}
        <p className="mono">{sub}</p>
        {share.ownerName && <span className="pown">Shared by {share.ownerName}</span>}
      </div>
      <span className={`ptimer${share.expiresAt ? "" : " none"}`}>
        <ClockIcon />
        <span>
          <small>{share.expiresAt ? "Link expires in" : "Link"}</small>
          <Countdown expiresAt={share.expiresAt} reloadOnEnd />
        </span>
      </span>
    </header>
  );
}

const Note = ({ share }: { share: Share }) => (share.note ? <p className="pnote">{share.note}</p> : null);

/** One shared file: shown in the page when the browser can, otherwise a card with Download (if allowed). */
export function FileShare({ share, file, src, download, coverSrc = null }: { share: Share; file: FileItem; src: string; download: string | null; coverSrc?: string | null }) {
  const kind = fileKind(file.mime);
  return (
    <section className="pcard glass wide">
      {/* A photo shared on its own is already the main picture: no band above it. */}
      {!(kind === "image" && share.details.cover?.fileId === file.id) && <Band share={share} coverSrc={coverSrc} />}
      <Head share={share} sub={`${kindLabel(file)} · ${formatBytes(file.size)}`} />
      <Note share={share} />
      <div className="pstage">
        {kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={file.name} />
        ) : kind === "pdf" || kind === "text" ? (
          <iframe src={kind === "pdf" ? `${src}#view=FitH` : src} title={file.name} />
        ) : kind === "video" ? (
          <video src={src} controls playsInline preload="metadata" />
        ) : kind === "audio" ? (
          <div className="pother">
            <FileGlyph mime={file.mime} name={file.name} />
            <audio src={src} controls preload="metadata" />
          </div>
        ) : (
          <div className="pother">
            <FileGlyph mime={file.mime} name={file.name} />
            <p>{download ? "This kind of file cannot be shown in the browser." : "This kind of file cannot be shown in the browser, and downloading is turned off."}</p>
          </div>
        )}
      </div>
      {download && (
        <a className="pill dark pdl" href={download} download={file.name}>
          <DownloadIcon width={18} height={18} /> Download
        </a>
      )}
    </section>
  );
}

export type PublicFolderData = {
  folder: { id: string; name: string; color: string; parentId: string | null };
  folders: { id: string; name: string; color: string }[];
  files: FileItem[];
  isRoot: boolean;
};

/** A shared folder: its subfolders and files. Links stay inside the shared folder. */
export function FolderShare({ share, data, base, rootName, coverSrc = null }: { share: Share; data: PublicFolderData; base: string; rootName: string; coverSrc?: string | null }) {
  const empty = !data.folders.length && !data.files.length;
  // Photos cards open as a gallery: pictures first, as tiles, then anything else as a list.
  const gallery = share.design === "postcard" ? data.files.filter((f) => fileKind(f.mime) === "image") : [];
  const listed = gallery.length ? data.files.filter((f) => !gallery.includes(f)) : data.files;
  return (
    <section className="pcard glass wide">
      {data.isRoot && <Band share={share} coverSrc={coverSrc} />}
      <Head share={share} sub={`Folder · ${data.files.length} ${data.files.length === 1 ? "file" : "files"}`} />
      {!data.isRoot && (
        <nav className="pcrumb" aria-label="Path">
          <a href={data.folder.parentId && data.folder.parentId !== share.targetId ? `${base}?d=${data.folder.parentId}` : base}>← {rootName}</a>
          <span> / {data.folder.name}</span>
        </nav>
      )}
      <Note share={share} />
      {gallery.length > 0 && (
        <ul className="pgal" aria-label="Photos">
          {gallery.map((f) => (
            <li key={f.id}>
              <a href={`${base}?v=${f.id}`} aria-label={f.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${base}/f/${f.id}`} alt="" loading="lazy" decoding="async" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {empty ? (
        <p className="pempty">This folder is empty.</p>
      ) : !data.folders.length && !listed.length ? null : (
        <ul className="plist">
          {data.folders.map((f) => (
            <li key={f.id}>
              <a href={`${base}?d=${f.id}`}>
                <span className="pli">
                  <FolderIcon color={f.color} />
                </span>
                <b>{f.name}</b>
                <span className="mono">Folder</span>
              </a>
            </li>
          ))}
          {listed.map((f) => (
            <li key={f.id}>
              <a href={`${base}?v=${f.id}`}>
                <span className="pli">
                  <FileGlyph mime={f.mime} name={f.name} />
                </span>
                <b>{f.name}</b>
                <span className="mono">
                  {formatBytes(f.size)} · {fileDate(f.createdAt)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The profile card: a Linktree-style page with your name, a line about you and your links. */
export function ProfileShare({ share, profile, contact }: { share: Share; profile: Profile; contact: { whatsapp: string | null; email: string | null } }) {
  const name = profile.name || share.ownerName || share.title;
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const links = profile.show.links ? profile.links : [];
  return (
    <section className="pcard glass profile">
      <span className="pav" aria-hidden>
        {initials}
      </span>
      <h1>{name}</h1>
      {profile.show.headline && profile.headline && <p className="pmsg">{profile.headline}</p>}
      <Note share={share} />
      <ul className="plinks">
        {contact.whatsapp && (
          <li>
            <a className="pwa" href={contact.whatsapp} rel="noopener noreferrer nofollow" target="_blank">
              Message on WhatsApp
            </a>
          </li>
        )}
        {contact.email && (
          <li>
            <a href={contact.email} rel="nofollow">
              Email
            </a>
          </li>
        )}
        {links.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noopener noreferrer nofollow">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
      {!links.length && !contact.whatsapp && !contact.email && <p className="pempty">No links yet.</p>}
    </section>
  );
}
