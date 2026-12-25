"use client";

import { pdfLines, readPdf, scannedPages } from "@/lib/pdf";
import { useEffect, useMemo, useState } from "react";
import type { FileItem } from "@/lib/folders";
import type { ProfileItem, ProfileItemInput } from "@/lib/profile";
import { REMIND_DAYS } from "@/lib/profile";
import type { FolderStore } from "@/lib/storage/types";
import { extract, type Draft, type Finding, type Line, type ScanResult } from "@/lib/smart/extract";
import { readText } from "@/lib/smart/ocr";
import SavedTo, { useOutcome, type Destination } from "@/components/files/SavedTo";
import { CheckIcon, ShieldIcon, WarnIcon } from "@/components/icons";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Props = {
  store: FolderStore;
  /** The photos as picked, before any scan-to-PDF conversion. */
  images: File[];
  /** Or a PDF: its text pages are read directly and its scanned pages like photos. */
  pdf?: File;
  /** Lines already read (by the PDF reading screen), with a picture of the first page. */
  preread?: { lines: Line[]; preview: Blob; name: string };
  /** The saved file the text belongs to (the PDF for a scan). Null if the upload failed. */
  saved: Promise<FileItem | null>;
  /** The folder the file goes to. Missing when a file that is already saved is read again. */
  to?: Destination;
  /** Opens that folder with the file in view. */
  onShow?: () => void;
  /** told: the person has seen where the file is. */
  onClose: (told?: boolean) => void;
  onAdded: (items: ProfileItem[], what: string) => void;
  /** Turns Smart scan off for future uploads. */
  onTurnOff: () => void;
};

type Phase = "reading" | "review" | "nothing" | "error";

const STEPS = ["Getting the reader ready", "Reading the text", "Checking the numbers"];

/** What the person decided for one field: on or off, and the value if they picked or typed one. */
type Choice = { on: boolean; value: string };
const fieldKey = (fi: number, key: string) => `${fi}:${key}`;

/**
 * Smart scan after an upload: reads the photo on this device, proposes Profile items for what it
 * can confirm with a check digit, and keeps the rest of the text with the file for search and Details.
 * Nothing goes into the Profile until the person taps Add.
 */
