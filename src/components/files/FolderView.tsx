"use client";

import { Fragment, type ReactNode, type Ref } from "react";
import { filesLabel, type FileItem, type FolderContents } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import { CheckCircleIcon, ChevronLeftIcon, DownloadIcon, FolderPlusIcon, SortIcon, UploadIcon } from "@/components/icons";
import FolderIcon from "@/components/folders/FolderIcon";
import FileCard from "./FileCard";
import type { ArrangeItem } from "@/lib/arrange";

type Props = {
  store: FolderStore;
  contents: FolderContents | null;
  /** Subfolder tiles, drawn by the dashboard so they behave exactly like the ones at home. */
  tiles: ReactNode;
  hasTiles: boolean;
  gridRef?: Ref<HTMLDivElement>;
  filesRef?: Ref<HTMLDivElement>;
  selecting: boolean;
  checked: Set<string>;
  onSelectMode: () => void;
  onToggle: (id: string, range: boolean) => void;
  dropping: boolean;
  onNavigate: (id: string | null) => void;
  onNewFolder: () => void;
  onAdd: () => void;
  /** The current sort, shown on the Sort button. onSort opens the menu below it. */
  sortLabel: string;
  onSort: (x: number, y: number) => void;
  /** Saves this folder and everything in it as one ZIP. */
  onDownload: () => void;
  zipping: boolean;
  onOpenFile: (index: number) => void;
  /** A file that was just added. */
  fresh?: string | null;
  onFileMenu: (file: FileItem, x: number, y: number) => void;
  onDragState: (on: boolean) => void;
  onDrop: (dt: DataTransfer) => void;
  /** Files in the order shown while one is being dragged. */
  fileOrder?: string[];
  fileArrange?: (id: string) => ArrangeItem;
};

const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

/** An open folder: where you are, the folders inside, and the files as page previews. */
export default function FolderView({ gridRef, filesRef, ...p }: Props) {
  const c = p.contents;
  const parent = c && c.path.length > 1 ? c.path[c.path.length - 2] : null;

  return (
    <main
      className={`wrap fv${p.dropping ? " drop" : ""}`}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        p.onDragState(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) p.onDragState(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        p.onDragState(false);
        p.onDrop(e.dataTransfer);
      }}
    >
      <nav className="crumbs" aria-label="Folder path">
        <button type="button" className="back glass" onClick={() => p.onNavigate(parent?.id ?? null)} aria-label={`Back to ${parent?.name ?? "Home"}`}>
          <ChevronLeftIcon />
        </button>
        <ol>
          <li>
            <button type="button" onClick={() => p.onNavigate(null)}>Home</button>
          </li>
          {c?.path.map((x, i) => (
            <Fragment key={x.id}>
              <li aria-hidden className="sep">/</li>
              <li>
                {i === c.path.length - 1 ? (
                  <span aria-current="page">{x.name}</span>
                ) : (
                  <button type="button" onClick={() => p.onNavigate(x.id)}>{x.name}</button>
                )}
              </li>
            </Fragment>
          ))}
        </ol>
      </nav>

      <section className="fvh">
        <div className="ring">
          <FolderIcon color={c?.folder.color ?? "#3D7BFA"} />
        </div>
        <div className="fvt">
          <h1>{c?.folder.name ?? " "}</h1>
          <p className="mono">
            {c ? `${filesLabel(c.files.length)}${c.folders.length ? ` · ${c.folders.length} ${c.folders.length === 1 ? "folder" : "folders"}` : ""}` : "Opening…"}
          </p>
        </div>
        <div className="tools">
          {!!c?.files.length && (
            <button className="sortb" type="button" onClick={p.onSelectMode} aria-pressed={p.selecting}>
              <CheckCircleIcon />
              {p.selecting ? "Done" : "Select"}
            </button>
          )}
          {!!(c?.files.length || c?.folders.length) && (
            <button
              className="sortb"
              type="button"
              aria-haspopup="menu"
              aria-label={`Sort: ${p.sortLabel}`}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                p.onSort(r.left, r.bottom + 6);
              }}
            >
              <SortIcon />
              {p.sortLabel}
            </button>
          )}
          <button className="sortb ico" type="button" onClick={p.onDownload} disabled={!c?.folder.files || p.zipping} aria-label={`Download ${c?.folder.name ?? "folder"} as ZIP`}>
            <DownloadIcon width={18} height={18} />
            <span className="lbl">{p.zipping ? "Zipping…" : "Download"}</span>
          </button>
          <button className="sortb ico" type="button" onClick={p.onNewFolder} disabled={!c} aria-label="New folder">
            <FolderPlusIcon width={18} height={18} />
            <span className="lbl">New folder</span>
          </button>
          <button className="pill dark" type="button" onClick={p.onAdd} disabled={!c}>
            <UploadIcon />
            Add files
          </button>
        </div>
      </section>

      {!c ? (
        <div className="fgrid">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="fcard ghost" aria-hidden>
              <div className="thumb" />
              <div className="fmeta"><b>&nbsp;</b><span className="mono">&nbsp;</span></div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {p.hasTiles && (
            <>
              <div className="sh">
                <h2>Folders</h2>
                <span className="mono">{c.folders.length}</span>
              </div>
              <div className="tiles sub" ref={gridRef}>{p.tiles}</div>
            </>
          )}
          <div className="sh">
            <h2>Files</h2>
            <span className="mono">{c.files.length ? filesLabel(c.files.length) : ""}</span>
          </div>
          {c.files.length ? (
            <div className="fgrid" ref={filesRef}>
              {(p.fileOrder ?? c.files.map((f) => f.id)).map((id) => c.files.find((f) => f.id === id)).filter((f): f is FileItem => !!f).map((f) => (
                <FileCard
                  key={f.id}
                  arrange={p.fileArrange?.(f.id)}
                  file={f}
                  fresh={p.fresh === f.id}
                  thumb={p.store.thumbUrl(f)}
                  onOpen={() => p.onOpenFile(c.files.indexOf(f))}
                  onMenu={(x, y) => p.onFileMenu(f, x, y)}
                  selecting={p.selecting}
                  checked={p.checked.has(f.id)}
                  onToggle={(range) => p.onToggle(f.id, range)}
                />
              ))}
            </div>
          ) : (
            <button type="button" className="emptyf" onClick={p.onAdd}>
              <UploadIcon width={26} height={26} />
              <b>No files here yet</b>
              <span>Drop files or a whole folder here, or tap to add.</span>
            </button>
          )}
        </>
      )}
      <div className="dropveil" aria-hidden>
        <span className="glass">Drop to add to {c?.folder.name ?? "this folder"}</span>
      </div>
    </main>
  );
}
