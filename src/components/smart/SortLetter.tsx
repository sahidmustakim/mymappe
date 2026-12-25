"use client";

/**
 * Sort a letter: take a photo or choose a file, Mappe reads it on this device and suggests a folder.
 * Nothing is filed until a tap, and the text that was read is dropped when this closes.
 */
import { useEffect, useRef, useState } from "react";
import FolderPicker from "@/components/files/FolderPicker";
import Sheet from "@/components/files/Sheet";
import FolderIcon from "@/components/folders/FolderIcon";
import { ScanIcon, FilesIcon, ShieldIcon } from "@/components/icons";
import { mask } from "@/lib/ask/mask";
import { withType } from "@/lib/folder-upload";
import { MAX_NAME, nextColor, type Crumb, type Folder } from "@/lib/folders";
import { isPdfFile, readPdf } from "@/lib/pdf";
import { enoughText, guessOnDevice, MAX_LETTER_FOLDERS, MAX_LETTER_TEXT, type LetterGuess } from "@/lib/smart/letter";
import { isImage, readText, warmUp } from "@/lib/smart/ocr";
import type { FolderStore } from "@/lib/storage/types";

type Props = {
  store: FolderStore;
  /** Folders on the home screen: the ones a letter is matched with. */
  home: Folder[];
  /** Whether masked text may go to the AI. Off: sorted on this device only. */
  ai: boolean;
  showSent: boolean;
  /** Uploads the letter. False when it was not saved. */
  onFile: (folder: Crumb, file: File, scan: boolean) => Promise<boolean>;
  onClose: () => void;
};

type Letter = { file: File; scan: boolean };
type Result = { guess: LetterGuess; by: "ai" | "device" | "none"; sent: string | null };

/** The first pages are enough to see what a letter is. */
const PAGES = 2;

async function textOf(file: File): Promise<string> {
  if (isPdfFile(file)) {
    const pdf = await readPdf(file, { max: PAGES });
    const pages: string[] = [];
    for (const p of pdf.read) pages.push(p.text.replace(/\s/g, "").length < 20 ? (await readText(p.image)).map((l) => l.text).join("\n") : p.text);
    return pages.join("\n");
  }
  if (isImage(file)) return (await readText(file)).map((l) => l.text).join("\n");
  return "";
}

