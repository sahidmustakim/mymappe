import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Static CSP for now. A nonce-based policy replaces 'unsafe-inline' for scripts
// once authenticated pages render dynamically (see SECURITY.md).
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' lets Smart scan run its OCR models (WebAssembly), served from this site.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  // Smart scan reads photos in a Web Worker.
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.googleusercontent.com",
  "font-src 'self'",
  // The file viewer frames PDFs from this site (and from memory in demo mode), nothing else.
  "frame-src 'self' blob:",
  // Videos and audio play from this site (and from memory in demo mode).
  "media-src 'self' blob:",
  // Uploads go from the browser straight to Google Drive's upload endpoint.
  `connect-src 'self' blob: https://www.googleapis.com${isDev ? " ws:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      // Every page and API answer, except file content, which the app shows in its own viewer.
      { source: "/((?!api/files/[^/]+/content$|s/[^/]+/f/[^/]+$|ocr/worker\\.js$).*)", headers: securityHeaders },
      {
        // Smart scan's reader (PaddleOCR.js) runs in a Web Worker and builds some functions at runtime
        // (OpenCV and ONNX Runtime glue code). A worker has no page, cookies or DOM, and gets its policy
        // from this header alone, so 'unsafe-eval' is allowed for this one file and never for the app's pages.
        source: "/ocr/worker.js",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'" },
          ...securityHeaders.filter((h) => h.key !== "Content-Security-Policy"),
        ],
      },
      // Shared links are private by nature: never indexed by search engines.
      { source: "/s/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      {
        // A shared file may be framed by Mappe's own share page (PDFs, text), never by another site.
        source: "/s/:slug/f/:id",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          ...securityHeaders.filter((h) => !["Content-Security-Policy", "X-Frame-Options"].includes(h.key)),
        ],
      },
      {
        // File content may be framed by Mappe itself (the PDF viewer), never by another site.
        source: "/api/files/:id/content",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          ...securityHeaders.filter((h) => !["Content-Security-Policy", "X-Frame-Options"].includes(h.key)),
        ],
      },
    ];
  },
};

export default nextConfig;
