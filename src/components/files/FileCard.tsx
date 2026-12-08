"use client";

import { useRef, useState, type PointerEvent } from "react";
import { isImage, isPdf, type FileItem } from "@/lib/folders";
import { formatBytes } from "@/lib/uploads";
import { MoreIcon } from "@/components/icons";

const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
export const fileDate = (t: number) => day.format(t);

/** File type badge shown when there is no preview yet. */
export function FileGlyph({ mime, name }: { mime: string; name: string }) {
  const ext = isPdf(mime) ? "PDF" : isImage(mime) ? (name.split(".").pop() ?? "IMG").slice(0, 4).toUpperCase() : "FILE";
  return (
    <span className={`glyph${isPdf(mime) ? " pdf" : ""}`} aria-hidden>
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
};

/** A document card: a page-shaped preview, its name, size and date. Tap opens it; long-press or right-click for more. */
export default function FileCard({ file: f, thumb, onOpen, onMenu }: Props) {
  const [broken, setBroken] = useState(false);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const longPressed = useRef(false);
  const clear = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  const down = (e: PointerEvent) => {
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
      className="fcard"
      tabIndex={0}
      aria-label={`${f.name}, ${formatBytes(f.size)}`}
      onClick={(e) => {
        if (longPressed.current) {
          longPressed.current = false;
          return;
        }
        if ((e.target as HTMLElement).closest("button.ib")) return;
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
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
      <div className="fmeta">
        <b title={f.name}>{f.name}</b>
        <span className="mono">
          {formatBytes(f.size)} · {fileDate(f.createdAt)}
        </span>
      </div>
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
    </article>
  );
}
