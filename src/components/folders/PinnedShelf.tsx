"use client";

import type { CSSProperties } from "react";
import { filesLabel, luminance, sortFolders, type Folder } from "@/lib/folders";
import { applyOrder } from "@/lib/order";
import { useArrange } from "@/lib/arrange";

type Props = {
  folders: Folder[];
  dropping: string | null;
  onOpen: (id: string) => void;
  onDragState: (id: string | null) => void;
  onDropData: (id: string, dt: DataTransfer) => void;
  /** Your own order of the shelf. */
  order?: string[];
  onArrange: (ids: string[]) => void;
};

/** Pinned folders drawn as physical tabbed folders that tip open on hover or while files hover over them. */
export default function PinnedShelf({ folders, dropping, onOpen, onDragState, onDropData, order, onArrange }: Props) {
  const pinned = applyOrder(sortFolders(folders.filter((f) => f.pinned), "az"), order, (f) => f.id);
  const arr = useArrange({ ids: pinned.map((f) => f.id), onArrange, layout: "grid", skip: "input,[data-no-arrange]" });
  if (!pinned.length) return <div className="pins"><div className="empty">Pin a folder from its menu to keep it on this shelf.</div></div>;

  return (
    <div className="pins">
      {arr.order.map((id) => pinned.find((f) => f.id === id)).filter((f): f is Folder => !!f).map((f) => (
        <button
          key={f.id}
          {...arr.item(f.id)}
          aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
          type="button"
          className={`pf${dropping === f.id ? " drop" : ""}`}
          style={{ "--c": f.color, "--tc": luminance(f.color) > 0.55 ? "rgba(0,0,0,.78)" : "#fff" } as CSSProperties}
          aria-label={`${f.name}, ${filesLabel(f.files)}`}
          onClick={() => onOpen(f.id)}
          onDragOver={(e) => {
            if (!Array.from(e.dataTransfer.types).includes("Files")) return;
            e.preventDefault();
            onDragState(f.id);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onDragState(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDragState(null);
            onDropData(f.id, e.dataTransfer);
          }}
        >
          <span className="bk" />
          <span className="tab">{f.name}</span>
          <span className="pp" />
          <span className="pp" />
          <span className="fr">
            <span className="mk">M</span>
            <span className="flags">
              {f.starred && <span className="flag">★ Starred</span>}
              {f.important && <span className="flag i">Important</span>}
            </span>
            <span className="meta">
              <b>{f.name}</b>
              <span className="mono">{filesLabel(f.files)}</span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
