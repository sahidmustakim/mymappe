"use client";

import { useMemo, type CSSProperties } from "react";
import { filesLabel } from "@/lib/folders";
import { KIND_LABEL, computeStats, type FileWhere, type FolderSize, type Inventory, type Kind } from "@/lib/inventory";
import { fileDate, formatBytes } from "@/lib/uploads";
import { ChevronLeftIcon, DownloadIcon } from "@/components/icons";

const BADGE: Record<Kind, string> = { pdf: "PDF", image: "IMG", video: "VID", doc: "DOC", other: "FILE" };
const KIND_COLOR: Record<Kind, string> = { pdf: "#FF5E3A", image: "#3D7BFA", video: "#8B6CF6", doc: "#4CC764", other: "#A3925A" };

type Props = {
  inv: Inventory | null;
  /** Google Drive storage, when signed in. */
  usage: { used: number; limit: number | null } | null;
  /** The folder being zipped, if any. */
  zipping: string | null;
  onBack: () => void;
  onOpenFolder: (id: string) => void;
  onOpenFile: (f: FileWhere) => void;
  onDownload: (id: string) => void;
};

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const pctLabel = (part: number, whole: number) => {
  const p = whole ? (part / whole) * 100 : 0;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
};

/** Everything in Mappe at a glance: how much, what kind, what is biggest, and what may be there twice. */
export default function StatsView({ inv, usage, zipping, onBack, onOpenFolder, onOpenFile, onDownload }: Props) {
  const s = useMemo(() => (inv ? computeStats(inv) : null), [inv]);

  const folderRow = (f: FolderSize, whole: number) => (
    <li key={f.id} className="st-row" style={{ "--c": f.color, "--w": `${Math.max(2, pct(f.bytes, whole))}%` } as CSSProperties}>
      <button type="button" className="st-main" onClick={() => onOpenFolder(f.id)}>
        <span className="st-dot" aria-hidden />
        <span className="st-name">
          <b>{f.name}</b>
          <small>
            {filesLabel(f.files)}
            {f.folders ? ` · ${f.folders} ${f.folders === 1 ? "folder" : "folders"}` : ""}
            {f.parentId ? ` · ${f.path.split(" / ").slice(0, -1).join(" / ")}` : ""}
          </small>
        </span>
        <span className="st-num">
          <b>{formatBytes(f.bytes)}</b>
          <small>{pctLabel(f.bytes, whole)}</small>
        </span>
        <span className="st-bar" aria-hidden><i /></span>
      </button>
      <button
        type="button"
        className="ib st-dl"
        onClick={() => onDownload(f.id)}
        disabled={!f.files || !!zipping}
        aria-label={`Download ${f.name} as ZIP`}
        title="Download as ZIP"
      >
        {zipping === f.id ? <span className="st-spin" aria-hidden /> : <DownloadIcon width={20} height={20} />}
      </button>
    </li>
  );

  const fileRow = (f: FileWhere, i?: number) => (
    <li key={f.id}>
      <button type="button" className="st-file" onClick={() => onOpenFile(f)}>
        {i !== undefined && <span className="st-rank mono">{i + 1}</span>}
        <span className="st-kind" style={{ background: KIND_COLOR[f.kind] }} aria-hidden>
          {BADGE[f.kind]}
        </span>
        <span className="st-name">
          <b>{f.name}</b>
          <small>{f.path}</small>
        </span>
        <b className="st-size">{formatBytes(f.size)}</b>
      </button>
    </li>
  );

  return (
    <main className="wrap fv stats">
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
            <span aria-current="page">Stats</span>
          </li>
        </ol>
      </nav>

      <section className="fvh">
        <div className="fvt">
          <h1>Stats</h1>
          <p className="mono">{s ? `${filesLabel(s.files)} · ${s.folders} folders · ${formatBytes(s.bytes)}` : "Counting…"}</p>
        </div>
      </section>

      {!s ? (
        <div className="st-tiles" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="st-tile glass ghost" />)}
        </div>
      ) : !s.files ? (
        <p className="tnote glass">No files yet. Add some and this page shows how much you keep, what kind, and what takes the most room.</p>
      ) : (
        <>
          <div className="st-tiles">
            <div className="st-tile glass">
              <small>Total size</small>
              <b>{formatBytes(s.bytes)}</b>
              {usage && <span>{pctLabel(s.bytes, usage.used)} of your Drive use</span>}
            </div>
            <div className="st-tile glass">
              <small>Files</small>
              <b>{s.files}</b>
              <span>Average {formatBytes(Math.round(s.average))}</span>
            </div>
            <div className="st-tile glass">
              <small>Folders</small>
              <b>{s.folders}</b>
              <span>{s.top.length} on Home</span>
            </div>
            <div className="st-tile glass">
              <small>Largest file</small>
              <b>{formatBytes(s.largest[0].size)}</b>
              <span title={s.largest[0].name}>{s.largest[0].name}</span>
            </div>
          </div>

          <section className="st-card glass" aria-labelledby="st-kinds">
            <h2 id="st-kinds">By type</h2>
            <div className="st-stack" role="img" aria-label={s.kinds.map((k) => `${KIND_LABEL[k.kind]} ${pctLabel(k.bytes, s.bytes)}`).join(", ")}>
              {s.kinds.map((k) => (
                <i key={k.kind} style={{ width: `${Math.max(1, (k.bytes / s.bytes) * 100)}%`, background: KIND_COLOR[k.kind] }} />
              ))}
            </div>
            <ul className="st-legend">
              {s.kinds.map((k) => (
                <li key={k.kind}>
                  <span className="st-dot" style={{ "--c": KIND_COLOR[k.kind] } as CSSProperties} aria-hidden />
                  <b>{KIND_LABEL[k.kind]}</b>
                  <span>{filesLabel(k.files)}</span>
                  <span>{formatBytes(k.bytes)}</span>
                  <span className="st-pc">{pctLabel(k.bytes, s.bytes)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="st-card glass" aria-labelledby="st-top">
            <div className="st-h">
              <h2 id="st-top">Folders on Home</h2>
              <span className="mono">Tap to open · ZIP to download</span>
            </div>
            <ul className="st-list">{s.top.map((f) => folderRow(f, s.bytes))}</ul>
          </section>

          {s.biggestFolders.some((f) => f.parentId) && (
            <section className="st-card glass" aria-labelledby="st-big">
              <div className="st-h">
                <h2 id="st-big">Biggest folders anywhere</h2>
              </div>
              <ul className="st-list">{s.biggestFolders.map((f) => folderRow(f, s.bytes))}</ul>
            </section>
          )}

          <section className="st-card glass" aria-labelledby="st-largest">
            <div className="st-h">
              <h2 id="st-largest">Largest files</h2>
              <span className="mono">Top {s.largest.length}</span>
            </div>
            <ol className="st-list">{s.largest.map((f, i) => fileRow(f, i))}</ol>
          </section>

          <section className="st-card glass" aria-labelledby="st-dupes">
            <div className="st-h">
              <h2 id="st-dupes">Possible duplicates</h2>
              <span className="mono">{s.duplicates.length ? `${s.duplicates.length} found` : "None"}</span>
            </div>
            {s.duplicates.length ? (
              <ul className="st-dupes">
                {s.duplicates.map((d) => (
                  <li key={d.copies.map((c) => c.id).join()}>
                    <p>
                      <b>{d.copies.length} files of exactly {formatBytes(d.size)}</b>
                      <small>Same size{d.copies.every((c) => c.name.toLowerCase() === d.name.toLowerCase()) ? " and name" : ""}. Keep one, move the others to the Trash.</small>
                    </p>
                    <ul className="st-list">{d.copies.map((c) => fileRow(c))}</ul>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="st-ok">No two files look like copies of each other. Nothing is stored twice.</p>
            )}
          </section>

          <section className="st-card glass" aria-labelledby="st-more">
            <h2 id="st-more">More facts</h2>
            <dl className="st-facts">
              <div>
                <dt>Smallest file</dt>
                <dd>
                  <button type="button" onClick={() => onOpenFile(s.smallest[0])}>{s.smallest[0].name}</button>
                  <small>{formatBytes(s.smallest[0].size)} · {s.smallest[0].path}</small>
                </dd>
              </div>
              <div>
                <dt>Added last</dt>
                <dd>
                  <button type="button" onClick={() => onOpenFile(s.newest[0])}>{s.newest[0].name}</button>
                  <small>{fileDate(s.newest[0].createdAt)} · {s.newest[0].path}</small>
                </dd>
              </div>
              {s.deepest && (
                <div>
                  <dt>Deepest folder</dt>
                  <dd>
                    {s.deepest.path}
                    <small>{s.deepest.depth} levels down</small>
                  </dd>
                </div>
              )}
              <div>
                <dt>Empty folders</dt>
                <dd>
                  {s.empty.length ? s.empty.map((f) => f.path).join(", ") : "None"}
                  {!!s.empty.length && <small>{s.empty.length} with no files</small>}
                </dd>
              </div>
              {usage && (
                <div>
                  <dt>Google Drive</dt>
                  <dd>
                    {formatBytes(usage.used)} used{usage.limit ? ` of ${formatBytes(usage.limit)}` : ""}
                    <small>Mappe&apos;s files are {formatBytes(s.bytes)} of that{usage.limit ? `, ${formatBytes(Math.max(0, usage.limit - usage.used))} free` : ""}</small>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </>
      )}
    </main>
  );
}
