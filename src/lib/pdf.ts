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

/** x, y, width, height in the page picture's pixels. */
export type Box = [number, number, number, number];
export type PdfLine = { text: string; box: Box };
export type PdfPage = { n: number; image: Blob; text: string; width: number; height: number; lines: PdfLine[] };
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
  const m = await pdfjs();
  const task = await open(blob);
  try {
    const doc = await task.promise;
    const total = Math.min(doc.numPages, opts.max ?? PDF_MAX_PAGES);
    const read: PdfPage[] = [];
    for (let n = 1; n <= total; n++) {
      opts.onPage?.(n, total);
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const base = page.getViewport({ scale: 1 });
      // Big pages are drawn smaller, so a phone never makes a huge canvas.
      const scale = Math.min(opts.scale ?? 2, 2400 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      // The text, and each line with where it sits on the page picture.
      let text = "";
      const lines: PdfLine[] = [];
      let cur = null as PdfLine | null;
      for (const it of content.items) {
        if (!("str" in it)) continue;
        text += it.str + (it.hasEOL ? "\n" : " ");
        if (it.str.trim()) {
          const t = m.Util.transform(viewport.transform, it.transform);
          const h = Math.hypot(t[2], t[3]);
          const box: Box = [t[4], t[5] - h, it.width * scale, h];
          // A new line when the text moves down, even without an end-of-line mark.
          if (cur && Math.abs(box[1] + box[3] - (cur.box[1] + cur.box[3])) > box[3] * 0.6) {
            lines.push({ text: cur.text.replace(/\s+/g, " ").trim(), box: cur.box });
            cur = null;
          }
          if (!cur) cur = { text: it.str, box };
          else {
            const [x, y, w, bh]: Box = cur.box;
            const nx = Math.min(x, box[0]);
            const ny = Math.min(y, box[1]);
            cur = { text: `${cur.text} ${it.str}`, box: [nx, ny, Math.max(x + w, box[0] + box[2]) - nx, Math.max(y + bh, box[1] + box[3]) - ny] };
          }
        }
        if (it.hasEOL && cur) {
          lines.push({ text: cur.text.replace(/\s+/g, " ").trim(), box: cur.box });
          cur = null;
        }
      }
      if (cur) lines.push({ text: cur.text.replace(/\s+/g, " ").trim(), box: cur.box });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      const width = canvas.width;
      const height = canvas.height;
      const image = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("page"))), "image/png"));
      canvas.width = canvas.height = 0;
      page.cleanup();
      read.push({ n, image, text: text.replace(/[ \t]+\n/g, "\n").trim(), width, height, lines });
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
