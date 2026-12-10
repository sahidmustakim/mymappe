"use client";

/**
 * Reads a whole PDF on the device for the PDF reading screen: the text of text pages, scanned pages
 * read like photos, QR codes, and where the ID lines (MRZ) and codes sit on each page.
 */
import { PDF_MAX_SCANNED, readPdf, type Box, type PdfPage } from "@/lib/pdf";
import { findCode } from "@/lib/qr/read";
import { extract, type Line, type ScanResult } from "./extract";
import { readTextBoxes } from "./ocr";

export type ScanPage = PdfPage & { scanned: boolean };
export type PdfMark = { page: number; box: Box; kind: "mrz" | "qr"; text?: string };
export type PdfScan = {
  /** Pages in the file; only the first PDF_MAX_PAGES are read. */
  pages: number;
  read: ScanPage[];
  result: ScanResult;
  /** All lines in reading order, for Smart scan's review. */
  lines: Line[];
  marks: PdfMark[];
};

/** A line of an ID's machine-readable zone: capitals, digits and many "<". */
const isMrz = (t: string) => {
  const c = t.replace(/\s/g, "");
  return /^[A-Z0-9<«]{25,50}$/.test(c) && (c.match(/[<«]/g)?.length ?? 0) >= 2;
};

const union = (a: Box, b: Box): Box => {
  const x = Math.min(a[0], b[0]);
  const y = Math.min(a[1], b[1]);
  return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
};

const isScanned = (p: PdfPage) => p.text.replace(/\s/g, "").length < 20;

export async function scanPdf(
  blob: Blob,
  on: { step?: (msg: string) => void; pages?: (pages: ScanPage[], total: number) => void } = {},
): Promise<PdfScan> {
  const r = await readPdf(blob, { onPage: (n, total) => on.step?.(total > 1 ? `Opening page ${n} of ${total}` : "Opening the PDF") });
  const read: ScanPage[] = r.read.map((p) => ({ ...p, scanned: isScanned(p) }));
  on.pages?.(read, r.pages);

  const lines: Line[] = [];
  const marks: PdfMark[] = [];
  let ocrDone = 0;
  for (const p of read) {
    if (p.scanned && ocrDone < PDF_MAX_SCANNED) {
      ocrDone++;
      on.step?.(read.length > 1 ? `Reading scanned page ${p.n}` : "Reading the scanned page");
      const found = await readTextBoxes(p.image);
      p.lines = found.map(({ text, box }) => ({ text, box }));
      p.text = found.map((l) => l.text).join("\n");
      lines.push(...found.map(({ text, score }) => ({ text, score })));
    } else {
      lines.push(...p.lines.map((l) => ({ text: l.text, score: 1 })));
    }

    // The ID lines of this page, as one outline.
    let mrz: Box | null = null;
    for (const l of p.lines) if (isMrz(l.text)) mrz = mrz ? union(mrz, l.box) : l.box;
    if (mrz) {
      const pad = Math.max(6, mrz[3] * 0.12);
      marks.push({ page: p.n, kind: "mrz", box: [mrz[0] - pad, mrz[1] - pad, mrz[2] + pad * 2, mrz[3] + pad * 2] });
    }

    on.step?.(read.length > 1 ? `Looking for QR codes on page ${p.n}` : "Looking for QR codes");
    const bmp = await createImageBitmap(p.image);
    try {
      const code = await findCode(bmp);
      if (code) marks.push({ page: p.n, kind: "qr", box: code.box, text: code.text });
    } finally {
      bmp.close();
    }
  }
  return { pages: r.pages, read, result: extract(lines), lines, marks };
}
