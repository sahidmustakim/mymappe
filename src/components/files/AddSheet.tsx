"use client";

import { useState, type ComponentType, type SVGProps } from "react";
import { SparkIcon } from "@/components/ask/AskPanel";
import { FilesIcon, FolderPlusIcon, FolderUpIcon, PhotoIcon, QrIcon, ScanIcon } from "@/components/icons";
import Sheet from "./Sheet";

export type AddKind = "files" | "photos" | "scan" | "folder" | "new-folder" | "qr" | "letter";

const OPTIONS: { kind: AddKind; label: string; hint: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { kind: "files", label: "Files", hint: "Any kind of file", Icon: FilesIcon },
  { kind: "photos", label: "Photos", hint: "From your library", Icon: PhotoIcon },
  { kind: "scan", label: "Scan", hint: "Camera to small PDF", Icon: ScanIcon },
  { kind: "folder", label: "Folder", hint: "Keeps its subfolders", Icon: FolderUpIcon },
];

/** The "+" menu: what to add, and where it goes. */
export default function AddSheet({ target, onPick, onClose }: { target: string | null; onPick: (k: AddKind) => void; onClose: () => void }) {
  // Folder picking needs webkitdirectory, which some phone browsers lack.
  const [folders] = useState(() => "webkitdirectory" in document.createElement("input") && !/iPhone|iPod/.test(navigator.userAgent));

  return (
    <Sheet label="Add" onClose={onClose}>
      <div className="shead">
        <h2>Add</h2>
        <p>{target ? <>Goes into <b>{target}</b></> : "Choose what to add, then where it goes"}</p>
      </div>
      <div className="addgrid">
        {OPTIONS.filter((o) => o.kind !== "folder" || folders).map(({ kind, label, hint, Icon }) => (
          <button key={kind} type="button" className="addopt" onClick={() => onPick(kind)}>
            <span className={`ai ${kind}`}>
              <Icon />
            </span>
            <b>{label}</b>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <button type="button" className="addrow" onClick={() => onPick("letter")}>
        <span className="ai letter">
          <SparkIcon />
        </span>
        <span>
          <b>Sort a letter for me</b>
          <small>Mappe reads it and suggests a folder</small>
        </span>
      </button>
      <button type="button" className="addrow" onClick={() => onPick("new-folder")}>
        <span className="ai new-folder">
          <FolderPlusIcon />
        </span>
        <span>
          <b>New folder</b>
          <small>{target ? `Inside ${target}` : "On your home screen"}</small>
        </span>
      </button>
      <button type="button" className="addrow" onClick={() => onPick("qr")}>
        <span className="ai qr">
          <QrIcon />
        </span>
        <span>
          <b>Scan a QR code</b>
          <small>Mappe links are checked before they open</small>
        </span>
      </button>
    </Sheet>
  );
}
