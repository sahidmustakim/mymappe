"use client";

import type { CSSProperties, Ref } from "react";
import { TRASH_DAYS, filesLabel, type TrashItem } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import { formatBytes } from "@/lib/uploads";
import { CheckCircleIcon, ChevronLeftIcon, TrashIcon } from "@/components/icons";
import FolderIcon from "@/components/folders/FolderIcon";
import FileCard from "./FileCard";

type Props = {
  store: FolderStore;
  items: TrashItem[] | null;
  gridRef?: Ref<HTMLDivElement>;
  selecting: boolean;
  checked: Set<string>;
  onBack: () => void;
  onSelectMode: () => void;
  onToggle: (id: string, range: boolean) => void;
  onMenu: (item: TrashItem, x: number, y: number) => void;
  onEmpty: () => void;
};

const DAY = 86_400_000;
export const daysLeft = (t: number) => Math.max(0, TRASH_DAYS - Math.floor((Date.now() - t) / DAY));
const left = (t: number) => {
  const d = daysLeft(t);
  return d <= 1 ? "Deleted for good today" : `${d} days left`;
};

/** Deleted files and folders. They still use Drive storage until they are deleted for good. */
export default function TrashView({ store, items, gridRef, selecting, checked, onBack, onSelectMode, onToggle, onMenu, onEmpty }: Props) {
  const size = items?.reduce((a, i) => a + i.size, 0) ?? 0;
  return (
    <main className="wrap fv trash">
      <nav className="crumbs" aria-label="Path">
        <button type="button" className="back glass" onClick={onBack} aria-label="Back to Home">
          <ChevronLeftIcon />
        </button>
        <ol>
          <li>
            <button type="button" onClick={onBack}>Home</button>
          </li>
          <li aria-hidden className="sep">/</li>
          <li>
            <span aria-current="page">Trash</span>
          </li>
        </ol>
      </nav>

      <section className="fvh">
        <div className="ring binring">
          <TrashIcon width={30} height={30} />
        </div>
        <div className="fvt">
          <h1>Trash</h1>
          <p className="mono">{items ? `${items.length} ${items.length === 1 ? "item" : "items"}${size ? ` · ${formatBytes(size)}` : ""}` : "Opening…"}</p>
        </div>
        <div className="tools">
          {!!items?.length && (
            <>
              <button className="sortb" type="button" onClick={onSelectMode} aria-pressed={selecting}>
                <CheckCircleIcon />
                {selecting ? "Done" : "Select"}
              </button>
              <button className="pill danger" type="button" onClick={onEmpty}>
                Empty Trash
              </button>
            </>
          )}
        </div>
      </section>

      <p className="tnote glass">
        Items in the Trash still use your Google Drive storage. Delete them for good to free the space, or they go by themselves after {TRASH_DAYS} days.
      </p>

      {!items ? (
        <div className="fgrid">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="fcard ghost" aria-hidden>
              <div className="thumb" />
              <div className="fmeta"><b>&nbsp;</b><span className="mono">&nbsp;</span></div>
            </div>
          ))}
        </div>
      ) : items.length ? (
        <div className="fgrid" ref={gridRef}>
          {items.map((it) =>
            it.kind === "file" ? (
              <FileCard
                key={it.id}
                file={{ id: it.id, name: it.name, mime: it.mime ?? "", size: it.size, createdAt: it.deletedAt }}
                thumb={store.kind === "demo" ? store.thumbUrl({ id: it.id, name: it.name, mime: it.mime ?? "", size: it.size, createdAt: 0 }) : null}
                detail={`${it.from ? `From ${it.from} · ` : ""}${left(it.deletedAt)}`}
                selecting={selecting}
                checked={checked.has(it.id)}
                onToggle={(range) => onToggle(it.id, range)}
                onOpen={() => onToggle(it.id, false)}
                onMenu={(x, y) => onMenu(it, x, y)}
              />
            ) : (
              <TrashFolder
                key={it.id}
                item={it}
                selecting={selecting}
                checked={checked.has(it.id)}
                onToggle={(range) => onToggle(it.id, range)}
                onMenu={(x, y) => onMenu(it, x, y)}
              />
            ),
          )}
        </div>
      ) : (
        <div className="emptyf tempty">
          <TrashIcon width={30} height={30} />
          <b>Trash is empty</b>
          <span>Deleted files and folders wait here before they are gone for good.</span>
        </div>
      )}
    </main>
  );
}

function TrashFolder({ item, selecting, checked, onToggle, onMenu }: { item: TrashItem; selecting: boolean; checked: boolean; onToggle: (range: boolean) => void; onMenu: (x: number, y: number) => void }) {
  return (
    <article
      className={`fcard tfold${selecting ? " sel" : ""}${checked ? " on" : ""}`}
      data-key={item.id}
      tabIndex={0}
      role="checkbox"
      aria-checked={checked}
      aria-label={`Folder ${item.name}, ${filesLabel(item.files ?? 0)}`}
      onClick={(e) => onToggle(e.shiftKey)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(false);
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
    >
      <div className="thumb" style={{ "--c": item.color } as CSSProperties}>
        <FolderIcon color={item.color} />
      </div>
      <span className="chk" aria-hidden>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <div className="fmeta">
        <b title={item.name}>{item.name}</b>
        <span className="mono">
          {filesLabel(item.files ?? 0)} · {left(item.deletedAt)}
        </span>
      </div>
    </article>
  );
}
