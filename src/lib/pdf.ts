"use client";

/**
 * Reads PDFs in this browser with pdf.js. Its worker is served by Mappe itself (public/pdfjs),
 * so the PDF never leaves the device. Loaded on first use only.
 */
import type { Line } from "./smart/extract";

type PdfJs = typeof import("pdfjs-dist");
let lib: Promise<PdfJs> | null = null;

function pdfjs(): Promise<PdfJs> {
  lib ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    return m;
  });
  return lib;
}

export const isPdfFile = (f: { type?: string; name?: string }) => f.type === "application/pdf" || /\.pdf$/i.test(f.name ?? "");

/** At most this many pages are read, so long PDFs stay quick on phones. */
export const PDF_MAX_PAGES = 20;
/** Pages without text are read like photos; this many at most. */
export const PDF_MAX_SCANNED = 6;

export type PdfPage = { n: number; image: Blob; text: string };
export type PdfRead = { pages: number; read: PdfPage[] };

async function open(blob: Blob) {
  const m = await pdfjs();
  const data = new Uint8Array(await blob.arrayBuffer());
  return m.getDocument({ data, enableXfa: false, stopAtErrors: false });
}

/**
 * Each page as a picture plus the text it holds (empty for scanned pages).
 * scale 2 is sharp enough for QR codes and the lines on an ID.
 */
export async function readPdf(blob: Blob, opts: { max?: number; scale?: number; onPage?: (n: number, total: number) => void } = {}): Promise<PdfRead> {
  const task = await open(blob);
  try {
    const doc = await task.promise;
    const total = Math.min(doc.numPages, opts.max ?? PDF_MAX_PAGES);
    const read: PdfPage[] = [];
    for (let n = 1; n <= total; n++) {
      opts.onPage?.(n, total);
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let text = "";
      for (const it of content.items) if ("str" in it) text += it.str + (it.hasEOL ? "\n" : " ");
      const base = page.getViewport({ scale: 1 });
      // Big pages are drawn smaller, so a phone never makes a huge canvas.
      const scale = Math.min(opts.scale ?? 2, 2400 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      const image = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("page"))), "image/png"));
      canvas.width = canvas.height = 0;
      page.cleanup();
      read.push({ n, image, text: text.replace(/[ \t]+\n/g, "\n").trim() });
    }
    return { pages: doc.numPages, read };
  } finally {
    void task.destroy();
  }
}

/** The text of text pages as lines for Smart scan (scanned pages are read separately). */
export const pdfLines = (r: PdfRead): Line[] =>
  r.read.flatMap((p) => p.text.split("\n").map((t) => ({ text: t.trim(), score: 1 })).filter((l) => l.text));

/** Pages that are pictures only (scans), to read like photos. */
export const scannedPages = (r: PdfRead) => r.read.filter((p) => p.text.replace(/\s/g, "").length < 20).slice(0, PDF_MAX_SCANNED);