export default function SmartScan({ store, images, pdf, preread, saved, to, onShow, onClose, onAdded, onTurnOff }: Props) {
  const [phase, setPhase] = useState<Phase>("reading");
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [remind, setRemind] = useState(true);
  const [busy, setBusy] = useState(false);
  /** The picked photo, or the first page of the PDF once it is drawn. */
  const [pdfPreview, setPdfPreview] = useState<string | null>(null);
  const [pageNote, setPageNote] = useState<string | null>(null);
  const photoUrl = useMemo(() => (images[0] ? URL.createObjectURL(images[0]) : null), [images]);
  const preview = photoUrl ?? pdfPreview;
  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl]);
  useEffect(() => () => void (pdfPreview && URL.revokeObjectURL(pdfPreview)), [pdfPreview]);
  const outcome = useOutcome(to);
  const failed = outcome?.state === "failed";

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // Step 1 is the first load of the reader; it is quick once the files are cached.
        const t = window.setTimeout(() => live && setStep((s) => Math.max(s, 1)), 900);
        const lines = [];
        let pages: Blob[] = images;
        if (preread) {
          setPdfPreview(URL.createObjectURL(preread.preview));
          lines.push(...preread.lines);
          setStep(1);
        } else if (pdf) {
          const r = await readPdf(pdf, {
            onPage: (n, total) => live && setPageNote(total > 1 ? `Page ${n} of ${total}` : null),
          });
          if (!live) return;
          if (r.read[0]) setPdfPreview(URL.createObjectURL(r.read[0].image));
          lines.push(...pdfLines(r));
          pages = scannedPages(r).map((p) => p.image);
          if (r.pages > r.read.length) setPageNote(`The first ${r.read.length} of ${r.pages} pages`);
        }
        for (const img of pages) {
          lines.push(...(await readText(img)));
          if (!live) return;
          setStep(1);
        }
        window.clearTimeout(t);
        setStep(2);
        const r = extract(lines);
        const file = await saved;
        if (!live) return;
        // The text is kept with the file (sealed on the server) so search and Details can use it.
        if (file && (r.text || r.rest.length)) {
          await store.saveFileNote(file.id, { title: r.findings[0]?.title ?? null, text: r.text, rest: r.rest }).catch(() => {});
        }
        await new Promise((ok) => setTimeout(ok, reducedMotion() ? 0 : 500));
        if (!live) return;
        setStep(3);
        setResult(r);
        const start: Record<string, Choice> = {};
        r.findings.forEach((f, fi) => f.fields.forEach((d) => (start[fieldKey(fi, d.key)] = { on: !d.choices, value: d.choices ? "" : d.value })));
        setChoices(start);
        setPhase(r.findings.length ? "review" : "nothing");
      } catch {
        if (live) setPhase("error");
      }
    })();
    return () => {
      live = false;
    };
  }, [images, pdf, preread, saved, store]);

  const get = (fi: number, d: Draft) => choices[fieldKey(fi, d.key)] ?? { on: true, value: d.value };
  const set = (fi: number, d: Draft, c: Partial<Choice>) => setChoices((x) => ({ ...x, [fieldKey(fi, d.key)]: { ...get(fi, d), ...c } }));

  /** Rows the person decides on: everything but the document type, which names the card. */
  const rows = (f: Finding) => f.fields.filter((d) => d.key !== "type");
  const picked = (fi: number, f: Finding) => rows(f).filter((d) => get(fi, d).on && get(fi, d).value);
  const waiting = result?.findings.flatMap((f, fi) => rows(f).filter((d) => d.choices && !get(fi, d).value).map(() => fi)) ?? [];
  const missingMain = result?.findings.some((f, fi) => picked(fi, f).length && rows(f).some((d) => d.key === "bank" && !get(fi, d).value.trim())) ?? false;
  const count = result?.findings.reduce((n, f, fi) => n + picked(fi, f).length, 0) ?? 0;
  const hasExpiry = result?.findings.some((f, fi) => picked(fi, f).some((d) => d.key === "expires")) ?? false;

  const add = async () => {
    if (!result) return;
    setBusy(true);
    const file = await saved;
    const done: string[] = [];
    try {
      for (const [fi, f] of result.findings.entries()) {
        const on = picked(fi, f);
        if (!on.length) continue;
        const value = (k: string) => on.find((d) => d.key === k) && get(fi, on.find((d) => d.key === k)!).value;
        const fields: Record<string, string> = {};
        for (const d of f.fields) {
          if (["secret", "expires"].includes(d.key)) continue;
          const v = d.key === "type" ? d.value : value(d.key);
          if (v) fields[d.key] = v;
        }
        const expires = value("expires") || null;
        const input: ProfileItemInput = { section: f.section, fields, secret: value("secret") || undefined, expires, remind: !!expires && remind, fileId: file?.id ?? null };
        await store.saveProfileItem(input);
        done.push(f.title);
      }
      onAdded(await store.listProfileItems(), done.join(", "));
    } catch {
      setBusy(false);
      return;
    }
    onClose();
  };

  return (
    <div className="scrim ss-scrim" onPointerDown={(e) => e.target === e.currentTarget && phase !== "review" && onClose(phase !== "reading")}>
      <div className="sheet glass ss" role="dialog" aria-modal="true" aria-label={phase === "review" ? "Check what Smart scan found" : "Smart scan"}>
        <span className="grab" aria-hidden />

        {phase === "reading" && (
          <>
            <div className="ss-photo">
              {/* The picked photo, shown from memory. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {preview && <img src={preview} alt="" />}
              <span className="ss-line" aria-hidden />
            </div>
            <div className="ss-status">
              <b>Reading your document</b>
              <span className="mono">{preread ? preread.name : pdf ? (pageNote ?? pdf.name) : images.length > 1 ? `${images.length} pages` : images[0].name}</span>
            </div>
            <div className="ss-bar" aria-hidden>
              <i style={{ width: `${Math.round((step / 3) * 100)}%` }} />
            </div>
            <ol className="ss-steps" aria-live="polite">
              {STEPS.map((s, i) => (
                <li key={s} className={step > i ? "done" : step === i ? "now" : ""}>
                  <span aria-hidden>{step > i && <CheckIcon />}</span>
                  {s}
                </li>
              ))}
            </ol>
            <p className="ss-private">
              <ShieldIcon />
              Read on this device. The photo is not sent anywhere to be read.
            </p>
            {to && <SavedTo folder={to.folder} outcome={outcome} />}
            <button type="button" className="pill big" onClick={() => onClose()}>
              Skip, just save the file
            </button>
          </>
        )}

        {phase === "review" && result && (
          <>
            <h2 className="ss-h">Check what we found</h2>
            {to && <SavedTo folder={to.folder} outcome={outcome} />}
            {result.findings.map((f, fi) => (
              <section key={fi} className="ss-find" aria-label={f.title}>
                <header>
                  <span className="mono">{f.kicker}</span>
                  <b>{f.title}</b>
                  {f.checked && (
                    <small className="ok">
                      <CheckIcon /> Check digits match
                    </small>
                  )}
                </header>
                <ul className="ss-rows glass">
                  {rows(f).map((d) => {
                    const c = get(fi, d);
                    const k = fieldKey(fi, d.key);
                    const needsPick = !!d.choices && !c.value;
                    const empty = !c.value;
                    return (
                      <li key={d.key} className={`${c.on && !empty ? "" : "off"}${d.unsure || needsPick ? " unsure" : ""}`}>
                        <label className="ss-tick">
                          <input type="checkbox" checked={c.on && !empty} disabled={empty} onChange={(e) => set(fi, d, { on: e.target.checked })} />
                          <i aria-hidden>
                            <CheckIcon />
                          </i>
                          <span>
                            <small>{d.label}</small>
                            {editing === k || (empty && !d.choices) ? (
                              <input
                                className={d.mono ? "mono" : ""}
                                aria-label={d.label}
                                value={c.value}
                                autoFocus={editing === k}
                                placeholder={d.key === "bank" ? "Name of the bank" : ""}
                                type={d.key === "expires" ? "date" : "text"}
                                onChange={(e) => set(fi, d, { value: e.target.value, on: true })}
                                onBlur={() => setEditing(null)}
                              />
                            ) : (
                              <b className={d.mono ? "mono" : ""}>{c.value ? shown(d, c.value) : "Pick one below"}</b>
                            )}
                          </span>
                        </label>
                        {!d.choices && !empty && editing !== k && (
                          <button type="button" className="ss-edit" onClick={() => setEditing(k)} aria-label={`Edit ${d.label}`}>
                            Edit
                          </button>
                        )}
                        {(d.unsure || d.choices) && (
                          <div className="ss-unsure">
                            <WarnIcon />
                            <span>{d.choices ? "Some characters could be read two ways. Which is on your document?" : "Could not confirm this. Please check it."}</span>
                          </div>
                        )}
                        {d.choices && (
                          <div className="ss-picks" role="radiogroup" aria-label={`Which ${d.label}?`}>
                            {d.choices.map((v) => (
                              <button key={v} type="button" role="radio" aria-checked={c.value === v} className="mono" onClick={() => set(fi, d, { value: v, on: true })}>
                                {[...v].map((ch, i) => (
                                  <span key={i} className={d.choices!.some((o) => o[i] !== ch) ? "diff" : undefined}>
                                    {ch}
                                  </span>
                                ))}
                              </button>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {result.rest.length > 0 && (
              <p className="ss-note">
                {result.rest.length === 1 ? "1 more detail" : `${result.rest.length} more details`} ({result.rest.map((r) => r.label.toLowerCase()).slice(0, 3).join(", ")}) are kept with the file. Find them under Details.
              </p>
            )}
            {hasExpiry && (
              <label className="switch ss-remind">
                <span>
                  <b>Remind me before it expires</b>
                  <small>Shows on Home from {REMIND_DAYS} days before</small>
                </span>
                <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} />
                <i />
              </label>
            )}
            <button type="button" className="pill dark big" disabled={busy || !count || waiting.length > 0 || missingMain} onClick={() => void add()}>
              {busy ? "Adding…" : waiting.length ? "Pick the right reading first" : missingMain ? "Type the name of the bank" : count ? `Add ${count} ${count === 1 ? "detail" : "details"} to Profile` : "Nothing ticked"}
            </button>
            <button type="button" className="ss-link" onClick={() => onClose()}>
              Only save the file
            </button>
            <p className="ss-fine">Nothing goes into your Profile until you tap Add. The scan is attached to the new card.</p>
          </>
        )}

        {(phase === "nothing" || phase === "error") && (
          <div className="ss-done">
            <b>{failed ? "The file was not saved" : phase === "nothing" ? "File saved" : "File saved, but it could not be read"}</b>
            {to && <SavedTo folder={to.folder} outcome={outcome} />}
            <span>
              {failed
                ? "The upload did not finish. Please add it again. Files can be up to 1 GB."
                : phase === "nothing"
                ? "Nothing to add to your Profile. Any text in it is kept with the file, so search can find it."
                : "This browser could not run the reader. Your file is saved as usual."}
            </span>
            <div className="ss-done-row">
              {onShow && !failed && (
                <button type="button" className="pill dark big" onClick={onShow}>
                  Open {to?.folder.name ?? "folder"}
                </button>
              )}
              <button type="button" className={`pill big${onShow && !failed ? "" : " dark"}`} onClick={() => onClose(true)}>
                Done
              </button>
              <button type="button" className="ss-link" onClick={() => (onTurnOff(), onClose(true))}>
                Turn off Smart scan
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** A value as people read it: dates as "3 Mar 2031", IBANs in groups of four. */
function shown(d: Draft, v: string) {
  if (v === d.value) return d.shown;
  if (d.key === "expires" || d.key === "issued") {
    const [y, m, day] = v.split("-").map(Number);
    if (y && m && day) return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  return v;
}
