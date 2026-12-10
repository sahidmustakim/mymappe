"use client";

import { useEffect, useMemo, useState } from "react";
import type { FileItem } from "@/lib/folders";
import { itemTitle, sectionOf, type ProfileItem, type SectionKey } from "@/lib/profile";
import type { FileNote } from "@/lib/smart/notes";
import type { FolderStore } from "@/lib/storage/types";
import { isImage } from "@/lib/smart/ocr";
import { isPdf } from "@/lib/folders";
import Explained from "@/components/ask/Explained";
import { ChevronRightIcon, CloseIcon, CopyIcon, SearchIcon, ShieldIcon } from "@/components/icons";

type Props = {
  store: FolderStore;
  file: FileItem;
  onClose: () => void;
  /** Opens the Profile section of an item made from this file. */
  onProfile: (section: SectionKey) => void;
  /** Reads this file with Smart scan now (photos only). */
  onRead: (file: FileItem) => void;
  say: (msg: string) => void;
};

/** "Details" on a file in the viewer: what is in the Profile from it, the other details, and the text that was read. */
export default function FileDetails({ store, file, onClose, onProfile, onRead, say }: Props) {
  // Keyed by file id, so a stale answer for another file is never shown.
  const [loaded, setLoaded] = useState<{ id: string; note: FileNote | null; items: ProfileItem[] } | null>(null);
  const [tab, setTab] = useState<"details" | "explained" | "text">("details");
  const [find, setFind] = useState("");
  const [forget, setForget] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([store.getFileNote(file.id).catch(() => null), store.listProfileItems().catch(() => [])]).then(([note, items]) => {
      if (live) setLoaded({ id: file.id, note, items: items.filter((i) => i.file?.id === file.id) });
    });
    return () => {
      live = false;
    };
  }, [file.id, store]);

  const data = loaded?.id === file.id ? loaded : null;
  const note = data?.note ?? null;
  const copy = (label: string, value: string) =>
    navigator.clipboard.writeText(value).then(
      () => say(`${label} copied`),
      () => say("Could not copy"),
    );

  const lines = useMemo(() => (note?.text ?? "").split("\n"), [note]);
  const q = find.trim().toLowerCase();
  const hits = q ? lines.filter((l) => l.toLowerCase().includes(q)).length : 0;

  return (
    <aside className="fdet glass" aria-label="Details" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <header>
        <b>Details</b>
        <button type="button" className="vb" onClick={onClose} aria-label="Close details">
          <CloseIcon />
        </button>
      </header>

      {!data ? (
        <p className="fdet-muted">Loading…</p>
      ) : !note && !data.items.length ? (
        <div className="fdet-empty">
          {isImage({ type: file.mime } as Blob) ? (
            <>
              <p>This photo has not been read yet. Smart scan reads it on this device and offers what it finds for your Profile.</p>
              <button type="button" className="pill dark big" onClick={() => onRead(file)}>
                Read this photo
              </button>
            </>
          ) : (
            isPdf(file.mime) ? (
              <>
                <p>This PDF has not been read yet. Smart scan reads its text, and its scanned pages like photos, on this device.</p>
                <button type="button" className="pill dark big" onClick={() => onRead(file)}>
                  Read this PDF
                </button>
              </>
            ) : (
              <p>Smart scan reads photos, camera scans and PDFs. Files like this one are not read.</p>
            )
          )}
        </div>
      ) : (
        <>
          {note?.text && (
            <div className="fdet-tabs" role="tablist" aria-label="Show">
              <button type="button" role="tab" aria-selected={tab === "details"} onClick={() => setTab("details")}>
                Details
              </button>
              <button type="button" role="tab" aria-selected={tab === "explained"} onClick={() => setTab("explained")}>
                Explained
              </button>
              <button type="button" role="tab" aria-selected={tab === "text"} onClick={() => setTab("text")}>
                Full text
              </button>
            </div>
          )}

          {tab === "details" ? (
            <div className="fdet-body">
              {data.items.map((i) => (
                <button key={i.id} type="button" className="fdet-item" onClick={() => onProfile(i.section)}>
                  <span className="fdet-chip" style={{ background: sectionOf(i.section)?.color }} aria-hidden />
                  <span>
                    <b>In your Profile</b>
                    <small>
                      {itemTitle(i)} in {sectionOf(i.section)?.name}
                    </small>
                  </span>
                  <ChevronRightIcon />
                </button>
              ))}
              {note && note.rest.length > 0 && (
                <section className="fdet-rest">
                  <span className="mono">Also on this document</span>
                  <ul>
                    {note.rest.map((r) => (
                      <li key={r.label}>
                        <span>
                          <small>{r.label}</small>
                          <b>{r.value}</b>
                        </span>
                        <button type="button" className="vb" aria-label={`Copy ${r.label}`} onClick={() => void copy(r.label, r.value)}>
                          <CopyIcon />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {note && !note.rest.length && !data.items.length && <p className="fdet-muted">Nothing with a check digit was found. The full text is kept for search.</p>}
            </div>
          ) : tab === "explained" && note ? (
            <Explained store={store} file={file} text={note.text} say={say} />
          ) : (
            <div className="fdet-body">
              <label className="fdet-find">
                <SearchIcon />
                <span className="sr">Find in this file</span>
                <input type="search" value={find} placeholder="Find in this file" onChange={(e) => setFind(e.target.value)} />
                {q && <small className="mono">{hits}</small>}
              </label>
              <pre className="fdet-text">
                {lines.map((l, i) => (
                  <span key={i} className={q && l.toLowerCase().includes(q) ? "hit" : undefined}>
                    {l}
                    {"\n"}
                  </span>
                ))}
              </pre>
            </div>
          )}

          {note && (
            <footer className="fdet-foot">
              <ShieldIcon />
              <span>
                The text is stored encrypted.{" "}
                <button
                  type="button"
                  className={forget ? "sure" : undefined}
                  onClick={async () => {
                    if (!forget) return setForget(true);
                    await store.deleteFileNote(file.id).catch(() => {});
                    setLoaded({ id: file.id, note: null, items: data.items });
                    setForget(false);
                    setTab("details");
                    say("Text forgotten. The file stays.");
                  }}
                >
                  {forget ? "Tap again to forget it" : "Forget the text"}
                </button>
              </span>
            </footer>
          )}
        </>
      )}
    </aside>
  );
}