export default function SortLetter({ store, home, ai, showSent, onFile, onClose }: Props) {
  const [letter, setLetter] = useState<Letter | null>(null);
  const [step, setStep] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  const online = ai && store.kind === "google-drive";

  useEffect(() => {
    live.current = true;
    warmUp();
    return () => {
      live.current = false;
    };
  }, []);

  const read = async (picked: File | undefined, scan: boolean) => {
    if (!picked) return;
    const file = withType(picked);
    setLetter({ file, scan });
    setStep("Reading the letter on this device");
    const nothing: Result = { guess: { folder: null, newName: null, what: null }, by: "none", sent: null };
    let out = nothing;
    try {
      const text = await textOf(file);
      if (!live.current) return;
      if (enoughText(text)) {
        const folders = home.slice(0, MAX_LETTER_FOLDERS);
        const names = folders.map((f) => f.name);
        let guess: LetterGuess | null = null;
        let sent: string | null = null;
        if (online) {
          setStep("Finding the right folder");
          sent = mask(text).slice(0, MAX_LETTER_TEXT);
          guess = await store.suggestFolder(sent, names).catch(() => null);
        }
        out = guess ? { guess, by: "ai", sent } : { guess: guessOnDevice(text, names), by: "device", sent };
      }
    } catch {
      out = nothing;
    }
    if (!live.current) return;
    setResult(out);
    setName(out.guess.newName);
  };

  const save = async (target: () => Promise<Crumb>) => {
    if (!letter || saving) return;
    setPicking(false);
    setSaving(true);
    setError("");
    const ok = await target()
      .then((c) => onFile(c, letter.file, letter.scan))
      .catch(() => false);
    if (!live.current) return;
    setSaving(false);
    if (ok) onClose();
    else setError("The letter was not saved. Try again.");
  };

  const folder = result && result.guess.folder !== null ? home[result.guess.folder] : null;
  const typed = name?.trim() ?? "";

  if (picking)
    return <FolderPicker title="Save the letter in which folder?" action="Save" store={store} home={home} onPick={(c) => void save(async () => c)} onClose={() => setPicking(false)} />;

  return (
    <Sheet label="Sort a letter" onClose={onClose} className="letter">
      {!letter ? (
        <>
          <div className="shead">
            <h2>Sort a letter</h2>
            <p>Mappe reads it and suggests a folder. You decide.</p>
          </div>
          <div className="addgrid">
            <button type="button" className="addopt" onClick={() => camera.current?.click()}>
              <span className="ai scan">
                <ScanIcon />
              </span>
              <b>Take a photo</b>
              <small>Saved as a small PDF</small>
            </button>
            <button type="button" className="addopt" onClick={() => files.current?.click()}>
              <span className="ai files">
                <FilesIcon />
              </span>
              <b>Choose a file</b>
              <small>A photo or a PDF</small>
            </button>
          </div>
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void read(e.target.files?.[0], true)} />
          <input ref={files} type="file" accept="image/*,application/pdf" hidden data-letter="file" onChange={(e) => void read(e.target.files?.[0], false)} />
          <p className="ss-private">
            <ShieldIcon />
            <span>
              {online
                ? "The photo is read on this device. Only its text goes to the AI (Groq), once, with ID and account numbers hidden. Names and addresses can be in it. Mappe does not keep the text."
                : "The letter is read and sorted on this device. No AI service sees it, and Mappe does not keep the text."}
            </span>
          </p>
        </>
      ) : !result ? (
        <div className="ss-status" role="status">
          <b>{step}…</b>
          <span className="mono">{letter.file.name}</span>
          <span className="pr-bar" aria-hidden>
            <i />
          </span>
        </div>
      ) : (
        <>
          <div className="shead" role="status">
            <h2>{folder ? `Put it in ${folder.name}?` : result.guess.newName ? "No folder fits yet" : "Where should it go?"}</h2>
            <p>
              {result.guess.what ??
                (folder
                  ? "Its words match this folder."
                  : result.guess.newName
                    ? "You can create one for it."
                    : result.by === "none"
                      ? "Mappe could not read enough text. A sharper photo may help, or choose a folder yourself."
                      : "Mappe could not tell what this is. Choose a folder yourself.")}
            </p>
          </div>
          {folder && name === null && (
            <button type="button" className="prow letter-go" disabled={saving} onClick={() => void save(async () => folder)}>
              <FolderIcon color={folder.color} />
              <span>
                <b>{saving ? "Saving…" : `Save in ${folder.name}`}</b>
                <small className="mono">{letter.file.name}</small>
              </span>
            </button>
          )}
          {name !== null && (
            <form
              className="rename"
              onSubmit={(e) => {
                e.preventDefault();
                if (typed) void save(() => store.ensureFolder(null, typed, nextColor(home.length)));
              }}
            >
              <label className="letter-name">
                <span>New folder</span>
                <input type="text" value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} />
              </label>
              <button type="submit" className="pill dark big" disabled={!typed || saving}>
                {saving ? "Saving…" : "Create and save"}
              </button>
            </form>
          )}
          {error && (
            <p className="letter-err" role="alert">
              {error}
            </p>
          )}
          <div className="letter-more">
            <button type="button" className="pill" disabled={saving} onClick={() => setPicking(true)}>
              Choose a folder
            </button>
            {name === null && (
              <button type="button" className="pill" disabled={saving} onClick={() => setName("")}>
                New folder
              </button>
            )}
          </div>
          {result.by !== "none" && (
            <p className="ss-private">
              <ShieldIcon />
              <span>
                {result.by === "ai" ? "Suggested by AI (Groq)." : result.sent ? "The AI did not answer, so this was sorted on this device." : "Sorted on this device."} Mappe does not keep the text, so search finds this letter by its file name only.
              </span>
            </p>
          )}
          {showSent && result.sent && (
            <details className="letter-sent">
              <summary>What was sent</summary>
              <pre>{result.sent}</pre>
              <small>And the names of your home folders.</small>
            </details>
          )}
        </>
      )}
    </Sheet>
  );
}
