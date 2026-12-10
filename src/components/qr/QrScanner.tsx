"use client";

import { isPdfFile, readPdf } from "@/lib/pdf";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ShareCheck } from "@/lib/shares";
import { expiryLabel } from "@/lib/shares";
import type { FolderStore } from "@/lib/storage/types";
import { parseQr, type QrResult } from "@/lib/qr/parse";
import { readCode } from "@/lib/qr/read";
import { groupIban } from "@/lib/smart/extract";
import { BankIcon, CloseIcon, GlobeIcon, LockIcon, PhotoIcon, ShieldIcon, TextIcon, TorchIcon, UploadIcon, WifiIcon } from "@/components/icons";

type Props = {
  store: FolderStore;
  onClose: () => void;
  /** Opens Shares, for a link of your own. */
  onShares: () => void;
  say: (msg: string) => void;
  /** A code already found elsewhere (a PDF page): shown at once, on its picture. */
  start?: { text: string; image: Blob; source: string };
};

type Found = { result: QrResult; check?: ShareCheck | "error" };
type Tone = "look" | "go" | "stop" | "plain";

const KIND: Record<string, string> = { file: "File", folder: "Folder", profile: "Profile card" };
const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Green only for a live link of this Mappe; red for one that will not open or only looks like it. */
function toneOf(f: Found | null): Tone {
  if (!f) return "look";
  if (f.result.kind === "fake") return "stop";
  if (f.result.kind === "mappe") {
    if (!f.check) return "look";
    if (f.check === "error") return "plain";
    return f.check.state === "active" ? "go" : "stop";
  }
  return "plain";
}

