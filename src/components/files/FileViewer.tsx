"use client";

import { useEffect, useRef, useState } from "react";
import { isImage, isPdf, type FileItem } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import { formatBytes } from "@/lib/uploads";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, DownloadIcon, ExternalIcon, MoreIcon } from "@/components/icons";
import { FileGlyph, fileDate } from "./FileCard";

type Props = {
  store: FolderStore;
  files: FileItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  onMenu: (file: FileItem, x: number, y: number) => void;
};

/** Phones and tablets cannot show a PDF inside a page reliably, so there the viewer hands it to the system viewer. */
const useTouch = () => useState(() => window.matchMedia("(pointer: coarse)").matches)[0];

/** Full-screen glass viewer. Arrow keys or a swipe move between files, Escape closes. */
export default function FileViewer({ store, files, index, onIndex, onClose, onMenu }: Props) {
  const f = files[index];
  const touch = useTouch();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Per-file flags: they reset by themselves when the file changes.
  const [brokenThumb, setBrokenThumb] = useState<string | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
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
        {isImage(f.mime) ? (
          // The file streams from this site (or a local blob in demo mode).
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f.id} className={`vimg${loaded ? " in" : ""}`} src={url} alt={f.name} onLoad={() => setLoadedId(f.id)} draggable={false} />
        ) : isPdf(f.mime) && !touch ? (
          <iframe key={f.id} className="vpdf" src={`${url}#view=FitH`} title={f.name} />
        ) : (
          <div className="vcard glass">
            <div className="vprev">
              {isPdf(f.mime) && thumb && thumbOk ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb} alt="" onError={() => setBrokenThumb(f.id)} draggable={false} />
              ) : (
                <FileGlyph mime={f.mime} name={f.name} />
              )}
            </div>
            <b>{f.name}</b>
            <a className="pill dark" href={url} target="_blank" rel="noopener noreferrer">
              {isPdf(f.mime) ? "Open PDF" : "Open"}
            </a>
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
      </div>
    </div>
  );
}
