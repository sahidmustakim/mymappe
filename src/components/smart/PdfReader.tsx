"use client";

/**
 * Reading a PDF on the device: page thumbnails, the page with what was found outlined
 * (ID lines in blue, QR codes in green), and "Found in this PDF" beside it.
 */
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { FileItem } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import { parseQr, type QrResult } from "@/lib/qr/parse";
import { groupIban, type Line } from "@/lib/smart/extract";
import { scanPdf, type PdfMark, type PdfScan, type ScanPage } from "@/lib/smart/pdfscan";
import { useOutcome, type Destination } from "@/components/files/SavedTo";
import { BankIcon, CheckCircleIcon, CloseIcon, CopyIcon, GlobeIcon, LockIcon, QrIcon, SearchIcon, ShieldIcon, TextIcon, WifiIcon } from "@/components/icons";

type Props = {
  store: FolderStore;
  pdf: File;
  /** The saved file the text belongs to. Null if the upload failed. */
  saved: Promise<FileItem | null>;
  /** The folder the file goes to. Missing when a file that is already saved is read again. */
  to?: Destination;
  onClose: () => void;
  /** Opens Smart scan's review with the lines read here. */
  onReview: (lines: Line[], preview: Blob) => void;
  /** Opens the QR scanner's result for a code found on a page. */
  onQr: (start: { text: string; image: Blob; source: string }) => void;
  say: (msg: string) => void;
};

const qrInfo = (r: QrResult): { title: string; sub: string; icon: React.ReactNode; warn?: boolean } => {
  switch (r.kind) {
    case "mappe":
      return { title: "Mappe link", sub: "Checked when you open it", icon: <ShieldIcon /> };
    case "fake":
      return { title: "Not your Mappe", sub: r.host, icon: <ShieldIcon />, warn: true };
    case "web":
      return { title: "Web link", sub: r.host, icon: <GlobeIcon />, warn: !r.secure };
    case "bank":
      return { title: "Bank transfer", sub: `${r.name} · ${groupIban(r.iban)}`, icon: <BankIcon />, warn: !r.ibanOk };
    case "wifi":
      return { title: "Wi-Fi", sub: r.ssid, icon: <WifiIcon /> };
    default:
      return { title: "Text", sub: r.text.length > 60 ? `${r.text.slice(0, 60)}…` : r.text, icon: <TextIcon /> };
  }
};

