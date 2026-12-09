"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { FOLDER_COLORS, type Folder } from "@/lib/folders";

export type MenuAction = "open" | "rename" | "star" | "pin" | "important" | "delete";
export type ShareWindow = { key: string; label: string };

export const SHARE_WINDOWS: ShareWindow[] = [
  { key: "1h", label: "1 h" },
  { key: "24h", label: "24 h" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
];

type Props = {
  folder: Folder;
  x: number;
  y: number;
  onAction: (a: MenuAction) => void;
  onColor: (hex: string) => void;
  onShare: (w: ShareWindow) => void;
  onClose: () => void;
  /** Pin, star and important only apply to folders on the home screen. */
  nested?: boolean;
};

export default function FolderMenu({ folder: f, x, y, onAction, onColor, onShare, onClose, nested }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    setPos({
      left: Math.max(8, Math.min(x, window.innerWidth - w - 8)),
      top: Math.max(8, y + h > window.innerHeight - 8 ? y - h : y),
    });
    el.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [x, y]);

  useEffect(() => {
    const away = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", onClose);
    // Close on a real scroll only. A scroll that is just settling when the menu opens must not shut it at once.
    const y0 = window.scrollY;
    const scrolled = () => Math.abs(window.scrollY - y0) > 12 && onClose();
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", scrolled);
    };
  }, [onClose]);

  return (
    <div ref={ref} className="menu glass" role="menu" aria-label={`${f.name} actions`} style={pos}>
      <button role="menuitem" onClick={() => onAction("open")}>
        Open<kbd>↵</kbd>
      </button>
      <button role="menuitem" onClick={() => onAction("rename")}>
        Rename<kbd>Double-tap</kbd>
      </button>
      {!nested && (
        <>
          <button role="menuitem" onClick={() => onAction("star")}>
            {f.starred ? "Unstar" : "Star"}
            <kbd>S</kbd>
          </button>
          <button role="menuitem" onClick={() => onAction("pin")}>
            {f.pinned ? "Unpin from shelf" : "Pin to shelf"}
          </button>
          <button role="menuitem" onClick={() => onAction("important")}>
            {f.important ? "Remove important" : "Mark as important"}
          </button>
        </>
      )}
      <hr />
      <div className="ml">Colour</div>
      <div className="dots" role="radiogroup" aria-label="Folder colour">
        {FOLDER_COLORS.map((c) => (
          <button
            key={c.hex}
            type="button"
            role="radio"
            aria-checked={c.hex === f.color}
            aria-label={c.name}
            style={{ "--c": c.hex } as CSSProperties}
            onClick={() => onColor(c.hex)}
          />
        ))}
      </div>
      <div className="ml">Copy share link, expires in</div>
      <div className="chips">
        {SHARE_WINDOWS.map((w) => (
          <button key={w.key} type="button" onClick={() => onShare(w)}>
            {w.label.replace(" days", "d")}
          </button>
        ))}
      </div>
      <hr />
      <button role="menuitem" className="del" onClick={() => onAction("delete")}>
        Delete folder<kbd>⌫</kbd>
      </button>
    </div>
  );
}
