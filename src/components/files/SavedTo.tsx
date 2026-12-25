"use client";

import { useEffect, useState } from "react";
import FolderIcon from "@/components/folders/FolderIcon";
import { CheckCircleIcon, WarnIcon } from "@/components/icons";
import type { Crumb, FileItem } from "@/lib/folders";

/** "there": the same file was already in the folder, so nothing new was saved. */
export type SaveOutcome = { state: "saved" | "there" | "failed"; file: FileItem | null };
/** Where an upload goes, and how it ended. */
export type Destination = { folder: Crumb; done: Promise<SaveOutcome> };

export function useOutcome(to?: Destination): SaveOutcome | null {
  const [out, setOut] = useState<SaveOutcome | null>(null);
  useEffect(() => {
    let live = true;
    void to?.done.then((o) => live && setOut(o));
    return () => {
      live = false;
    };
  }, [to]);
  return out;
}

const LABEL = { saved: "Saved in", there: "Already in", failed: "Not saved in" };

/** Says which folder a file is going to, then that it is there. */
export default function SavedTo({ folder, outcome, name }: { folder: Crumb; outcome: SaveOutcome | null; name?: string }) {
  const file = outcome?.file?.name ?? name;
  return (
    <div className="savedto" data-state={outcome?.state ?? "saving"} role="status">
      <FolderIcon color={folder.color} />
      <span>
        <small>{outcome ? LABEL[outcome.state] : "Saving to"}</small>
        <b>{folder.name}</b>
        {file && <small className="sv-file">{file}</small>}
      </span>
      {outcome && (outcome.state === "failed" ? <WarnIcon /> : <CheckCircleIcon />)}
    </div>
  );
}
