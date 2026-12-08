# Mappe

Your papers, your links and your share cards, kept in **your own Google Drive**.

Mappe is a free, open-source personal document vault. Snap or upload a letter, give it a name, and it lands in the right folder of your own Drive. Share any part of it as a bank-card style link or QR code that expires when you say.

> **Status:** early build. The folder interface works in demo mode (saved in your browser). Google sign-in and Drive storage come next. See the roadmap below.

## Features

| | Feature | Status |
|---|---|---|
| 1 | Folders: liquid-glass design, inline naming that glides into place, double-tap rename, colours, star, pin, important, drop or paste files | Demo mode ready |
| 1 | Google sign-in with an email allowlist, files stored in your Drive | Next |
| 2 | Profile with multi-country phone numbers, IDs, insurance, bank, education, jobs | Planned |
| 2 | Public profile card (like Linktree) with QR, Generate and Freeze | Planned |
| 3 | Bank-card style share cards with colours, themes, notes, expiry, PIN, revoke; QR scanner | Planned |
| 4 | AI team (Gemini and Groq free tiers) that searches, reads and summarises your documents | Planned |
| 5 | Animated landing page and full self-hosting guide | Planned |

## Where your data lives

- **Your Google Drive**: every file, inside a `Mappe` folder. The app uses the `drive.file` permission, so it can't see the rest of your Drive.
- **Your Vercel deployment**: the app and its secrets (as environment variables).
- **Neon Postgres** (free tier): profile, links and share cards, with sensitive fields encrypted.
- **This repo**: code only. No keys, tokens or personal data, ever.

Read [SECURITY.md](SECURITY.md) for the full model.

## Run it locally

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/sahidmustakim/mymappe.git
cd mymappe
npm install
npm run dev
```

Open http://localhost:3000. In demo mode no keys are needed.

When Google Drive support lands, copy `.env.example` to `.env.local` and fill in your own values. A step-by-step guide for creating the Google Cloud project, Neon database and Vercel deployment will be added here.

## Tech

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4. Deployed on Vercel.

## Versions and releases

- `main` is always what runs at https://mymappe.vercel.app.
- Every change is made on its own branch (`feat/...`, `fix/...`, `chore/...`) and merged through a pull request. Vercel builds a preview link for each pull request, so a change can be tried before it goes live.
- Each finished step gets a version tag (`v0.1.0`, `v0.2.0`, ...) and a [GitHub release](https://github.com/sahidmustakim/mymappe/releases). What changed is listed in [CHANGELOG.md](CHANGELOG.md).
- Older versions are never lost: check out a tag (`git checkout v0.1.0`), or roll the live site back to an earlier deployment in Vercel with one click.

## Contributing

Issues and pull requests are welcome. Please report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
