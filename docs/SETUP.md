# Mappe setup guide

A step-by-step guide to running your **own private copy** of Mappe, first on your computer and then online.
Every copy is separate: your copy, your Google Drive, your database, your keys. Nobody else can sign in unless you add their email.

**Time needed:** about 45 minutes. **Cost:** free (Google, Neon and Vercel free tiers).

---

## 1. Overview

### 1.1 What Mappe does

| ID | Requirement |
|---|---|
| F-1 | Sign in with Google. Only addresses in `ALLOWED_EMAILS` get in. |
| F-2 | Create, rename, colour, star, pin and delete folders. Deleting can be undone. |
| F-3 | Upload any kind of file (up to 1 GB each) by button, drag and drop, paste or phone camera. Files are stored in the user's Google Drive, inside a folder named `Mappe`. |
| F-4 | Camera scans are turned into a small, sharp PDF in the browser (300 DPI). A switch keeps the original photo instead. |
| F-5 | Show how much Google Drive storage is used. |
| F-6 | Without any keys, run as a demo that saves folders in the browser only. |
| F-7 | Open a folder to see its subfolders and files. Folders can hold folders, up to 12 levels deep. |
| F-8 | Open files in a full-screen viewer: PDFs, photos, videos, audio, text and CSV (as a table). Other types can be downloaded or opened in Google Drive. Rename, move and delete files (with Undo). |
| F-9 | Upload a whole folder with its subfolders. The same structure is created in Drive. Uploading on the home screen asks which folder the files go into. |
| F-10 | Select many files at once (long-press, Select all, Cmd/Ctrl or Shift-click) and move, download or delete them together. |
| F-11 | Deleted files and folders go to the Trash for 30 days. They can be restored or deleted for good, which frees the space in Google Drive. |
| F-13 | A profile keeps phone numbers from any country, IDs, insurance, bank, education and work, each with an optional scan in Drive. Documents with an expiry date are shown on Home from 90 days before they expire. The public profile card shows only what its switches allow. |
| F-14 | Photos and camera scans are read on the device. Passport, ID and residence permit numbers, tax IDs, health insurance numbers and IBANs are checked with their check digits and offered for the Profile; nothing is saved there until the owner taps Add. Each file has Details and its text can be searched or forgotten. |
| F-15 | A QR scanner reads codes with the camera or from a picture. Links of this Mappe are checked first: green when live, red when turned off, expired or paused, and red for addresses that only look like it. Web links, bank transfer codes and Wi-Fi codes are shown before anything is opened or copied. |
| F-12 | Any file, folder or the profile card can be shared as a link, a QR code and a downloadable card. Links can expire, need a 6 digit PIN, be frozen with a message and unfrozen, or be turned off for good. |

### 1.2 Quality and security requirements

| ID | Requirement |
|---|---|
| S-1 | Mappe can only see the Drive files it created (Google permission `drive.file`). |
| S-2 | The Google refresh token is encrypted with AES-256-GCM before it is stored. |
| S-3 | The session cookie is encrypted, `HttpOnly`, `Secure` and `SameSite=Lax`. Changes must come from the same site (Origin check). |
| S-4 | Sign-in uses PKCE and a random state value. |
| S-5 | No secrets in the repository. All keys live in environment variables. |
| S-6 | Strict security headers on every page (CSP, HSTS, no framing). |
| S-7 | Files are streamed through Mappe's server after a session check. The browser never gets Drive file ids or links, and only safe types are shown inline (PDF, common images, video, audio; text as plain text); anything else is downloaded. Only Mappe itself may frame a file. |
| S-9 | Profile items are encrypted with AES-256-GCM. Hidden numbers reach the browser only when the owner asks for them, and contact details on a profile card are never part of the page. |
| S-10 | Smart scan never sends a photo anywhere to be read. The text it reads is encrypted per file and searchable only by the owner. Only the reader's worker file may use `unsafe-eval`. |
| S-11 | The QR scanner never opens a code by itself. The share check tells it only what a link's public page shows before the PIN. |
| S-8 | Share links show visitors only what was shared and only the public name the owner chose. Every request checks expiry, freeze, PIN and that the item is not in the Trash. PINs are hashed (PBKDF2) and lock after five wrong tries. |
| P-1 | Files go straight from the browser to Google Drive, so large files never pass through the server. |

### 1.3 How the parts fit together

```
 Your browser ──► Mappe (Next.js on Vercel or your computer)
      │                 │                 │
      │                 ▼                 ▼
      │          Neon Postgres      Google sign-in
      │        (folder names,       (who you are)
      │        encrypted token)
      ▼
 Google Drive  (your actual files, in the "Mappe" folder)
```

### 1.4 What you need

