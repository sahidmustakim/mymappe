// Puts Smart scan's reader next to its models, so everything loads from Mappe itself and never
// from a CDN: PaddleOCR.js's self-contained worker and the ONNX Runtime files it asks for.
// Runs before `next dev` and `next build`. The files are copied, not committed (see .gitignore).
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const pkg = join(root, "node_modules/@paddleocr/paddleocr-js");
// The runtime copy PaddleOCR.js was built with (package.json pins it with an override).
const ort = ["node_modules/@paddleocr/paddleocr-js/node_modules/onnxruntime-web/dist", "node_modules/onnxruntime-web/dist"]
  .map((p) => join(root, p))
  .find((p) => existsSync(join(p, "ort-wasm-simd-threaded.jsep.wasm")));
if (!existsSync(pkg) || !ort) throw new Error("Smart scan: run npm install first");

const out = join(root, "public/ocr");
mkdirSync(join(out, "ort"), { recursive: true });
const copy = (from, to) => {
  if (!existsSync(to) || statSync(to).size !== statSync(from).size) copyFileSync(from, to);
};
const worker = readdirSync(join(pkg, "dist/assets")).find((f) => /^worker-entry-.*\.js$/.test(f));
if (!worker) throw new Error("Smart scan: PaddleOCR.js worker not found");
copy(join(pkg, "dist/assets", worker), join(out, "worker.js"));
for (const f of ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) copy(join(ort, f), join(out, "ort", f));
console.log("Smart scan: reader files ready in public/ocr");

// v0.9: pdf.js's worker, for reading PDFs on the device (Smart scan and the QR scanner).
const pdf = join(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs");
if (!existsSync(pdf)) throw new Error("PDF reading: run npm install first");
mkdirSync(join(root, "public/pdfjs"), { recursive: true });
copy(pdf, join(root, "public/pdfjs/pdf.worker.min.mjs"));
console.log("PDF reading: worker ready in public/pdfjs");