/** The QR scanner: reads on the device, then says what the code is before anything is opened. */
/** A picture file as a bitmap; SVG pictures go through an image element first. */
async function bitmapOf(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return await createImageBitmap(img, { resizeWidth: Math.max(600, img.naturalWidth || 600), resizeQuality: "high" });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export default function QrScanner({ store, onClose, onShares, say, start }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const photo = useRef<HTMLInputElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [camera, setCamera] = useState<"starting" | "on" | "none">("starting");
  const [torch, setTorch] = useState<boolean | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [reveal, setReveal] = useState(false);
  /** A picked photo, drawn inside the corners while its result is up. */
  const [still, setStill] = useState<ImageBitmap | null>(null);
  const stillCanvas = useRef<HTMLCanvasElement>(null);
  const foundRef = useRef<Found | null>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  /** On a computer the scanner starts with pictures and PDFs; the webcam only runs when chosen. */
  const [mode, setMode] = useState<"camera" | "file">(() => (start || window.matchMedia("(min-width: 900px) and (pointer: fine)").matches ? "file" : "camera"));
  /** Where the code came from: a file name and, for a PDF, the page. */
  const [source, setSource] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const show = useCallback(
    (text: string) => {
      const result = parseQr(text, location.origin);
      const f: Found = { result };
      foundRef.current = f;
      setFound(f);
      setReveal(false);
      if ((navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) navigator.vibrate?.(25);
      if (result.kind === "mappe")
        store.checkShare(result.slug).then(
          (check) => foundRef.current === f && setFound({ result, check }),
          () => foundRef.current === f && setFound({ result, check: "error" }),
        );
    },
    [store],
  );

  // The camera: the back one on phones. Frames are read a few times a second until a code is found.
  useEffect(() => {
    if (mode !== "camera") return;
    let live = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    const tick = async () => {
      const v = video.current;
      if (!live) return;
      if (v && !foundRef.current && v.readyState >= 2) {
        const text = await readCode(v).catch(() => null);
        if (text && live && !foundRef.current) show(text);
      }
      timer = window.setTimeout(tick, 160);
    };
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
        if (!live) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play().catch(() => {});
        track.current = stream.getVideoTracks()[0] ?? null;
        const caps = (track.current?.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorch(caps.torch ? false : null);
        setCamera("on");
        tick();
      } catch {
        if (live) setCamera("none");
      }
    })();
    return () => {
      live = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      track.current = null;
      setTorch(null);
      setCamera("starting");
    };
  }, [show, mode]);

  const again = useCallback(() => {
    foundRef.current = null;
    setFound(null);
    setStill(null);
    setSource(null);
  }, []);

  // Drawn as pixels, so nothing from the picked file becomes an address in the page.
  useEffect(() => {
    const c = stillCanvas.current;
    if (!still || !c) return;
    c.width = still.width;
    c.height = still.height;
    c.getContext("2d")?.drawImage(still, 0, 0);
  }, [still]);

  useEffect(() => {
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (foundRef.current) again();
      else onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, again]);

  /** A picture, or each page of a PDF until a code turns up. */
  const fromPhoto = async (file: File | undefined) => {
    if (!file || busy) return;
    if (isPdfFile(file)) {
      setBusy("Reading the PDF…");
      try {
        const r = await readPdf(file, { onPage: (n, total) => total > 1 && setBusy(`Looking at page ${n} of ${total}…`) });
        for (const p of r.read) {
          const bmp = await createImageBitmap(p.image);
          const text = await readCode(bmp, true);
          if (text) {
            setStill(bmp);
            setSource(r.pages > 1 ? `${file.name} · page ${p.n}` : file.name);
            show(text);
            return;
          }
          bmp.close();
        }
        say(r.pages > r.read.length ? `No QR code in the first ${r.read.length} pages` : "No QR code found in that PDF");
      } catch {
        say("Could not open that PDF");
      } finally {
        setBusy(null);
      }
      return;
    }
    try {
      const bmp = await bitmapOf(file);
      const text = await readCode(bmp, true);
      if (text) {
        setStill(bmp);
        setSource(file.name && file.name !== "image.png" ? file.name : null);
        show(text);
      } else {
        bmp.close();
        say("No QR code found in that picture");
      }
    } catch {
      say("Could not open that picture");
    }
  };
  // A code found on a PDF page: show it straight away.
  const started = useRef(false);
  useEffect(() => {
    if (!start || started.current) return;
    started.current = true;
    createImageBitmap(start.image).then(
      (bmp) => {
        setStill(bmp);
        setSource(start.source);
        show(start.text);
      },
      () => show(start.text),
    );
  }, [start, show]);

  const fromPhotoRef = useRef(fromPhoto);
  useLayoutEffect(() => {
    fromPhotoRef.current = fromPhoto;
  });

  // Paste a screenshot or a copied file. Captured here so it never lands in a folder behind the scanner.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/") || isPdfFile(f));
      if (!file) return;
      e.preventDefault();
      e.stopPropagation();
      if (!foundRef.current) void fromPhotoRef.current(file);
    };
    window.addEventListener("paste", onPaste, true);
    return () => window.removeEventListener("paste", onPaste, true);
  }, []);

  const flip = async () => {
    if (torch === null || !track.current) return;
    try {
      await track.current.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  };

  const copy = (label: string, value: string) =>
    navigator.clipboard.writeText(value).then(
      () => say(`${label} copied`),
      () => say("Could not copy"),
    );
  const open = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

  const tone = toneOf(found);

  return (
    <div
      className={`qs ${tone}${found ? " locked" : ""}${still || mode === "file" ? " photo" : ""}${mode === "file" ? " filemode" : ""}${over ? " over" : ""}${reducedMotion() ? " still" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Scan a QR code"
      onDragOver={(e) => {
        if (!Array.from(e.dataTransfer.types).includes("Files")) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        if (!Array.from(e.dataTransfer.types).includes("Files")) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/") || isPdfFile(f));
        if (!file) return say("Drop a picture or a PDF");
        if (foundRef.current) again();
        void fromPhoto(file);
      }}
    >
      <video ref={video} className="qs-video" playsInline muted aria-hidden />
      <div className="qs-shade" aria-hidden />

      <div className="qs-top">
        <button ref={closeBtn} type="button" className="qs-btn" aria-label="Close scanner" onClick={onClose}>
          <CloseIcon />
        </button>
        <b>Scan a QR code</b>
        <div className="qs-tabs" role="tablist" aria-label="Read from">
          <button type="button" role="tab" aria-selected={mode === "camera"} onClick={() => { again(); setMode("camera"); }}>
            Camera
          </button>
          <button type="button" role="tab" aria-selected={mode === "file"} onClick={() => { again(); setMode("file"); }}>
            Picture or PDF
          </button>
        </div>
        {torch !== null ? (
          <button type="button" className="qs-btn" aria-label="Torch" aria-pressed={torch} onClick={() => void flip()}>
            <TorchIcon />
          </button>
        ) : (
          <span className="qs-gap" />
        )}
      </div>

      {(mode === "camera" ? camera !== "none" || still : still) && (
        <div className="qs-frame" aria-hidden>
          {still && <canvas ref={stillCanvas} />}
          <i />
          <i />
          <i />
          <i />
        </div>
      )}

      {found && source && <p className="qs-src mono">{source}</p>}

      {!found && mode === "file" && (
        <div className="qs-drop">
          <span className="qs-dropic" aria-hidden>
            <UploadIcon />
          </span>
          <b>{busy ?? (over ? "Drop it here" : "Drop a picture or PDF")}</b>
          <span>Or paste a screenshot with {typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ V" : "Ctrl V"}.</span>
          <button type="button" className="pill dark big" disabled={!!busy} onClick={() => photo.current?.click()}>
            Choose a file
          </button>
          <p className="qs-safe">
            <LockIcon />
            Read on this device. Nothing is uploaded.
          </p>
        </div>
      )}

      {!found && mode === "camera" && (
        <div className="qs-bottom">
          {busy ? (
            <p className="qs-chip" aria-live="polite">
              {busy}
            </p>
          ) : camera === "none" ? (
            <p className="qs-chip wide">No camera here, or it is blocked. Pick a photo or screenshot of the code instead.</p>
          ) : (
            <p className="qs-chip" aria-live="polite">
              {camera === "starting" ? "Starting the camera…" : "Point at a QR code"}
            </p>
          )}
          <div className="qs-row">
            <button type="button" className="qs-wide" onClick={() => photo.current?.click()}>
              <PhotoIcon />
              From a photo or PDF
            </button>
          </div>
          <p className="qs-safe">
            <LockIcon />
            Read on this device. The camera picture never leaves it.
          </p>
        </div>
      )}

      <input
        ref={photo}
        type="file"
        accept="image/*,application/pdf"
        hidden
        onChange={(e) => {
          void fromPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {found && (
        <section className="qs-sheet" aria-live="polite" aria-label="What the code holds">
          <span className="qs-grab" aria-hidden />
          <Result found={found} reveal={reveal} onReveal={() => setReveal((r) => !r)} copy={copy} open={open} onShares={onShares} />
          <button type="button" className="qs-again" onClick={again}>
            Scan another
          </button>
        </section>
      )}
    </div>
  );
}

function Head({ tone, icon, title, kicker }: { tone: Tone; icon: React.ReactNode; title: string; kicker: string }) {
  return (
    <div className={`qs-head ${tone}`}>
      <span className="qs-ic">{icon}</span>
      <span>
        <b>{title}</b>
        <small className="mono">{kicker}</small>
      </span>
    </div>
  );
}

function Rows({ rows }: { rows: [string, React.ReactNode, boolean?][] }) {
  return (
    <dl className="qs-rows">
      {rows.map(([k, v, mono]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={mono ? "code" : undefined}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

type ResultProps = {
  found: Found;
  reveal: boolean;
  onReveal: () => void;
  copy: (label: string, value: string) => void;
  open: (url: string) => void;
  onShares: () => void;
};

function Result({ found, reveal, onReveal, copy, open, onShares }: ResultProps) {
  const r = found.result;
  const shield = <ShieldIcon />;

  if (r.kind === "fake")
    return (
      <>
        <Head tone="stop" icon={shield} title="Not your Mappe" kicker="LOOKS LIKE MAPPE · IS NOT" />
        <p className="qs-p">This address is made to look like your Mappe, but it is a different site.</p>
        <dl className="qs-rows">
          <div className="col">
            <dt>This code opens</dt>
            <dd className="code">
              {r.host.slice(0, r.mark[0])}
              <mark>{r.host.slice(r.mark[0], r.mark[1])}</mark>
              {r.host.slice(r.mark[1])}
            </dd>
          </div>
          <div className="col">
            <dt>Your Mappe is</dt>
            <dd className="code ok">{r.own}</dd>
          </div>
        </dl>
        <p className="qs-warn">
          <LockIcon />
          Do not sign in with Google or type a PIN there. Mappe never asks for your password through a QR code.
        </p>
        <div className="qs-acts">
          <button type="button" className="pill big" onClick={() => copy("Address", r.url)}>
            Copy address
          </button>
        </div>
      </>
    );

  if (r.kind === "mappe") {
    const c = found.check;
    if (!c) return <Head tone="look" icon={shield} title="Checking the link…" kicker="ASKING YOUR MAPPE" />;
    if (c === "error")
      return (
        <>
          <Head tone="plain" icon={shield} title="Could not check this link" kicker="MAPPE LINK · OFFLINE?" />
          <p className="qs-p">Mappe could not reach the server to check it. You can still copy it and try later.</p>
          <div className="qs-acts">
            <button type="button" className="pill big" onClick={() => copy("Link", r.url)}>
              Copy link
            </button>
          </div>
        </>
      );
    if (c.state !== "active") {
      const t =
        c.state === "off"
          ? ["This link was turned off", "MAPPE LINK · OFF", "The person who shared it turned it off, or what it shared is gone. Nothing behind it can be opened."]
          : c.state === "expired"
            ? ["This link has expired", "MAPPE LINK · EXPIRED", `It ran out of time. Ask ${c.ownerName || "the person who shared it"} for a new one.`]
            : ["This link is paused", "MAPPE LINK · FROZEN", c.freezeMessage ?? ""];
      return (
        <>
          <Head tone="stop" icon={shield} title={t[0]} kicker={t[1]} />
          <p className="qs-p">{t[2]}</p>
          {c.state !== "off" && (
            <div className="qs-known">
              <span style={{ background: c.color }} aria-hidden />
              <span>
                <b>{c.title}</b>
                <small>{c.ownerName ? `Shared by ${c.ownerName}` : KIND[c.kind]}</small>
              </span>
            </div>
          )}
          {c.state !== "off" && c.own && (
            <p className="qs-own">
              This is your own link.{" "}
              <button type="button" onClick={onShares}>
                Manage in Shares
              </button>
            </p>
          )}
        </>
      );
    }
    return (
      <>
        <Head tone="go" icon={shield} title="Mappe link, checked" kicker="LIVE · NOT FROZEN · NOT EXPIRED" />
        <div className="qs-card" style={{ "--c": c.color } as React.CSSProperties}>
          <div>
            <span className="chip" aria-hidden />
            <span>
              <b>{c.title}</b>
              <small>{KIND[c.kind]}</small>
            </span>
            <span className="mono brand">MAPPE</span>
          </div>
          <div className="mono">
            <span>{c.ownerName ? `SHARED BY ${c.ownerName.toUpperCase()}` : "SHARED WITH YOU"}</span>
            {c.hasPin && <span>PIN</span>}
          </div>
        </div>
        <Rows
          rows={[
            ["Expires", c.expiresAt === null ? "Never" : expiryLabel(c.expiresAt).replace(/^Expires /, "")],
            ["Needs", c.hasPin ? "A 6 digit PIN" : "Nothing, it opens directly"],
            ...(c.allowDownload === null ? [] : ([["Downloads", c.allowDownload ? "On" : "Off"]] as [string, string][])),
          ]}
        />
        {c.own && (
          <p className="qs-own">
            This is your own link.{" "}
            <button type="button" onClick={onShares}>
              Manage in Shares
            </button>
          </p>
        )}
        <div className="qs-acts">
          <button type="button" className="pill big" onClick={() => copy("Link", r.url)}>
            Copy link
          </button>
          <button type="button" className="pill dark big" onClick={() => open(r.url)}>
            Open
          </button>
        </div>
      </>
    );
  }

  if (r.kind === "web")
    return (
      <>
        <Head tone="plain" icon={<GlobeIcon />} title="Web link" kicker={r.secure ? "NOT A MAPPE LINK · HTTPS" : "NOT A MAPPE LINK · NOT SECURE"} />
        <div className="qs-url">
          <b>{r.host}</b>
          <span className="code">{r.url}</span>
        </div>
        <p className={r.secure ? "qs-note" : "qs-warn"}>
          <LockIcon />
          {r.secure
            ? "A secure address. Check that the name in big letters is the one you expect before you open it."
            : "Not a secure address (http). Do not type passwords or personal details there."}
        </p>
        <div className="qs-acts">
          <button type="button" className="pill big" onClick={() => copy("Link", r.url)}>
            Copy
          </button>
          <button type="button" className="pill dark big" onClick={() => open(r.url)}>
            Open
          </button>
        </div>
      </>
    );

  if (r.kind === "bank") {
    const all = [r.name, groupIban(r.iban), r.bic, r.amount, r.reference].filter(Boolean).join("\n");
    return (
      <>
        <Head tone="plain" icon={<BankIcon />} title="Bank transfer code" kicker={r.ibanOk ? "GIROCODE · CHECKED" : "GIROCODE · IBAN DOES NOT CHECK OUT"} />
        <Rows
          rows={[
            ["To", r.name || "Not given"],
            ["IBAN", groupIban(r.iban), true],
            ...(r.amount ? ([["Amount", r.amount]] as [string, string][]) : []),
            ...(r.reference ? ([["Reference", r.reference]] as [string, string][]) : []),
          ]}
        />
        <p className={r.ibanOk ? "qs-note ok" : "qs-warn"}>
          <LockIcon />
          {r.ibanOk ? "IBAN check digits match. Mappe never pays: use your bank app." : "The IBAN check digits do not match. Do not pay to this code."}
        </p>
        <div className="qs-acts">
          <button type="button" className="pill big" onClick={() => copy("Details", all)}>
            Copy all
          </button>
          <button type="button" className="pill dark big" onClick={() => copy("IBAN", r.iban)}>
            Copy IBAN
          </button>
        </div>
      </>
    );
  }

  if (r.kind === "wifi")
    return (
      <>
        <Head tone="plain" icon={<WifiIcon />} title="Wi-Fi network" kicker={r.hidden ? "WI-FI CODE · HIDDEN NETWORK" : "WI-FI CODE"} />
        <Rows
          rows={[
            ["Network", r.ssid],
            ...(r.password ? ([["Password", reveal ? r.password : "•".repeat(Math.min(12, r.password.length)), true]] as [string, string, boolean][]) : []),
            ["Security", r.security],
          ]}
        />
        {r.password && (
          <div className="qs-acts">
            <button type="button" className="pill big" onClick={onReveal}>
              {reveal ? "Hide password" : "Show password"}
            </button>
            <button type="button" className="pill dark big" onClick={() => copy("Password", r.password)}>
              Copy password
            </button>
          </div>
        )}
      </>
    );

  return (
    <>
      <Head tone="plain" icon={<TextIcon />} title="Text" kicker={`${r.text.length} CHARACTERS`} />
      <p className="qs-text">{r.text}</p>
      <div className="qs-acts">
        <button type="button" className="pill dark big" onClick={() => copy("Text", r.text)}>
          Copy text
        </button>
      </div>
    </>
  );
}
