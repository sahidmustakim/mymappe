"use client";

/** Reads QR codes on the device: the browser's own detector where there is one, jsQR otherwise. */

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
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

/** The text of the first QR code in a video frame or picture, or null. */
export async function readCode(src: HTMLVideoElement | ImageBitmap, thorough = false): Promise<string | null> {
  const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width;
  const h = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
  if (!w || !h) return null;
  const det = await nativeDetector();
  if (det) {
    try {
      const found = await det.detect(src);
      if (found[0]?.rawValue) return found[0].rawValue;
      if (!thorough) return null;
    } catch {
      /* fall back to jsQR */
    }
  }
  const { default: jsQR } = await import("jsqr");
  const img = pixels(src, w, h, thorough ? 1600 : 720);
  const code = jsQR(img.data, img.width, img.height, { inversionAttempts: thorough ? "attemptBoth" : "dontInvert" });
  return code?.data || null;
}
