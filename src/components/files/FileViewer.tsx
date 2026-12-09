"use client";

import { useEffect, useRef, useState } from "react";
import type { FileItem } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import { fileKind, formatBytes } from "@/lib/uploads";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, DetailsIcon, DownloadIcon, ExternalIcon, MoreIcon } from "@/components/icons";
import FileDetails from "@/components/smart/FileDetails";
import type { SectionKey } from "@/lib/profile";
import { FileGlyph, fileDate } from "./FileCard";

type Props = {
  store: FolderStore;
  files: FileItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  onMenu: (file: FileItem, x: number, y: number) => void;
  onProfile: (section: SectionKey) => void;
  onRead: (file: FileItem) => void;
  say: (msg: string) => void;
};

/** Phones and tablets cannot show a PDF inside a page reliably, so there the viewer hands it to the system viewer. */
const useTouch = () => useState(() => window.matchMedia("(pointer: coarse)").matches)[0];

/** Full-screen glass viewer. Arrow keys or a swipe move between files, Escape closes. */
export default function FileViewer({ store, files, index, onIndex, onClose, onMenu, onProfile, onRead, say }: Props) {
  const f = files[index];
  const touch = useTouch();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Per-file flags: they reset by themselves when the file changes.
  const [brokenThumb, setBrokenThumb] = useState<string | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const many = files.length > 1;
  const go = (d: number) => many && onIndex((index + d + files.length) % files.length);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      prev?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, [role=menu]")) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  if (!f) return null;
  const url = store.fileUrl(f);
  const drive = store.driveUrl(f);
  const thumb = store.thumbUrl(f);
  const thumbOk = brokenThumb !== f.id;
  const loaded = loadedId === f.id;
  const kind = fileKind(f.mime);
  // Some photos (HEIC outside Safari) cannot be drawn by the browser; offer them as a download instead.
  const showImage = kind === "image" && brokenThumb !== `img:${f.id}`;

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={f.name}>
      <header className="vbar glass">
        <button ref={closeRef} type="button" className="vb" onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
        <div className="vtitle">
          <b title={f.name}>{f.name}</b>
          <span className="mono">
            {formatBytes(f.size)} · {fileDate(f.createdAt)}
            {many && ` · ${index + 1} of ${files.length}`}
          </span>
        </div>
        <a className="vb" href={store.fileUrl(f, true)} download={f.name} aria-label="Download">
          <DownloadIcon />
        </a>
        <button type="button" className="vb" aria-label="Details" aria-pressed={details} onClick={() => setDetails((d) => !d)}>
          <DetailsIcon />
        </button>
        {drive && (
          <a className="vb hide-s" href={drive} target="_blank" rel="noopener noreferrer" aria-label="Open in Google Drive">
            <ExternalIcon />
          </a>
        )}
        <button
          type="button"
          className="vb"
          aria-haspopup="menu"
          aria-label="More"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            onMenu(f, r.right - 230, r.bottom + 8);
          }}
        >
          <MoreIcon />
        </button>
      </header>

      <div
        className="stage"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) go(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => (swipe.current = null)}
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {showImage ? (
          // The file streams from this site (or a local blob in demo mode).
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f.id} className={`vimg${loaded ? " in" : ""}`} src={url} alt={f.name} onLoad={() => setLoadedId(f.id)} onError={() => setBrokenThumb(`img:${f.id}`)} draggable={false} />
        ) : kind === "pdf" && !touch ? (
          <iframe key={f.id} className="vpdf" src={`${url}#view=FitH`} title={f.name} />
        ) : kind === "video" ? (
          <video key={f.id} className="vvid" src={url} controls playsInline preload="metadata" />
        ) : kind === "audio" ? (
          <div className="vcard glass">
            <div className="vprev"><FileGlyph mime={f.mime} name={f.name} /></div>
            <b>{f.name}</b>
            <audio key={f.id} src={url} controls preload="metadata" />
          </div>
        ) : kind === "text" ? (
          <TextPreview key={f.id} url={url} csv={/csv|tab-separated/.test(f.mime) || /\.(csv|tsv)$/i.test(f.name)} />
        ) : (
          <div className="vcard glass">
            <div className="vprev">
              {thumb && thumbOk && kind !== "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb} alt="" onError={() => setBrokenThumb(f.id)} draggable={false} />
              ) : (
                <FileGlyph mime={f.mime} name={f.name} />
              )}
            </div>
            <b>{f.name}</b>
            {kind === "pdf" ? (
              <a className="pill dark" href={url} target="_blank" rel="noopener noreferrer">
                Open PDF
              </a>
            ) : (
              <>
                <span className="vhint">This kind of file cannot be shown here.</span>
                <a className="pill dark" href={store.fileUrl(f, true)} download={f.name}>
                  Download
                </a>
                {drive && (
                  <a className="pill" href={drive} target="_blank" rel="noopener noreferrer">
                    Open in Google Drive
                  </a>
                )}
              </>
            )}
          </div>
        )}
        {many && (
          <>
            <button type="button" className="vnav prev glass" onClick={() => go(-1)} aria-label="Previous file">
              <ChevronLeftIcon />
            </button>
            <button type="button" className="vnav next glass" onClick={() => go(1)} aria-label="Next file">
              <ChevronRightIcon />
            </button>
          </>
        )}
        {details && <FileDetails store={store} file={f} onClose={() => setDetails(false)} onProfile={onProfile} onRead={onRead} say={say} />}
      </div>
    </div>
  );
}

const PREVIEW_BYTES = 512 * 1024;

/** Splits CSV or TSV into rows, honouring quotes. Enough for a preview, not a full parser. */
function parseTable(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (rows.length >= 500) return rows;
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

/** Shows the start of a text file, or a CSV as a table. Text is put on the page as text, never as HTML. */
function TextPreview({ url, csv }: { url: string; csv: boolean }) {
  const [state, setState] = useState<{ text: string; cut: boolean } | "error" | null>(null);
  useEffect(() => {
    let live = true;
    fetch(url, { headers: { range: `bytes=0-${PREVIEW_BYTES - 1}` } })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const text = await r.text();
        const total = Number(r.headers.get("content-range")?.split("/")[1]);
        if (live) setState({ text: text.slice(0, PREVIEW_BYTES), cut: text.length > PREVIEW_BYTES || total > PREVIEW_BYTES });
      })
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
  }, [url]);

  if (state === null) return <div className="vtext glass"><p className="mono">Loading…</p></div>;
  if (state === "error") return <div className="vtext glass"><p>Could not load this file.</p></div>;
  const rows = csv ? parseTable(state.text, state.text.split("\n", 1)[0].includes("\t") ? "\t" : ",") : null;
  return (
    <div className="vtext glass">
      {rows ? (
        <div className="vtable">
          <table>
            <thead>
              <tr>{rows[0]?.map((c, i) => <th key={i}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {rows.slice(1).map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <pre>{state.text}</pre>
      )}
      {(state.cut || (rows && rows.length >= 500)) && <p className="mono vcut">Showing the start of the file. Download it to see everything.</p>}
    </div>
  );
}
