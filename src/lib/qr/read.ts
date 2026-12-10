"use client";

/** Reads QR codes on the device: the browser's own detector where there is one, jsQR otherwise. */

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string; boundingBox?: DOMRectReadOnly }[]> };
let native: Promise<Detector | null> | null = null;

function nativeDetector(): Promise<Detector | null> {
  native ??= (async () => {
    const BD = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
    if (!BD) return null;
    try {
      return (await BD.getSupportedFormats()).includes("qr_code") ? new BD({ formats: ["qr_code"] }) : null;
    } catch {
      return null;
    }
  })();
  return native;
}

let canvas: HTMLCanvasElement | null = null;

/** Draws a frame or picture at most `max` pixels on its long side, for the fallback reader. */
function pixels(src: CanvasImageSource, w: number, h: number, max: number) {
  const k = Math.min(1, max / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * k));
  const ch = Math.max(1, Math.round(h * k));
  canvas ??= document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, cw, ch);
  return ctx.getImageData(0, 0, cw, ch);
}

/**
 * A picture laid on white with a white border: codes saved from the web often have a see-through
 * background (read as black) or no quiet zone around them, and small ones are scaled up.
 */
function onWhite(src: ImageBitmap) {
  const long = Math.max(src.width, src.height);
  const k = Math.min(1600 / long, Math.max(1, 640 / long));
  const cw = Math.round(src.width * k);
  const ch = Math.round(src.height * k);
  const pad = Math.round(Math.max(cw, ch) * 0.08);
  const c = document.createElement("canvas");
  c.width = cw + pad * 2;
  c.height = ch + pad * 2;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingEnabled = k <= 1;
  ctx.drawImage(src, pad, pad, cw, ch);
  return { c, ctx };
}

/** The text of the first QR code in a video frame or picture, or null. */
export async function readCode(src: HTMLVideoElement | ImageBitmap, thorough = false): Promise<string | null> {
  const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width;
  const h = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
  if (!w || !h) return null;
  const det = await nativeDetector();
  if (src instanceof HTMLVideoElement) {
    if (det) {
      try {
        return (await det.detect(src))[0]?.rawValue || null;
      } catch {
        /* fall back to jsQR */
      }
    }
    const { default: jsQR } = await import("jsqr");
    const img = pixels(src, w, h, 720);
    return jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data || null;
  }

  // A picture: try it as it is, then laid on white.
  if (det) {
    try {
      const found = (await det.detect(src))[0]?.rawValue;
      if (found) return found;
    } catch {
      /* try the copy on white */
    }
  }
  const { c, ctx } = onWhite(src);
  if (det) {
    try {
      const found = (await det.detect(c))[0]?.rawValue;
      if (found) return found;
    } catch {
      /* fall back to jsQR */
    }
  }
  const { default: jsQR } = await import("jsqr");
  const img = ctx.getImageData(0, 0, c.width, c.height);
  return jsQR(img.data, img.width, img.height, { inversionAttempts: thorough ? "attemptBoth" : "dontInvert" })?.data || null;
}

/** Where a code sits on a picture: x, y, width, height in the picture's pixels. */
export type Box = [number, number, number, number];

/** The first QR code in a picture and where it is (used for PDF pages, which are white already). */
export async function findCode(src: ImageBitmap): Promise<{ text: string; box: Box } | null> {
  const det = await nativeDetector();
  if (det) {
    try {
      const hit = (await det.detect(src))[0];
      if (hit?.rawValue && hit.boundingBox) {
        const b = hit.boundingBox;
        return { text: hit.rawValue, box: [b.x, b.y, b.width, b.height] };
      }
    } catch {
      /* fall back to jsQR */
    }
  }
  const { default: jsQR } = await import("jsqr");
  const img = pixels(src, src.width, src.height, 1600);
  const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" });
  if (!hit?.data) return null;
  const k = src.width / img.width;
  const l = hit.location;
  const xs = [l.topLeftCorner.x, l.topRightCorner.x, l.bottomLeftCorner.x, l.bottomRightCorner.x];
  const ys = [l.topLeftCorner.y, l.topRightCorner.y, l.bottomLeftCorner.y, l.bottomRightCorner.y];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { text: hit.data, box: [x * k, y * k, (Math.max(...xs) - x) * k, (Math.max(...ys) - y) * k] };
}
