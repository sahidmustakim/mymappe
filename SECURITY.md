# Security

Mappe holds personal documents, so security is part of the design, not an add-on.

## Where data lives

| Place | Holds | Never holds |
|---|---|---|
| Your Google Drive | All files, in a `Mappe` folder | Files outside that folder (the app uses the `drive.file` scope only) |
| Vercel (your deployment) | The app, secrets as environment variables | Your files |
| Neon Postgres | Folder names, file list, profile, links, share cards. The Google refresh token and other sensitive fields are encrypted with AES-256-GCM | File contents |
| This GitHub repo | Code and docs | Keys, tokens, uploads or personal data |
| AI providers (optional) | Only the snippets a question needs, with IDs masked | Whole folders |

## Rules the code follows

- Only accounts listed in `ALLOWED_EMAILS` can sign in to a deployment. Other accounts' Google access is revoked immediately and nothing is stored.
- Sign-in uses OAuth with PKCE and a random state. The session lives in an encrypted, `HttpOnly`, `Secure`, `SameSite=Lax` cookie.
- Every request that changes data must come from the same site (Origin check).
- Uploads go from the browser straight to Google Drive through a one-time upload address. The server checks each new file with Google before recording it.
- Secrets come from environment variables only. `.env*` files are git-ignored, except `.env.example`.
- Share links use random 96-bit tokens. Expiry, freeze, PIN and Turn off are checked on the server for every page and every file request, and a file must really be inside the shared file or folder (and not in the Trash, nor inside a folder in the Trash).
- Share PINs are exactly 6 digits and are never shown or hinted at, not even one digit. They are stored as PBKDF2-SHA256 hashes (210,000 rounds). Five wrong tries lock the link for 15 minutes. The right PIN gives a sealed cookie for that one link, valid 12 hours, which stops working when the PIN changes.
- Profile items (phones, IDs, insurance, bank, education, work) are each sealed with AES-256-GCM as one JSON value; only the section name is stored in plain text. Lists send hidden numbers masked; the full number comes only from `POST /api/profile/items/:id/reveal`, which needs the session and a same-site Origin and is never cached. The browser hides it again after 30 seconds.
- Smart scan reads photos in the browser (PaddleOCR.js, models served by the deployment itself). Images are never sent to a server or another service to be read. What it finds goes to the Profile only after the owner taps Add.
- The text read from a file is sealed with AES-256-GCM per file (`file_notes`, removed with the file). `GET /api/search` opens notes on the server for the signed-in owner only and returns short snippets; responses are never cached. In demo mode notes stay in memory.
- PDFs are read in the browser with pdf.js (its worker is served by the deployment from `/pdfjs`, scripts in PDFs are never run). Pages are drawn as pixels and read like photos; nothing is uploaded to be read.
- `GET/PUT /api/orders` stores only the order of the signed-in user's lists, as lists of item ids under fixed key names (no names or content). Keys and ids are checked against strict patterns, lists are capped at 2000 ids, and each user keeps at most 500 lists.
- The QR scanner reads codes on the device and opens nothing by itself. Only links to the deployment's own address with a share path can turn green, after `GET /api/shares/check` confirms them; addresses that only look like it (similar names, extra parts, punycode) are shown in red with no Open button. The check answers only what the link's public page shows before its PIN, never counts a view, and gives the same "off" for turned off, deleted and unknown links.
- The WhatsApp and Email buttons on a profile card point to `/s/:slug/contact/:via`, which checks the card (live, not frozen, PIN given, switch on) and only then redirects. The number and address are never in the page.
- Visitors see only the public name the owner typed on the card, never the owner's email or Drive details. Downloads are off unless the owner turns them on. Shared pages send `noindex`.
- Viewers of a share link never receive a Drive link or file id; the server streams the file.
- Ask Mappe (`POST /api/ask`, `POST /api/ask/explain`) needs the session and a same-site Origin. Only the question goes to the Planner (Groq). Only the passages that answer it go to the Reader (Gemini), never whole files, photos or scans, together with Profile labels and dates.
- Before text leaves the server, `mask()` (`src/lib/ask/mask.ts`) replaces these with markers: ID and passport numbers, the machine-readable lines, IBANs, Steuernummer, tax IDs, health insurance numbers, online-banking logins and customer numbers (the value after labels such as "Deutsche Bank ID" or "Kundennummer"), and other long numbers.
- The Reader's prompt marks document text as data and tells it never to follow instructions found inside. Answers are shown as plain text with no HTML.
- Explained checks each date and amount against the file's own text, and marks any it cannot find.
- Questions about expiry dates are answered from the Profile with no AI at all.
- AI keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) live only in server settings. `GET /api/ask/status` says whether a key is set, never the key.
- Each account has a daily limit (`ai_usage`, `ASK_DAILY_LIMIT`).
- AI helpers are read-only. A reminder they suggest is added only when the owner taps Add, and the owner can switch Ask Mappe off.
- Data terms:
  - Gemini: Google applies its paid-service data terms to users in the EEA, Switzerland and the UK even on the free tier, so prompts are not used to improve its products. Those terms also expect services offered to people in the EEA to use a paid account, so for anything beyond your own private copy, link a billing account.
  - Groq: keeps no request data by default. Zero Data Retention can be switched on in its console.
- Security headers are set for every route: CSP, HSTS, no framing, strict referrer and permissions policies.
- The page CSP allows `'wasm-unsafe-eval'` (WebAssembly for the reader) and `worker-src 'self' blob:`, never `'unsafe-eval'`. Only the reader's worker file, `/ocr/worker.js`, is served with its own policy that adds `'unsafe-eval'`, because its OpenCV and ONNX Runtime code builds functions at runtime. A worker has no DOM or page of its own.
- File content (`/api/files/:id/content`) is the one exception to "no framing": Mappe's own viewer may frame it (`frame-ancestors 'self'`), no other site can. Its CSP is `default-src 'none'`, it is only served inline for PDFs, common images, video and audio (text as `text/plain`), everything else is an attachment, and it always needs a valid session.
- Delete for good (`/api/trash`) only removes items that are already in the Trash and belong to the signed-in user.

## Planned hardening

- Nonce-based Content Security Policy for scripts.
- Rate limits on sign-in, and per-visitor limits on share-link PINs (today the lock is per link).

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting on this repository (Security tab > Report a vulnerability).
