# Security

Mappe holds personal documents, so security is part of the design, not an add-on.

## Where data lives

| Place | Holds | Never holds |
|---|---|---|
| Your Google Drive | All files, in a `Mappe` folder | Files outside that folder (the app uses the `drive.file` scope only) |
| Vercel (your deployment) | The app, secrets as environment variables | Your files |
| Neon Postgres | Profile, links, share cards. Sensitive fields encrypted with AES-256-GCM | File contents |
| This GitHub repo | Code and docs | Keys, tokens, uploads or personal data |
| AI providers (optional) | Only the snippets a question needs, with IDs masked | Whole folders |

## Rules the code follows

- Only accounts listed in `ALLOWED_EMAILS` can sign in to a deployment.
- Secrets come from environment variables only. `.env*` files are git-ignored, except `.env.example`.
- Share links use long random tokens stored as hashes. Expiry, PIN, freeze and revoke are checked on the server for every view.
- Viewers of a share link never receive a Drive link or file id; the server streams the file.
- AI agents are read-only. Any action that changes or shares data needs the owner's confirmation.
- Security headers are set for every route: CSP, HSTS, no framing, strict referrer and permissions policies.

## Planned hardening

- Nonce-based Content Security Policy once authenticated pages are dynamic (step 1).
- Rate limits on sign-in, share-link PINs and AI endpoints.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting on this repository (Security tab > Report a vulnerability).
