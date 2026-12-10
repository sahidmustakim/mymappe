"use client";
/**
 * Reads text from a photo in this browser with PaddleOCR (PP-OCRv6 tiny, 50 languages in Latin script).
 * The reader, its runtime and models are served by Mappe itself (public/ocr): the photo never leaves the device.
 *
 * PaddleOCR.js ships its pipeline as one self-contained Web Worker. Mappe starts that worker directly and
 * speaks its small message protocol, so the 11 MB worker is never pulled through the app's bundler.
 * The worker loads on first use and stays for the rest of the visit.
 */
import type { Line } from "./extract";

type Item = { text: string; score: number; poly: number[][] };
type Response = { kind: string; requestId: number; status: "success" | "error"; payload?: unknown; error?: { message?: string } };

/**
 * Settings in the resolved form the worker expects: what PaddleOCR.create() would send for the
 * PP-OCRv6 tiny models with Mappe's own model and runtime paths (worked out with PaddleOCR.js 0.4.2,
 * which package.json pins). Text detection runs at the package defaults.
 */
const OPTIONS = {
  "pipelineConfig": {
    "pipelineName": "OCR",
    "raw": {
      "pipeline_name": "OCR",
      "text_type": "general",
      "use_doc_preprocessor": false,
      "use_textline_orientation": false,
      "SubModules": {
        "TextDetection": {
          "module_name": "text_detection",
          "model_name": "PP-OCRv5_mobile_det",
          "model_dir": null,
          "limit_side_len": 64,
          "limit_type": "min",
          "max_side_limit": 4000,
          "thresh": 0.3,
          "box_thresh": 0.6,
          "unclip_ratio": 1.5
        },
        "TextRecognition": {
          "module_name": "text_recognition",
          "model_name": "PP-OCRv5_mobile_rec",
          "model_dir": null,
          "batch_size": 6,
          "score_thresh": 0
        }
      }
    },
    "modelSelection": {
      "textDetectionModelName": "PP-OCRv6_tiny_det",
      "textRecognitionModelName": "PP-OCRv6_tiny_rec"
    },
    "assets": {
      "det": {
        "url": "/ocr/models/PP-OCRv6_tiny_det.tar"
      },
      "rec": {
        "url": "/ocr/models/PP-OCRv6_tiny_rec.tar"
      }
    },
    "runtimeDefaults": {
      "text_det_limit_side_len": 64,
      "text_det_limit_type": "min",
      "text_det_max_side_limit": 4000,
      "text_det_thresh": 0.3,
      "text_det_box_thresh": 0.6,
      "text_det_unclip_ratio": 1.5,
      "text_rec_score_thresh": 0
    },
    "pipelineBatchSize": 1,
    "textDetectionBatchSize": 1,
    "textRecognitionBatchSize": 6
  },
  "ortOptions": {
    "backend": "wasm",
    "wasmPaths": "/ocr/ort/",
    "numThreads": 1,
    "disableWasmProxy": true
  }
} as const;

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function reset(e: Error) {
  for (const p of pending.values()) p.reject(e);
  pending.clear();
  worker?.terminate();
  worker = null;
  ready = null;
}

function request(type: string, payload: unknown, transfer: Transferable[] = []): Promise<unknown> {
  if (!worker) {
    worker = new Worker(new URL("/ocr/worker.js", window.location.origin), { type: "module" });
    worker.onmessage = (e: MessageEvent<Response>) => {
      const m = e.data;
      if (!m || m.kind !== "worker-transport-response") return;
      const p = pending.get(m.requestId);
      if (!p) return;
      pending.delete(m.requestId);
      if (m.status === "success") p.resolve(m.payload);
      else p.reject(new Error(m.error?.message || "Could not read this file"));
    };
    worker.onerror = (e) => reset(new Error(e.message || "The reader stopped"));
  }
  const requestId = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    worker!.postMessage({ kind: "worker-transport-request", type, payload, requestId }, transfer);
  });
}

function load(): Promise<void> {
  ready ??= request("init", { options: OPTIONS }).then(
    () => undefined,
    (e: Error) => {
      reset(e);
      throw e;
    },
  );
  return ready;
}

/** Starts loading the reader early. Errors wait for the real call. */
export function warmUp() {
  load().catch(() => {});
}

export const isImage = (f: Blob) => /^image\/(jpeg|png|webp|bmp|gif)$/.test(f.type);

/** Scales big photos down: the models work at about 1000 px, and smaller is much faster. */
async function prepareScaled(blob: Blob): Promise<{ img: ImageBitmap; k: number }> {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  if (k === 1) return { img: bmp, k };
  const small = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: "high" });
  bmp.close();
  return { img: small, k };
}

/** Text lines in reading order, with how sure the model is of each (0 to 1). */
export async function readText(blob: Blob): Promise<Line[]> {
  return (await readTextBoxes(blob)).map(({ text, score }) => ({ text, score }));
}

/** The same lines with where each sits on the picture (x, y, width, height in its pixels). */
export async function readTextBoxes(blob: Blob): Promise<(Line & { box: [number, number, number, number] })[]> {
  const [, { img, k }] = await Promise.all([load(), prepareScaled(blob)]);
  const results = (await request("predict", { sources: [{ kind: "imageBitmap", imageBitmap: img }], params: {} }, [img])) as { items: Item[] }[];
  const items = results?.[0]?.items ?? [];
  const top = (p: number[][]) => Math.min(...p.map((q) => q[1]));
  const left = (p: number[][]) => Math.min(...p.map((q) => q[0]));
  const h = (p: number[][]) => Math.max(...p.map((q) => q[1])) - top(p);
  // Same line when their tops are closer than half a line height; then left to right.
  items.sort((a, b) => (Math.abs(top(a.poly) - top(b.poly)) < Math.min(h(a.poly), h(b.poly)) / 2 ? left(a.poly) - left(b.poly) : top(a.poly) - top(b.poly)));
  return items
    .filter((i) => i.text.trim())
    .map((i) => {
      const xs = i.poly.map((q) => q[0] / k);
      const ys = i.poly.map((q) => q[1] / k);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { text: i.text.trim(), score: i.score, box: [x, y, Math.max(...xs) - x, Math.max(...ys) - y] as [number, number, number, number] };
    });
}
