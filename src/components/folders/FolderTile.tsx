"use client";

import { useRef, type CSSProperties, type DragEvent, type PointerEvent } from "react";
import { filesLabel, type Folder } from "@/lib/folders";
import { formatBytes } from "@/lib/uploads";
import { MoreIcon, StarIcon } from "@/components/icons";
import FolderIcon from "./FolderIcon";
import NameField from "./NameField";
import type { ArrangeItem } from "@/lib/arrange";

type Props = {
  folder: Folder;
  selected: boolean;
  editing: boolean;
  dropping: boolean;
  onTap: (id: string) => void;
  onToggleStar: (id: string) => void;
  onOpenMenu: (id: string, x: number, y: number) => void;
  onRename: (id: string, name: string, fromBlur: boolean) => boolean;
  onCancelRename: () => void;
  onDragState: (id: string | null) => void;
  /** Gets the whole DataTransfer, so dropped folders keep their structure. */
  onDropData: (id: string, dt: DataTransfer) => void;
  showStar?: boolean;
  /** Drag to arrange. A touch hold without moving then opens the menu. */
  arrange?: ArrangeItem;
  /** What is inside: previews and a line such as "5 photos · 2 PDFs". */
  peek?: FolderPeek;
};

export type FolderPeek = { thumbs: string[]; summary: string };

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

export default function FolderTile(p: Props) {
  const { folder: f } = p;
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const longPressed = useRef(false);

  const clearPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (p.arrange && !p.editing) return p.arrange.onPointerDown(e);
    if (e.pointerType === "mouse" || p.editing || (e.target as HTMLElement).closest("button,input")) return;
    const { clientX: x, clientY: y } = e;
    longPressed.current = false;
    press.current = {
      x,
      y,
      timer: window.setTimeout(() => {
        longPressed.current = true;
        press.current = null;
        navigator.vibrate?.(10);
        p.onOpenMenu(f.id, x, y);
      }, 480),
    };
  };

  return (
    <article
      ref={p.arrange?.ref}
      data-arrange={p.arrange ? "" : undefined}
      onKeyDown={p.arrange?.onKeyDown}
      aria-keyshortcuts={p.arrange ? "Alt+ArrowLeft Alt+ArrowRight" : undefined}
      className={`tile${p.dropping ? " drop" : ""}`}
      data-tile={f.id}
      tabIndex={0}
      data-selected={p.selected}
      aria-label={`${f.name}, ${filesLabel(f.files)}`}
      style={{ "--c": f.color } as CSSProperties}
      onClick={(e) => {
        if (longPressed.current) {
          longPressed.current = false;
          return;
        }
        if ((e.target as HTMLElement).closest("button,input") || p.editing) return;
        p.onTap(f.id);
      }}
      onContextMenu={(e) => {
        if (p.editing) return;
        e.preventDefault();
        p.onOpenMenu(f.id, e.clientX, e.clientY);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => {
        if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 8) clearPress();
      }}
      onPointerUp={clearPress}
      onPointerCancel={clearPress}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        p.onDragState(f.id);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) p.onDragState(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        p.onDragState(null);
        p.onDropData(f.id, e.dataTransfer);
      }}
    >
      <FolderIcon color={f.color} papers={p.peek?.thumbs} />
      <div className="tact">
        {p.showStar !== false && (
        <button
          type="button"
          className="ib star"
          aria-pressed={f.starred}
          aria-label={`${f.starred ? "Unstar" : "Star"} ${f.name}`}
          onClick={() => p.onToggleStar(f.id)}
        >
          <StarIcon />
        </button>
        )}
        <button
          type="button"
          className="ib"
          aria-haspopup="menu"
          aria-label={`More for ${f.name}`}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            p.onOpenMenu(f.id, r.right - 250, r.bottom + 6);
          }}
        >
          <MoreIcon />
        </button>
      </div>
      {p.editing ? (
        <NameField
          initial={f.name}
          label="Folder name"
          onCommit={(v, blur) => p.onRename(f.id, v, blur)}
          onCancel={p.onCancelRename}
        />
      ) : (
        <h3>{f.name}</h3>
      )}
      <p className="mono">
        <span>{filesLabel(f.files)}</span>
        {f.important && (
          <span className="impt">
            <i className="dot" />
            Important
          </span>
        )}
      </p>
      {!!p.peek?.summary && (
        <p className="tsum">
          {p.peek.summary}
          {f.bytes ? ` · ${formatBytes(f.bytes)}` : ""}
        </p>
      )}
    </article>
  );
}
