import type { CSSProperties, FormEventHandler, ReactNode } from "react";
import type { FileItem } from "@/lib/folders";
import { DEFAULT_FREEZE_MESSAGE, expiryLabel, type Profile, type Share } from "@/lib/shares";
import { fileKind, formatBytes } from "@/lib/uploads";
import FolderIcon from "@/components/folders/FolderIcon";
import { FileGlyph, fileDate } from "@/components/files/FileCard";
import { DownloadIcon } from "@/components/icons";

/*
 * What a visitor sees at /s/<link>. No hooks here: the server page and the demo page both use it.
 * Nothing about the owner shows except the public name they chose.
 */

export function PublicShell({ color, children }: { color: string; children: ReactNode }) {
  return (
    <main className="pub" style={{ "--c": color } as CSSProperties}>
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
const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);
const LockIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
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

export function PinGate({
  title,
  owner,
  error,
  action,
  onSubmit,
}: {
  title: string;
  owner: string | null;
  error?: "wrong" | "locked";
  action?: string;
  onSubmit?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <section className="pcard glass state pin">
      <span className="picon">
        <LockIcon />
      </span>
      <h1>{title}</h1>
      <p className="pmsg">{owner ? `${owner} protected this with a PIN.` : "This link is protected with a PIN."}</p>
      <form className="pinform" method="post" action={action} onSubmit={onSubmit}>
        <label className="sr" htmlFor="pin">
          PIN
        </label>
        <input id="pin" name="pin" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4,6}" maxLength={6} required placeholder="PIN" autoFocus />
        <button className="pill dark" type="submit">
          Open
        </button>
      </form>
      {error && (
        <p className="perr" role="alert">
          {error === "locked" ? "Too many wrong tries. Try again in 15 minutes." : "That PIN is not right. Try again."}
        </p>
      )}
    </section>
  );
}

function Head({ share, sub }: { share: Share; sub: string }) {
  return (
    <header className="phead">
      <div>
        <h1>{share.title}</h1>
        <p className="mono">{sub}</p>
      </div>
      {share.ownerName && <span className="pown">Shared by {share.ownerName}</span>}
    </header>
  );
}

const Note = ({ share }: { share: Share }) => (share.note ? <p className="pnote">{share.note}</p> : null);

/** One shared file: shown in the page when the browser can, otherwise a card with Download (if allowed). */
export function FileShare({ share, file, src, download }: { share: Share; file: FileItem; src: string; download: string | null }) {
  const kind = fileKind(file.mime);
  return (
    <section className="pcard glass wide">
      <Head share={share} sub={`${file.name} · ${formatBytes(file.size)} · ${expiryLabel(share.expiresAt)}`} />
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
export function FolderShare({ share, data, base, rootName }: { share: Share; data: PublicFolderData; base: string; rootName: string }) {
  const empty = !data.folders.length && !data.files.length;
  return (
    <section className="pcard glass wide">
      <Head share={share} sub={`${data.files.length} ${data.files.length === 1 ? "file" : "files"} · ${expiryLabel(share.expiresAt)}`} />
      {!data.isRoot && (
        <nav className="pcrumb" aria-label="Path">
          <a href={data.folder.parentId && data.folder.parentId !== share.targetId ? `${base}?d=${data.folder.parentId}` : base}>← {rootName}</a>
          <span> / {data.folder.name}</span>
        </nav>
      )}
      <Note share={share} />
      {empty ? (
        <p className="pempty">This folder is empty.</p>
      ) : (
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
          {data.files.map((f) => (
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
export function ProfileShare({ share, profile }: { share: Share; profile: Profile }) {
  const name = profile.name || share.ownerName || share.title;
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <section className="pcard glass profile">
      <span className="pav" aria-hidden>
        {initials}
      </span>
      <h1>{name}</h1>
      {profile.headline && <p className="pmsg">{profile.headline}</p>}
      <Note share={share} />
      <ul className="plinks">
        {profile.links.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noopener noreferrer nofollow">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
      {!profile.links.length && <p className="pempty">No links yet.</p>}
    </section>
  );
}