/** Shows `text` with every match of `q` marked. */
function Marked({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"));
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

export default function PdfReader({ store, pdf, saved, to, onClose, onReview, onQr, say }: Props) {
  const outcome = useOutcome(to);
  const [pages, setPages] = useState<ScanPage[] | null>(null);
  const [total, setTotal] = useState(0);
  const [step, setStep] = useState("Opening the PDF");
  const [scan, setScan] = useState<PdfScan | null>(null);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState(0);
  const [q, setQ] = useState("");
  const closeBtn = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  const urls = useMemo(() => (pages ?? []).map((p) => URL.createObjectURL(p.image)), [pages]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await scanPdf(pdf, {
          step: (s) => live && setStep(s),
          pages: (p, t) => {
            if (!live) return;
            setPages([...p]);
            setTotal(t);
          },
        });
        if (!live) return;
        setPages([...r.read]);
        setScan(r);
        // The text is kept with the file (sealed on the server) so search and Details can use it.
        const file = await saved;
        if (file && (r.result.text || r.result.rest.length)) {
          await store.saveFileNote(file.id, { title: r.result.findings[0]?.title ?? null, text: r.result.text, rest: r.result.rest }).catch(() => {});
        }
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [pdf, saved, store]);

  useEffect(() => {
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".ss-scrim, .qs")) return;
      e.stopPropagation();
      closeRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const page = pages?.[at];
  const marks = scan?.marks ?? [];
  const pageMarks = marks.filter((m) => m.page === page?.n);
  const checked = scan?.result.findings.some((f) => f.checked) ?? false;
  const codes = marks.filter((m): m is PdfMark & { text: string } => m.kind === "qr" && !!m.text);
  const findings = scan?.result.findings ?? [];
  const words = useMemo(() => (pages ?? []).reduce((n, p) => n + (p.text.match(/\S+/g)?.length ?? 0), 0), [pages]);
  const needle = q.trim().toLowerCase();
  const hits = useMemo(() => {
    if (!needle || !pages) return [];
    return pages.flatMap((p, i) => p.lines.filter((l) => l.text.toLowerCase().includes(needle)).map((l) => ({ i, n: p.n, text: l.text })));
  }, [needle, pages]);
  const goPage = (n: number) => {
    const i = pages?.findIndex((p) => p.n === n) ?? -1;
    if (i >= 0) setAt(i);
  };

  const pct = (m: PdfMark, p: ScanPage): CSSProperties => ({
    left: `${(m.box[0] / p.width) * 100}%`,
    top: `${(m.box[1] / p.height) * 100}%`,
    width: `${(m.box[2] / p.width) * 100}%`,
    height: `${(m.box[3] / p.height) * 100}%`,
  });

  return (
    <div className="pr" role="dialog" aria-modal="true" aria-label={`Reading ${pdf.name}`}>
      <header className="pr-top">
        <button ref={closeBtn} type="button" className="ib" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
        <div className="pr-title">
          <b title={pdf.name}>{pdf.name}</b>
          <span className="mono">
            {total ? `${total} ${total === 1 ? "page" : "pages"}` : "PDF"}
            {total > (pages?.length ?? 0) && pages ? ` · first ${pages.length} read` : ""}
          </span>
          {to && (
            <span className={`pr-where${outcome?.state === "failed" ? " bad" : ""}`} role="status">
              {outcome ? { saved: "Saved in", there: "Already in", failed: "Not saved in" }[outcome.state] : "Saving to"} <b>{to.folder.name}</b>
            </span>
          )}
        </div>
        <p className="pr-safe">
          <LockIcon />
          Read on this device
        </p>
      </header>

      <nav className="pr-thumbs" aria-label="Pages">
        {(pages ?? []).map((p, i) => (
          <button key={p.n} type="button" aria-label={`Page ${p.n}`} aria-current={i === at ? "page" : undefined} onClick={() => setAt(i)}>
            {/* A page drawn on this device. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls[i]} alt="" />
            <span className="mono">{p.n}</span>
            {marks.some((m) => m.page === p.n) && (
              <i className="pr-dots" aria-hidden>
                {marks.some((m) => m.page === p.n && m.kind === "mrz") && <i className="mrz" />}
                {marks.some((m) => m.page === p.n && m.kind === "qr") && <i className="qr" />}
              </i>
            )}
          </button>
        ))}
        {!pages && !failed && <span className="pr-thumb-wait" aria-hidden />}
      </nav>

      <main className="pr-stage">
        {page ? (
          <div className="pr-page" style={{ aspectRatio: `${page.width} / ${page.height}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls[at]} alt={`Page ${page.n}`} />
            {pageMarks.map((m, i) => (
              <span key={i} className={`pr-mark ${m.kind}`} style={pct(m, page)}>
                <i>{m.kind === "qr" ? "QR code" : checked ? "ID lines · check digits match" : "ID lines"}</i>
              </span>
            ))}
          </div>
        ) : (
          <div className="pr-page wait" aria-hidden />
        )}
      </main>

      <aside className="pr-side" aria-label="Found in this PDF" aria-busy={!scan && !failed}>
        <h2>Found in this PDF</h2>
        {failed ? (
          <p className="pr-note warn">This PDF could not be opened. It may be damaged or locked with a password.</p>
        ) : !scan ? (
          <div className="pr-reading" aria-live="polite">
            <b>{step}</b>
            <span className="pr-bar" aria-hidden>
              <i />
            </span>
            <p>Text pages are read directly. Scanned pages are read like photos, which takes a little longer.</p>
          </div>
        ) : (
          <>
            {findings.map((f, fi) => {
              const rows = f.fields.filter((d) => d.key !== "type" && d.value).slice(0, 3);
              const mrz = marks.find((m) => m.kind === "mrz");
              return (
                <section key={fi} className="pr-card" aria-label={f.title}>
                  <button type="button" className="pr-cardhead" onClick={() => mrz && goPage(mrz.page)} disabled={!mrz}>
                    <span className="mono">{f.kicker}</span>
                    <b>{f.title}</b>
                    {f.checked && (
                      <em className="pr-ok">
                        <CheckCircleIcon />
                        Check digits match
                      </em>
                    )}
                  </button>
                  {rows.length > 0 && (
                    <dl>
                      {rows.map((d) => (
                        <div key={d.key}>
                          <dt>{d.label}</dt>
                          <dd className={d.mono ? "mono" : undefined}>{d.shown || d.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </section>
              );
            })}
            {findings.length > 0 && (
              <button type="button" className="pill dark big pr-go" onClick={() => pages?.[0] && onReview(scan.lines, pages[0].image)}>
                Review and add to Profile
              </button>
            )}

            {codes.map((m, i) => {
              const info = qrInfo(parseQr(m.text, location.origin));
              return (
                <section key={i} className={`pr-card qr${info.warn ? " warn" : ""}`} aria-label="QR code">
                  <button type="button" className="pr-cardhead" onClick={() => goPage(m.page)}>
                    <span className="mono">QR CODE · PAGE {m.page}</span>
                    <b className="pr-qrt">
                      {info.icon}
                      {info.title}
                    </b>
                    <small>{info.sub}</small>
                  </button>
                  <button
                    type="button"
                    className="pill"
                    onClick={() => {
                      const p = pages?.find((x) => x.n === m.page);
                      if (p) onQr({ text: m.text, image: p.image, source: `${pdf.name} · page ${m.page}` });
                    }}
                  >
                    <QrIcon />
                    Show what it holds
                  </button>
                </section>
              );
            })}

            {!findings.length && !codes.length && (
              <p className="pr-note">No ID, bank details or QR code found. {words ? "The text is kept with the file, so search finds it." : ""}</p>
            )}

            <section className="pr-card pr-text" aria-label="Full text">
              <div className="pr-texthead">
                <b>Full text</b>
                <span className="mono">
                  {words} {words === 1 ? "word" : "words"}
                </span>
                {words > 0 && (
                  <button
                    type="button"
                    className="ib"
                    aria-label="Copy the text"
                    onClick={() =>
                      navigator.clipboard.writeText((pages ?? []).map((p) => p.text).join("\n\n")).then(
                        () => say("Text copied"),
                        () => say("Could not copy"),
                      )
                    }
                  >
                    <CopyIcon />
                  </button>
                )}
              </div>
              {words > 0 ? (
                <>
                  <label className="pr-find">
                    <SearchIcon />
                    <input type="search" placeholder="Find in this PDF" aria-label="Find in this PDF" value={q} onChange={(e) => setQ(e.target.value)} />
                  </label>
                  {needle ? (
                    <ul className="pr-hits" aria-live="polite">
                      {hits.length ? (
                        hits.slice(0, 40).map((h, i) => (
                          <li key={i}>
                            <button type="button" onClick={() => setAt(h.i)}>
                              <span className="mono">P{h.n}</span>
                              <span>
                                <Marked text={h.text} q={q.trim()} />
                              </span>
                            </button>
                          </li>
                        ))
                      ) : (
                        <li className="pr-none">Not found</li>
                      )}
                    </ul>
                  ) : (
                    <p className="pr-body">{page?.text || "This page has no text."}</p>
                  )}
                </>
              ) : (
                <p className="pr-body">No text was found in this PDF.</p>
              )}
            </section>
          </>
        )}
      </aside>
    </div>
  );
}
