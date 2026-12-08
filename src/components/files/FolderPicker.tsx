"use client";

import { useEffect, useState } from "react";
import { filesLabel, type Crumb, type Folder } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import FolderIcon from "@/components/folders/FolderIcon";
import Sheet from "./Sheet";

type Props = {
  title: string;
  action: string;
  store: FolderStore;
  home: Folder[];
  /** A folder that cannot be chosen, for example the one a file is already in. */
  current?: string | null;
  /** Folders to start inside, top first (for example the path of the open folder). */
  start?: Crumb[];
  onPick: (folder: Crumb) => void;
  onClose: () => void;
};

/**
 * Choose a folder. Tap a folder to pick it, or the arrow to look inside and pick a subfolder.
 * Picking must stay a direct tap, because it may open the system file picker right after.
 */
export default function FolderPicker({ title, action, store, home, current, start = [], onPick, onClose }: Props) {
  const [trail, setTrail] = useState<Crumb[]>(start);
  const [loaded, setLoaded] = useState<{ id: string; items: Folder[] } | null>(null);
  const here = trail[trail.length - 1] ?? null;
  const items = here ? (loaded?.id === here.id ? loaded.items : null) : home;

  useEffect(() => {
    if (!here) return;
    let live = true;
    store
      .open(here.id)
      .then((c) => live && setLoaded({ id: here.id, items: c.folders }))
      .catch(() => live && setLoaded({ id: here.id, items: [] }));
    return () => {
      live = false;
    };
  }, [here, store]);

  const sorted = [...(items ?? [])].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Sheet label={title} onClose={onClose} className="picker">
      <div className="shead">
        {here ? (
          <button type="button" className="pback" onClick={() => setTrail((t) => t.slice(0, -1))}>
            <ChevronLeftIcon width={18} height={18} />
            {trail.length > 1 ? trail[trail.length - 2].name : "Home"}
          </button>
        ) : null}
        <h2>{here ? here.name : title}</h2>
        {here && (
          <button type="button" className="pill dark phere" disabled={here.id === current} onClick={() => onPick(here)}>
            {action} here
          </button>
        )}
      </div>
      <ul className="plist">
        {items === null ? (
          <li className="pnone">Loading…</li>
        ) : !sorted.length ? (
          <li className="pnone">{here ? "No folders inside" : "No folders yet"}</li>
        ) : (
          sorted.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                className="prow"
                disabled={f.id === current}
                onClick={() => onPick({ id: f.id, name: f.name, color: f.color })}
              >
                <FolderIcon color={f.color} />
                <span>
                  <b>{f.name}</b>
                  <small className="mono">{f.id === current ? "Current folder" : filesLabel(f.files)}</small>
                </span>
              </button>
              <button
                type="button"
                className="pin"
                aria-label={`Look inside ${f.name}`}
                onClick={() => setTrail((t) => [...t, { id: f.id, name: f.name, color: f.color }])}
              >
                <ChevronRightIcon width={18} height={18} />
              </button>
            </li>
          ))
        )}
      </ul>
    </Sheet>
  );
}
