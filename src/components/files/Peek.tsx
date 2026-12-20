"use client";

import { useEffect, useState } from "react";
import type { FileItem } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import { fileDate, fileKind, formatBytes } from "@/lib/uploads";
import { FileGlyph } from "./FileCard";

/**
 * Hold a file to look at it: a large preview while the finger (or mouse button) stays down.
 * It takes no taps itself, so letting go anywhere closes it.
 */
export default function Peek({ store, file }: { store: FolderStore | null; file: FileItem | null }) {
  // The last file stays drawn while the preview fades out.
  const [shown, setShown] = useState<FileItem | null>(file);
  const [failed, setFailed] = useState<string | null>(null);
  if (file && file !== shown) setShown(file);

  useEffect(() => {
    if (!file) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, [file]);

  const f = store ? shown : null;
  const kind = f ? fileKind(f.mime) : null;
  const video = !!f && f.mime.startsWith("video/");
  const src = f && store && failed !== f.id ? (kind === "image" ? store.fileUrl(f) : store.thumbUrl(f, true)) : null;

  return (
    <div className="peek" data-on={!!file} aria-hidden={!file} role="presentation">
      {f && store && (
        <figure className="peek-card glass" key={f.id}>
          <div className="peek-media">
            {video ? (
              <video src={store.fileUrl(f)} poster={store.thumbUrl(f, true) ?? undefined} autoPlay muted playsInline loop />
            ) : src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" draggable={false} onError={() => setFailed(f.id)} />
            ) : (
              <FileGlyph mime={f.mime} name={f.name} />
            )}
          </div>
          <figcaption>
            <b>{f.name}</b>
            <span className="mono">
              {formatBytes(f.size)} · {fileDate(f.createdAt)}
            </span>
          </figcaption>
        </figure>
      )}
    </div>
  );
}
