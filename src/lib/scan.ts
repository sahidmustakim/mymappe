/*
 * Turns a phone photo of a page into a compact one-page PDF, entirely in the browser.
 * The page is scaled to print quality (300 DPI on A4, 3508 px on the long side) and stored as a
 * high-quality JPEG inside the PDF. Text and stamps stay sharp; a 4 MB photo becomes about 0.3 to 0.6 MB.
 * If the result is not smaller than the original, the original is kept.
 */

const LONG_SIDE = 3508; // A4 at 300 DPI
const QUALITY = 0.85;
const DPI = 300;

export type ScanResult = { file: File; before: number; after: number; converted: boolean };

export async function scanToPdf(photo: File): Promise<ScanResult> {
  const keep = { file: photo, before: photo.size, after: photo.size, converted: false };
  if (!photo.type.startsWith("image/") || typeof createImageBitmap !== "function") return keep;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(photo, { imageOrientation: "from-image" });
  } catch {
    return keep; // a format this browser cannot decode (for example HEIC on some systems)
  }
  const scale = Math.min(1, LONG_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return keep;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const jpeg = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", QUALITY));
  if (!jpeg) return keep;
  const pdf = buildPdf(new Uint8Array(await jpeg.arrayBuffer()), w, h);
  if (pdf.size >= photo.size) return keep;

  return { file: new File([pdf], scanName(photo), { type: "application/pdf" }), before: photo.size, after: pdf.size, converted: true };
}

function scanName(photo: File) {
  const base = photo.name.replace(/\.[^.]+$/, "");
  // Phones name camera shots "image" or "IMG_1234"; give those a readable dated name instead.
  if (!base || /^(image|img[_-]?\d*|photo|dsc\w*|pxl_\w+)$/i.test(base)) {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `Scan ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.pdf`;
  }
  return `${base}.pdf`;
}

/** A minimal, valid PDF with one page showing one JPEG image (DCTDecode, so no re-encoding). */
export function buildPdf(jpeg: Uint8Array, w: number, h: number): Blob {
  const pw = +((w * 72) / DPI).toFixed(2);
  const ph = +((h * 72) / DPI).toFixed(2);
  const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  const te = new TextEncoder();

  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === "string" ? te.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const obj = (n: number, body: string) => {
    offsets[n] = length;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = length;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  push(jpeg);
  push("\nendstream\nendobj\n");
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

  const xref = length;
  let table = "xref\n0 6\n0000000000 65535 f \n";
  for (let i = 1; i <= 5; i++) table += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  push(`${table}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
