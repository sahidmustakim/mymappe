# Mappe

Your papers, your links and your share cards, kept in **your own Google Drive**.

Mappe is a free, open-source personal document vault. Snap or upload a letter, give it a name, and it lands in the right folder of your own Drive. Share any part of it as a bank-card style link or QR code that expires when you say.

> **Status:** v1.7.0. Google sign-in, real Drive storage, folders inside folders, a file viewer for any file type, a Trash, share links with QR cards in six designs (freeze, expiry, PIN, your own colour and cover photo), an encrypted profile with expiry reminders and a date picker in six looks, Smart scan (reads passports, IDs, tax IDs and IBANs from photos and PDFs on your device), drag to arrange, a QR scanner that checks Mappe links before they open, Ask Mappe, an AI team that answers from your own documents, a Stats page, and folder downloads as ZIP files work. Mappe is built to be **self-hosted**: each person runs a private copy for their own documents. Follow the [setup guide](docs/SETUP.md).

## Features

| | Feature | Status |
|---|---|---|
| 1 | Folders: liquid-glass design, inline naming that glides into place, double-tap rename, colours, star, pin, important, drop or paste files | Done |
| 1 | Google sign-in with an email allowlist, files stored in your Drive, camera scans saved as compact PDFs | Done (v0.2.0) |
| 1 | Open folders, folders inside folders, full-screen viewer for PDFs and photos, rename, move and delete files, upload whole folders, a + menu on phones | Done (v0.3.0) |
| 1 | Any file type, select many files at once, a Trash with restore and delete for good, previews for video, audio, text and CSV | Done (v0.4.0) |
| 2 | Profile with multi-country phone numbers, IDs, insurance, bank, education, jobs, expiry reminders | Done (v0.6.0) |
| 2 | Smart scan: reads photos and scans on your device, checks numbers with their check digits, fills your Profile after you look it over. Details on every file, search inside files | Done (v0.7.0) |
| 2 | Public profile card (like Linktree) with QR, Generate and Freeze | Done (v0.5.0) |
| 3 | Bank-card style share cards for files and folders: QR, PNG download, freeze with your own message, notes, expiry, PIN, turn off | Done (v0.5.0) |
| 3 | QR scanner: green for your live Mappe links, red for turned off ones and look-alikes, safe previews of web links, bank transfer and Wi-Fi codes | Done (v0.8.0) |
| 3 | Drag to arrange everything, drop folders on Home, delete ended share cards, QR codes and Smart scan in PDFs | Done (v0.9.0) |
| 3 | PDF reading screen with outlined finds and Find in text; a scan attached in a Profile form fills it | Done (v0.9.1) |
| 3 | Card designs: Documents, Work, Photos, Travel, Personal and Minimal, any colour, a cover photo from the folder, and a visitor page that follows the design | Done (v1.2.0) |
| 4 | Ask Mappe: an AI team (Gemini and Groq free tiers) that searches, reads and explains your documents, with sources, masked numbers and reminders that wait for your tap | Done (v1.0.0) |
| 5 | Animated landing page, a self-hosting guide for non-technical people, and a setup checklist page that makes the secret keys | Done (v1.4.0) |

## Where your data lives

- **Your Google Drive**: every file, inside a `Mappe` folder. The app uses the `drive.file` permission, so it can't see the rest of your Drive.
- **Your Vercel deployment**: the app and its secrets (as environment variables).
- **Neon Postgres** (free tier): profile, links and share cards, with sensitive fields encrypted.
- **This repo**: code only. No keys, tokens or personal data, ever.

Read [SECURITY.md](SECURITY.md) for the full model.

## Set up your own copy

The **[setup guide](docs/SETUP.md)** walks through everything click by click, in about 45 minutes. **No coding and nothing to install:** it all happens in your browser, on free accounts (GitHub, Vercel, Google). Once your copy is online, its `/setup` page shows which steps are left, gives you the exact addresses to paste into Google, and makes your secret keys.

Developers can also run it on their own computer or server; see the end of the guide.

Quick try without any accounts (demo mode, saved in your browser only):

```bash
git clone https://github.com/sahidmustakim/mymappe.git
cd mymappe
npm install
npm run dev
```

Then open http://localhost:3000.

## Tech

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Neon Postgres, Google Drive API. Deployed on Vercel.

## Tests

`npm test` runs end-to-end tests in demo mode, with no keys needed. To test your own signed-in copy against your real Drive, see [docs/TESTING.md](docs/TESTING.md).

## Versions and releases

- `main` is always the version that runs in production.
- Every change is made on its own branch (`feat/...`, `fix/...`, `chore/...`) and merged through a pull request. Vercel builds a preview link for each pull request, so a change can be tried before it goes live.
- Each finished step gets a version tag (`v0.1.0`, `v0.2.0`, ...) and a [GitHub release](https://github.com/sahidmustakim/mymappe/releases). What changed is listed in [CHANGELOG.md](CHANGELOG.md).
- Older versions are never lost: check out a tag (`git checkout v0.1.0`), or roll the live site back to an earlier deployment in Vercel with one click.

## Contributing

Issues and pull requests are welcome. Please report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
