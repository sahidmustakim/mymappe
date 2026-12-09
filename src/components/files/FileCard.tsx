"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { FileItem } from "@/lib/folders";
import { fileDate, fileKind, formatBytes } from "@/lib/uploads";
import { MoreIcon } from "@/components/icons";
import type { ArrangeItem } from "@/lib/arrange";

export { fileDate } from "@/lib/uploads";

/** File type badge shown when there is no preview: the extension on a page, coloured by kind. */
export function FileGlyph({ mime, name }: { mime: string; name: string }) {
  const kind = fileKind(mime);
  const dot = name.lastIndexOf(".");
  const ext = kind === "pdf" ? "PDF" : dot > 0 && name.length - dot <= 6 ? name.slice(dot + 1).toUpperCase() : "FILE";
  return (
    <span className={`glyph ${kind}`} aria-hidden>
      <span className="pg" />
      <b>{ext}</b>
    </span>
  );
}

type Props = {
  file: FileItem;
  thumb: string | null;
  onOpen: () => void;
  onMenu: (x: number, y: number) => void;
  /** Selection mode: a tap ticks the card instead of opening it. */
  selecting?: boolean;
  checked?: boolean;
  onToggle?: (range: boolean) => void;
  /** Extra line under the name, for example in the Trash. */
  detail?: string;
  /** Drag to arrange. A touch hold without moving then opens the menu. */
  arrange?: ArrangeItem;
};

/** A document card: a page-shaped preview, its name, size and date. Tap opens it; long-press or right-click for more. */
export default function FileCard({ file: f, thumb, onOpen, onMenu, selecting, checked, onToggle, detail, arrange }: Props) {
  const [broken, setBroken] = useState(false);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const longPressed = useRef(false);
  const clear = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  const down = (e: PointerEvent) => {
    if (arrange && !selecting) return arrange.onPointerDown(e);
    if (e.pointerType === "mouse" || (e.target as HTMLElement).closest("button.ib")) return;
    const { clientX: x, clientY: y } = e;
    longPressed.current = false;
    press.current = {
      x,
      y,
      timer: window.setTimeout(() => {
        longPressed.current = true;
        press.current = null;
        navigator.vibrate?.(10);
        onMenu(x, y);
      }, 480),
    };
  };

  return (
    <article
      ref={arrange?.ref}
      data-arrange={arrange ? "" : undefined}
      aria-keyshortcuts={arrange ? "Alt+ArrowLeft Alt+ArrowRight" : undefined}
      className={`fcard${selecting ? " sel" : ""}${checked ? " on" : ""}`}
      data-key={f.id}
      tabIndex={0}
      role={selecting ? "checkbox" : undefined}
      aria-checked={selecting ? !!checked : undefined}
      aria-label={`${f.name}, ${formatBytes(f.size)}`}
      onClick={(e) => {
        if (longPressed.current) {
          longPressed.current = false;
          return;
        }
        if ((e.target as HTMLElement).closest("button.ib")) return;
        // Cmd, Ctrl or Shift click selects, like in Finder.
        if (selecting || e.metaKey || e.ctrlKey || e.shiftKey) return onToggle?.(e.shiftKey);
        onOpen();
      }}
      onKeyDown={(e) => {
        if (arrange && !selecting) arrange.onKeyDown(e);
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (selecting) onToggle?.(false);
          else onOpen();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
      onPointerDown={down}
      onPointerMove={(e) => {
        if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 8) clear();
      }}
      onPointerUp={clear}
      onPointerCancel={clear}
    >
      <div className="thumb">
        {thumb && !broken ? (
          // Previews come from this site (or a local blob in demo mode), so next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)} />
        ) : (
          <FileGlyph mime={f.mime} name={f.name} />
        )}
      </div>
      <span className="chk" aria-hidden>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <div className="fmeta">
        <b title={f.name}>{f.name}</b>
        <span className="mono">{detail ?? `${formatBytes(f.size)} · ${fileDate(f.createdAt)}`}</span>
      </div>
      {!selecting && (
      <button
        type="button"
        className="ib"
        aria-haspopup="menu"
        aria-label={`More for ${f.name}`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(r.right - 230, r.bottom + 6);
        }}
      >
        <MoreIcon />
      </button>
      )}
    </article>
  );
}