- A computer with **Node.js 20 or newer** ([nodejs.org](https://nodejs.org)) and **git**.
- A **Google account** for setting up the project (can be your normal one).
- A **Google account for storage**: the one whose Drive holds your files. This can be the same account, or a separate Gmail if you want its 15 GB just for Mappe.
- A **GitHub account** (to copy the code and to host on Vercel).

---

## 2. Run the demo on your computer (5 minutes)

```bash
git clone https://github.com/sahidmustakim/mymappe.git
cd mymappe
npm install
npm run dev
```

Open http://localhost:3000. With no keys set, Mappe runs in **demo mode**: folders are kept in this browser only and files are counted, not stored. This is a good way to try it before setting anything up.

---

## 3. Create the Google project (15 minutes)

Use your normal Google account. This project only holds the sign-in settings; it does not store files.

### 3.1 Project and Drive API

1. Open [console.cloud.google.com/projectcreate](https://console.cloud.google.com/projectcreate).
2. Name it `Mappe`, leave Organization as "No organization", click **Create**.
3. Open [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com), check the project selector shows **Mappe**, click **Enable**.

### 3.2 Sign-in screen

Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and click **Get started**.

| Step | Value |
|---|---|
| App name | `Mappe` |
| User support email | your email |
| Audience | **External** |
| Contact information | your email |
| Finish | tick the User Data Policy box, click **Create** |

### 3.3 Permissions (Data Access)

1. Go to **Data Access** > **Add or remove scopes**.
2. Under "Manually add scopes", paste:
   ```
   openid, https://www.googleapis.com/auth/userinfo.email, https://www.googleapis.com/auth/userinfo.profile, https://www.googleapis.com/auth/drive.file
   ```
3. Click **Add to table**, **Update**, then **Save**. All four should be listed under "non-sensitive scopes".

### 3.4 Branding

Go to **Branding** and fill in (replace `YOUR-SITE` with your address, see section 5):

| Field | Value |
|---|---|
| Application home page | `https://YOUR-SITE` |
| Privacy policy link | `https://YOUR-SITE/privacy` |
| Terms of service link | `https://YOUR-SITE/terms` |
| Authorized domains | `YOUR-SITE` (for example `my-mappe.vercel.app`) |

Do not upload a logo: a logo makes Google require a review.

### 3.5 Publish

Go to **Audience** > **Publish app** > **Confirm**. The status becomes "In production".

> Why: in "Testing" mode Google signs you out of Drive every 7 days. Mappe only asks for non-sensitive permissions, so no Google review is needed.

### 3.6 Login client

1. Go to **Clients** > **Create client** > **Web application**, name it `Mappe web`.
2. **Authorized JavaScript origins:** `https://YOUR-SITE` and `http://localhost:3000`
3. **Authorized redirect URIs:**
   - `https://YOUR-SITE/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
4. Click **Create**.
5. Open the new client. Copy the **Client ID**. Under **Client secrets**, copy the secret right away; Google shows it only once. If you lost it, click **Add secret** and disable the old one.

---

## 4. Create the database (5 minutes)

Mappe uses Postgres for folder names, file lists, share cards, your encrypted profile and the encrypted Google token. Your files never go into the database.

**Option A, from Vercel (easiest, do this during section 5):** in your Vercel project open **Storage** > **Create Database** > **Neon**, choose region **Frankfurt** (or the one nearest to you), plan **Free**, switch **Managed Better Auth off**, then connect it to your project with the prefix `DATABASE`. Vercel adds `DATABASE_URL` for you.

**Option B, directly at [neon.tech](https://neon.tech):** create a free project, then copy the connection string from **Connect** (it starts with `postgresql://`). Use it as `DATABASE_URL`.

Tables are created automatically the first time Mappe runs. There is no migration step.

---

## 5. Host it on Vercel (10 minutes)

1. On GitHub, **fork** the repository (or use "Use this template") so you have your own copy.
2. Sign in at [vercel.com](https://vercel.com) with GitHub, click **Add New** > **Project**, and import your fork.
3. Before the first deploy, open **Settings** > **Functions** and set the region to the one nearest you (Frankfurt is `fra1`).
4. Add the environment variables from section 7. Choose type **Secret** (sensitive) for every key and secret.
5. Deploy. Your address is shown on the project page, for example `my-mappe.vercel.app`. This is `YOUR-SITE` in section 3.
6. If the address differs from what you entered in Google, update sections 3.4 and 3.6.

> Tip: on GitHub, protect `main` (Settings > Rules) so every change goes through a pull request. Vercel builds a preview for each one.

---

## 6. Run with Google on your computer (optional)

1. Copy the example file:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in `.env.local` (section 7). Use the same Google client; `http://localhost:3000` is already allowed in section 3.6. You can use the same database or a second free Neon project for testing.
3. Make the two random keys:
   ```bash
   openssl rand -base64 32
   ```
   Run it twice: once for `AUTH_SECRET`, once for `ENCRYPTION_KEY`.
4. Start the app and open http://localhost:3000:
   ```bash
   npm run dev
   ```

`.env.local` is ignored by git. Never commit it and never paste its contents anywhere.

---

## 7. Environment variables

| Name | Where it comes from | Secret? |
|---|---|---|
| `ALLOWED_EMAILS` | The Google accounts allowed to sign in, comma separated. Use the **storage** account here. | no |
| `AUTH_GOOGLE_ID` | Client ID from section 3.6 | no |
| `AUTH_GOOGLE_SECRET` | Client secret from section 3.6 | **yes** |
| `AUTH_SECRET` | `openssl rand -base64 32` | **yes** |
| `ENCRYPTION_KEY` | `openssl rand -base64 32` (must be exactly this format) | **yes** |
| `DATABASE_URL` | Section 4 | **yes** |
| `GEMINI_API_KEY` | Optional, for Ask Mappe's Reader and Explained. A free key from [Google AI Studio](https://aistudio.google.com/apikey) | **yes** |
| `GROQ_API_KEY` | Optional, for Ask Mappe's Planner. A free key from [console.groq.com](https://console.groq.com/keys). Without it, the question's own words are searched | **yes** |
| `GEMINI_MODEL` | Optional. Default `gemini-3.5-flash-lite` | no |
| `GROQ_MODEL` | Optional. Default `openai/gpt-oss-20b` | no |
| `ASK_DAILY_LIMIT` | Optional. Questions per account per day, default `250` | no |

**Ask Mappe and privacy.** Without `GEMINI_API_KEY`, Ask Mappe still answers questions about expiry dates from your Profile and lists matching files, but reads nothing.
- In Groq's console, open **Data Controls** and turn on **Zero Data Retention**.
- Google applies its paid-service data terms to free use in the EEA, so prompts are not used to train its models. If people other than you use your copy, link a billing account in AI Studio.

Keep a private backup of `ENCRYPTION_KEY`, for example in a password manager. If it is lost, Mappe cannot read the stored Google token and you simply sign in again; your files in Drive are not affected.

---

## 8. Check that everything works

- [ ] Opening your site shows the **Continue with Google** page.
- [ ] Signing in with an address **not** in `ALLOWED_EMAILS` shows "This Google account is not allowed".
- [ ] Signing in with the allowed account opens your folders.
- [ ] A `Mappe` folder with the starter folders appears in that account's Google Drive.
- [ ] Creating, renaming and recolouring a folder also changes it in Drive.
- [ ] Uploading a PDF puts it in the matching Drive folder, and the file count goes up.
- [ ] On a phone, the camera button saves a scan as a small PDF.
- [ ] Deleting a file puts it in the Trash; Delete for good there removes it from Drive (check the Drive trash too).
- [ ] The storage bar shows your Drive usage.
- [ ] Scanning the QR code of one of your share cards shows it in green; after Turn off it shows in red.
- [ ] Adding a photo of a passport or ID opens Smart scan, and Add puts the details in Profile. The first read downloads about 40 MB of reader files from your own site; later reads are quick.

---

## 9. Troubleshooting

| You see | What to do |
|---|---|
| `redirect_uri_mismatch` from Google | The address in section 3.6 must match exactly, including `https://` and `/api/auth/callback/google`. |
| "This Google account is not allowed" | Add the address to `ALLOWED_EMAILS`, then redeploy (Vercel > Deployments > Redeploy). |
| "Mappe needs permission to save files in your Drive" | On Google's screen, leave the Drive box ticked. |
| "Your session ended" | Sign in again. Happens if you removed Mappe's access in your Google account. |
| "Something went wrong on our side" | Check `DATABASE_URL` and `ENCRYPTION_KEY`. In Vercel, open the deployment's **Logs**. |
| Smart scan says "This browser could not run the reader" | It needs WebAssembly and module workers (any current Chrome, Edge, Firefox or Safari). Check that `public/ocr` was filled at build time: `npm run build` runs `scripts/ocr-assets.mjs`. |
| PDFs are not read, or the scanner says "Could not open that PDF" | The same script copies pdf.js's worker to `public/pdfjs`. Run `npm run build` again and check that `public/pdfjs/pdf.worker.min.mjs` exists. |
| Still in demo mode after deploying | One of the variables in section 7 is missing. All six are needed. |

---

## 10. Removing Mappe

1. Remove access at [myaccount.google.com/permissions](https://myaccount.google.com/permissions).
2. Delete the Vercel project and the Neon database.
3. Your files stay in Google Drive, in the `Mappe` folder.
