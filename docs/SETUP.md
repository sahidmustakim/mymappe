# Set up your own Mappe

This guide gets you your **own private Mappe**: your own website, your files in your own Google Drive, and nobody else able to sign in.

**You do not need to code or install anything.** Everything happens in your web browser, on four free websites. If you can sign up for an online account and copy and paste, you can do this.

| | |
|---|---|
| **Time** | About 45 minutes, once |
| **Cost** | Free |
| **You need** | A computer with a web browser, and a Google account |

> **Just want to look first?** After step 4, your copy's `/app` page already works as a **demo** that keeps everything in your browser only.

---

## Contents

1. [How it works, in one minute](#1-how-it-works-in-one-minute)
2. [Make the free accounts](#2-make-the-free-accounts)
3. [Copy Mappe to your GitHub](#3-copy-mappe-to-your-github)
4. [Put it online with Vercel](#4-put-it-online-with-vercel)
5. [Add the free database](#5-add-the-free-database)
6. [Connect Google sign-in](#6-connect-google-sign-in)
7. [Add the two secret keys](#7-add-the-two-secret-keys)
8. [Say who may sign in, and go live](#8-say-who-may-sign-in-and-go-live)
9. [Optional: turn on Ask Mappe](#9-optional-turn-on-ask-mappe)
10. [Check that everything works](#10-check-that-everything-works)
11. [Keeping Mappe up to date](#11-keeping-mappe-up-to-date)
12. [Keeping your data safe](#12-keeping-your-data-safe)
13. [Something went wrong?](#13-something-went-wrong)
14. [Removing Mappe](#14-removing-mappe)
15. [For developers](#for-developers)
16. [Reference: what Mappe does and promises](#reference-what-mappe-does-and-promises)

---

## 1. How it works, in one minute

Mappe is made of four free services. Each does one job:

| Service | Its job | What it keeps |
|---|---|---|
| **GitHub** | Keeps your copy of Mappe's code | Code only, never your files |
| **Vercel** | Runs your Mappe website | Your settings and secret keys |
| **Neon** (added inside Vercel) | A small database | Folder names, your Profile (encrypted), share links |
| **Google** | Sign-in, and **Google Drive** for your files | Every document you upload, in a folder called `Mappe` |

Mappe can only see the files **it** puts in your Drive. It cannot see anything else in your Google account.

```
           GitHub (your copy of the code)
              │ updates
              ▼
 You ──► your Mappe website (Vercel)
 │            │                 │
 │            ▼                 ▼
 │       Google sign-in    Neon database
 │                         (folders, Profile)
 ▼
 Google Drive (your files, in the "Mappe" folder)
```

**Two Google accounts or one?** The account you sign in with is the one whose Drive stores your files. Many people use a **separate free Gmail** just for Mappe, so its 15 GB are only for documents. Using your normal account works too.

---

## 2. Make the free accounts

Sign up for each, if you don't have one yet.

1. **GitHub:** [github.com/signup](https://github.com/signup)
2. **Vercel:** [vercel.com/signup](https://vercel.com/signup). Choose **Hobby** (free) and **Continue with GitHub**, so the two are linked.
3. **Google:** your normal Google account is fine for the setup. (Optional: a second Gmail for storage, see above.)

Neon needs no sign-up: you create it from inside Vercel in step 5.

---

## 3. Copy Mappe to your GitHub

1. Open [github.com/sahidmustakim/mymappe](https://github.com/sahidmustakim/mymappe).
2. Click **Fork** (top right), then **Create fork**.

You now have your own copy at `github.com/YOUR-NAME/mymappe`. Nothing in it is personal; it is just the code.

> Why a fork: later, one button (**Sync fork**) brings you every new version of Mappe. See section 11.

---

## 4. Put it online with Vercel

1. Open [vercel.com/new](https://vercel.com/new).
2. Under **Import Git Repository**, find **mymappe** and click **Import**. (Don't see it? Click **Adjust GitHub App Permissions** and allow Vercel to see it.)
3. Leave every setting as it is and click **Deploy**. Wait about two minutes.
4. Click **Continue to Dashboard**. Under **Domains** you see your address, something like `mymappe-abc.vercel.app`.

**Write your address down.** This guide calls it `YOUR-SITE`.

5. Open `https://YOUR-SITE/setup` in a new tab.

This **setup page** walks you through the rest of the guide one step at a time. It has every click written out, Copy buttons for everything you paste, and a tick box for each part, and it makes your secret keys for you. Your ticks stay in your browser, so you can stop and come back. Keep it open: the links on it open Vercel and Google in a new tab.

> **Choose a region (recommended).** In Vercel, open your project › **Settings** › **Functions** › **Function Region**, and pick the one closest to you (Frankfurt, `fra1`, for Germany). Click **Save**.

---

## 5. Add the free database

In Vercel, in your project:

1. Click **Storage** › **Create Database**.
2. Choose **Neon** (Serverless Postgres) › **Continue**.
3. Region: the same as above (Frankfurt for Germany). Plan: **Free**. Click **Continue**, then **Create**. If asked, accept Neon's terms.
4. On the **Connect Project** screen: choose your Mappe project, keep all environments ticked, and set the prefix to `DATABASE`. Click **Connect**.

Done. Vercel has added a setting called `DATABASE_URL` for you. Mappe creates its tables by itself the first time it runs.

---

## 6. Connect Google sign-in

This is the longest step (about 15 minutes) because Google asks a lot of questions. You only do it once. Use your **normal** Google account here.

### 6.1 Create the project

1. Open [console.cloud.google.com/projectcreate](https://console.cloud.google.com/projectcreate). If Google asks, accept the terms.
2. **Project name:** `Mappe`. Location: **No organization**. Click **Create** and wait a few seconds.
3. Open [the Google Drive API page](https://console.cloud.google.com/apis/library/drive.googleapis.com). At the top, check it says **Mappe**. Click **Enable**.

### 6.2 The sign-in screen

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and click **Get started**.
2. Fill in, clicking **Next** after each part:

| Google asks | You enter |
|---|---|
| App name | `Mappe` |
| User support email | your email |
| Audience | **External** |
| Contact information | your email |

3. Tick the box to agree to the policy, click **Continue**, then **Create**.

### 6.3 What Mappe may access

1. In the left menu, click **Data Access** › **Add or remove scopes**.
2. Scroll down to **Manually add scopes** and paste this line:
   ```
   openid, https://www.googleapis.com/auth/userinfo.email, https://www.googleapis.com/auth/userinfo.profile, https://www.googleapis.com/auth/drive.file
   ```
3. Click **Add to table**, then **Update**, then **Save** at the bottom.

You should now see four items under "Your non-sensitive scopes". `drive.file` means: only files Mappe itself created.

### 6.4 Your website's details

In the left menu, click **Branding** and fill in, with your own address instead of `YOUR-SITE`:

| Field | Enter |
|---|---|
| Application home page | `https://YOUR-SITE` |
| Application privacy policy link | `https://YOUR-SITE/privacy` |
| Application terms of service link | `https://YOUR-SITE/terms` |
| Authorized domains | `YOUR-SITE`, for example `mymappe-abc.vercel.app` |

Click **Save**. **Do not upload a logo**: a logo makes Google ask for a review, which takes weeks.

### 6.5 Make it permanent

In the left menu, click **Audience** › **Publish app** › **Confirm**. It should say **In production**.

> Why: otherwise Google signs you out of Drive every 7 days. No Google review is needed, because Mappe only asks for basic permissions.

### 6.6 Get your two Google codes

1. In the left menu, click **Clients** › **Create client**.
2. **Application type:** Web application. **Name:** `Mappe web`.
3. Under **Authorized JavaScript origins**, click **Add URI** and paste the first address from your **setup page** (step 2 there, under **Get your two Google codes**, has Copy buttons).
4. Under **Authorized redirect URIs**, click **Add URI** and paste the second address from the setup page. It ends in `/api/auth/callback/google`.
5. Click **Create**.
6. A window shows a **Client ID** and a **Client secret**. **Copy both now**: Google shows the secret only once. (Lost it? Open the client, click **Add secret**, and disable the old one.)

### 6.7 Put the codes into Vercel

In Vercel, open your project › **Settings** › **Environment Variables**. Add two, clicking **Save** after each:

| Key | Value | Sensitive? |
|---|---|---|
| `AUTH_GOOGLE_ID` | the Client ID | no |
| `AUTH_GOOGLE_SECRET` | the Client secret | **yes**, tick **Sensitive** |

---

## 7. Add the two secret keys

Mappe needs two long random keys. One protects your sign-in; one encrypts your private details (IDs, IBANs, phone numbers) before they are saved.

1. On your **setup page**, click **Make my two keys**. They are made in your own browser and sent nowhere.
2. In Vercel › **Settings** › **Environment Variables**, add both, with **Sensitive** ticked:

| Key | Value |
|---|---|
| `AUTH_SECRET` | the first key |
| `ENCRYPTION_KEY` | the second key |

3. **Save `ENCRYPTION_KEY` in your password manager** (or write it down and keep it somewhere safe). If it is ever lost, Mappe cannot open your Profile details again. Your files in Drive are never affected.

---

## 8. Say who may sign in, and go live

1. In Vercel › **Settings** › **Environment Variables**, add one more:

| Key | Value | Sensitive? |
|---|---|---|
| `ALLOWED_EMAILS` | the Gmail address whose Drive holds your files | no |

For several people, separate the addresses with commas: `me@gmail.com, partner@gmail.com`. Every other Google account is turned away. Each person gets their **own** separate folders and Profile.

2. Settings only work after a fresh start. In Vercel, click **Deployments**, then the **⋯** next to the newest one › **Redeploy** › **Redeploy**. Wait two minutes.
3. Open `https://YOUR-SITE/setup` again. When it says **This Mappe is set up**, click **Sign in**.
4. Google may show a screen saying it hasn't verified the app. That is expected: it is **your** app. Click **Continue**, and leave the **Drive** box ticked.

You're in. Mappe creates a `Mappe` folder with starter folders in your Drive.

---

## 9. Optional: turn on Ask Mappe

Ask Mappe answers questions about your documents ("When does my residence permit expire?"). It uses two free AI services. Without them, Mappe still answers expiry questions from your Profile and finds files by name.

1. **Gemini** (reads and explains): open [aistudio.google.com/apikey](https://aistudio.google.com/apikey), sign in, click **Create API key**, and copy it.
2. **Groq** (plans the search, optional): sign up at [console.groq.com/keys](https://console.groq.com/keys), click **Create API Key**, and copy it. Then open **Settings** › **Data Controls** there and turn on **Zero Data Retention**.
3. In Vercel › **Settings** › **Environment Variables**, add them with **Sensitive** ticked: `GEMINI_API_KEY` and `GROQ_API_KEY`.
4. Redeploy, as in step 8.

**What the AI sees:** only the few lines of text that answer your question, with ID numbers, IBANs, tax numbers and bank logins replaced by "[hidden]" first. Never whole files or photos.

---

## 10. Check that everything works

Tick these off once:

- [ ] Your site's address opens Mappe, and **Continue with Google** signs you in.
- [ ] Signing in with a Google account that is **not** in `ALLOWED_EMAILS` says "This Google account is not allowed".
- [ ] A `Mappe` folder appears in your Google Drive, with the starter folders.
- [ ] Creating or renaming a folder in Mappe changes it in Drive too.
- [ ] Uploading a PDF puts it in the right folder in Drive.
- [ ] On your phone, the camera button saves a scan as a small PDF.
- [ ] Deleting a file moves it to Mappe's Trash; **Delete for good** there removes it from Drive.
- [ ] Adding a photo of an ID or a bank letter opens **Smart scan** and suggests Profile details. (The first time, it downloads about 40 MB from your own site; after that it is quick.)
- [ ] A share link opens on another phone, and its QR code scans green in Mappe's QR scanner.

**Tip:** on your phone, open your site and choose **Add to Home Screen**. Mappe then opens like an app.

---

## 11. Keeping Mappe up to date

New versions are listed in the [changelog](../CHANGELOG.md).

1. Open your fork on GitHub (`github.com/YOUR-NAME/mymappe`).
2. Click **Sync fork** › **Update branch**.

That's all. Vercel notices and puts the new version online within a few minutes. Your files, folders and Profile stay as they are; Mappe updates its database by itself.

**Something broke after an update?** In Vercel, open **Deployments**, find the last one that worked, and click **⋯** › **Instant Rollback**.

---

## 12. Keeping your data safe

**Backups.**
- **Your files** are ordinary files in Google Drive, in the `Mappe` folder. Back them up like anything else in Drive, for example with [Google Takeout](https://takeout.google.com).
- **Your folder list, Profile and share links** are in the Neon database, which keeps a short history by itself. For your own copy, open [console.neon.tech](https://console.neon.tech) › your project › **Backup & Restore**.
- **Keep `ENCRYPTION_KEY` with any database backup.** Without it, the Profile in the backup cannot be opened.

**Good habits.**
- Never paste any of your keys in a chat, an email or a public place. If one leaks, make a new one where you got it and replace it in Vercel. `AUTH_SECRET` can be replaced any time (everyone just signs in again). `ENCRYPTION_KEY` cannot be replaced without losing the Profile.
- Keep `ALLOWED_EMAILS` short.
- Treat your site's address like a private door. Mappe's pages are hidden from search engines, and there is no need to post the address publicly.

**Your own web address (optional).** If you own a domain, open Vercel › **Settings** › **Domains** › **Add**, and follow the instructions. Then add the new address in Google too (sections 6.4 and 6.6), and keep the old ones until the new one works.

**Free limits.** Plenty for one person or a family:

| Service | Free limit |
|---|---|
| Google Drive | 15 GB per Google account (shared with Gmail and Photos) |
| Neon | 0.5 GB of database, enough for the details of 10,000+ documents |
| Vercel Hobby | For personal, non-commercial use |
| Gemini and Groq | Daily limits; Mappe also caps each account at 250 questions a day |

---

## 13. Something went wrong?

| You see | What to do |
|---|---|
| The site is still a **demo** | A setting is missing. Open `/setup`: it shows which step is left. After adding settings, always **Redeploy**. |
| Google says `redirect_uri_mismatch` | The address in Google (section 6.6) must match exactly. Copy it again from the setup page. |
| "This Google account is not allowed" | Add that address to `ALLOWED_EMAILS`, then Redeploy. |
| Google says "Access blocked" or "request is invalid" | Check section 6.4: the authorized domain is your site's address without `https://`. |
| "Mappe needs permission to save files in your Drive" | Sign in again and leave the **Drive** box ticked on Google's screen. |
| "Your session ended" | Sign in again. This happens if you removed Mappe's access in your Google account. |
| "Something went wrong on our side" | Open `/setup`. If a key has the "wrong format", make new keys. Otherwise check the database under Vercel › **Storage**. |
| Signed out every 7 days | Section 6.5 was skipped: publish the app in Google. |
| Smart scan says "This browser could not run the reader" | Use a current Chrome, Edge, Firefox or Safari. |
| Ask Mappe says it is not set up | Add `GEMINI_API_KEY` (section 9), then Redeploy. |

Still stuck? Open an issue on [GitHub](https://github.com/sahidmustakim/mymappe/issues). Never include your keys or personal details.

---

## 14. Removing Mappe

1. Remove Mappe's access at [myaccount.google.com/permissions](https://myaccount.google.com/permissions).
2. In Vercel, open the project › **Settings** › **Delete Project**, and delete the Neon database under **Storage** too.
3. Your files stay in Google Drive, in the `Mappe` folder. Delete that folder yourself if you want.

---

## For developers

### Run on your computer

Needs **Node.js 20 or newer** and git.

```bash
git clone https://github.com/YOUR-NAME/mymappe.git
cd mymappe
npm install
npm run dev
```

Open http://localhost:3000. With no settings, Mappe runs in demo mode (browser only).

To run it with Google and a database, copy the example settings and fill them in with the same values as sections 5 to 8. Add `http://localhost:3000` to the Google client's origins, and `http://localhost:3000/api/auth/callback/google` to its redirect URIs.

```bash
cp .env.example .env.local
```

Keys can be made with `openssl rand -base64 32`, or on the `/setup` page. `.env.local` is git-ignored; never commit it.

### Run on your own server

```bash
npm ci
npm run build
npm start
```

- Serve it over **HTTPS**, for example behind Caddy or nginx. Sign-in cookies are `Secure`.
- The database driver is `@neondatabase/serverless`, which talks to **Neon** over HTTPS. Use a Neon database (the free plan is fine); a plain Postgres server is not supported.
- `npm run build` copies the Smart scan reader and the pdf.js worker into `public/ocr` and `public/pdfjs`.

### All settings

| Name | What it is | Secret? |
|---|---|---|
| `ALLOWED_EMAILS` | Google accounts allowed to sign in, comma separated | no |
| `AUTH_GOOGLE_ID` | Google OAuth client ID | no |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret | **yes** |
| `AUTH_SECRET` | Random, at least 32 characters. Seals the session cookie | **yes** |
| `ENCRYPTION_KEY` | Exactly 32 random bytes, base64. Encrypts tokens and Profile items (AES-256-GCM) | **yes** |
| `DATABASE_URL` | Neon connection string | **yes** |
| `GEMINI_API_KEY` | Optional. Ask Mappe's Reader and Explained | **yes** |
| `GROQ_API_KEY` | Optional. Ask Mappe's Planner | **yes** |
| `GEMINI_MODEL` | Optional. Default `gemini-3.5-flash-lite` | no |
| `GROQ_MODEL` | Optional. Default `openai/gpt-oss-20b` | no |
| `ASK_DAILY_LIMIT` | Optional. Questions per account per day, default `250` | no |

Testing is described in [TESTING.md](TESTING.md), and the security model in [SECURITY.md](../SECURITY.md).

---

## Reference: what Mappe does and promises

### What Mappe does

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
| F-12 | Any file, folder or the profile card can be shared as a link, a QR code and a downloadable card. Links can expire, need a 6 digit PIN, be frozen with a message and unfrozen, or be turned off for good. |
| F-13 | A profile keeps phone numbers from any country, IDs, insurance, bank, education and work, each with an optional scan in Drive. Documents with an expiry date are shown on Home from 90 days before they expire. The public profile card shows only what its switches allow. |
| F-14 | Photos and camera scans are read on the device. Passport, ID and residence permit numbers, tax IDs, health insurance numbers and IBANs are checked with their check digits and offered for the Profile; nothing is saved there until the owner taps Add. Each file has Details and its text can be searched or forgotten. |
| F-15 | A QR scanner reads codes with the camera or from a picture. Links of this Mappe are checked first: green when live, red when turned off, expired or paused, and red for addresses that only look like it. Web links, bank transfer codes and Wi-Fi codes are shown before anything is opened or copied. |
| F-16 | Ask Mappe answers questions about the documents with sources, explains a letter in plain words, and suggests reminders that are added only after a tap. Without AI keys it answers expiry questions from the Profile. |
| F-17 | Share cards come in six designs (Documents, Work, Photos, Travel, Personal, Minimal), any colour, with an optional cover photo from the shared folder. The visitor page follows the design. |
| F-18 | Date fields open Mappe's own date picker, in six looks chosen under Account. |
| F-19 | A fresh copy shows a setup checklist at `/setup` that says which settings are missing (never their values), shows the exact Google addresses to paste, and makes the two secret keys in the browser. Once set up, it shows only "set up". |

### Quality and security requirements

| ID | Requirement |
|---|---|
| S-1 | Mappe can only see the Drive files it created (Google permission `drive.file`). |
| S-2 | The Google refresh token is encrypted with AES-256-GCM before it is stored. |
| S-3 | The session cookie is encrypted, `HttpOnly`, `Secure` and `SameSite=Lax`. Changes must come from the same site (Origin check). |
| S-4 | Sign-in uses PKCE and a random state value. |
| S-5 | No secrets in the repository. All keys live in environment variables. |
| S-6 | Strict security headers on every page (CSP, HSTS, no framing). |
| S-7 | Files are streamed through Mappe's server after a session check. The browser never gets Drive file ids or links, and only safe types are shown inline (PDF, common images, video, audio; text as plain text); anything else is downloaded. Only Mappe itself may frame a file. |
| S-8 | Share links show visitors only what was shared and only the public name the owner chose. Every request checks expiry, freeze, PIN and that the item is not in the Trash. PINs are hashed (PBKDF2) and lock after five wrong tries. |
| S-9 | Profile items are encrypted with AES-256-GCM. Hidden numbers reach the browser only when the owner asks for them, and contact details on a profile card are never part of the page. |
| S-10 | Smart scan never sends a photo anywhere to be read. The text it reads is encrypted per file and searchable only by the owner. Only the reader's worker file may use `unsafe-eval`. |
| S-11 | The QR scanner never opens a code by itself. The share check tells it only what a link's public page shows before the PIN. |
| S-12 | Before any text goes to an AI, ID and passport numbers, IBANs, tax and insurance numbers, card and account numbers and online-banking logins are replaced with markers. |
| P-1 | Files go straight from the browser to Google Drive, so large files never pass through the server. |
