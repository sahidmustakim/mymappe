# Testing Mappe

Mappe has end-to-end tests written with [Playwright](https://playwright.dev). They click through the app the way a person would.

## 1. Demo tests (no login, safe anywhere)

```bash
npx playwright install chromium   # once
npm test
```

This builds the app with every key blanked, starts it on port 3100 in demo mode and runs the tests in `e2e/demo.spec.ts` and `e2e/share.spec.ts`:

- uploading any kind of file and previewing text, CSV, images and other files
- deleting from the viewer closes it
- selecting many files (menu, Select all, Cmd/Ctrl-click, Cmd/Ctrl+A, Escape) and moving them to the Trash, with Undo
- the Trash: restore, delete for good (with its confirm step), empty
- deleted folders go to the Trash and come back
- the bin and paper-ball animations run and leave nothing behind
- sharing a folder: the visitor page, freeze with your own message, the default message, unfreeze, turn off
- a PIN keeps a link closed until the right PIN is typed
- the profile card: name, links, the page visitors see, and the card PNG download

The same tests run on GitHub for every pull request (`.github/workflows/test.yml`). No secrets are used there.

## Security scan

The same workflow runs [Trivy](https://github.com/aquasecurity/trivy) on every pull request and every Monday. It fails when a package has a known high or critical vulnerability with a fix available, or when something that looks like a key or password was committed. To run it on your computer:

```bash
brew install trivy
trivy fs --scanners vuln,secret --severity HIGH,CRITICAL --ignore-unfixed --skip-dirs node_modules --skip-dirs .next .
```

The Trivy action is pinned to an exact commit, because its version tags were once hijacked. When updating it, check that the new release is marked immutable and change the hash and the version comment together.

## 2. Signed-in tests (your real Google Drive)

These check the real thing: uploads reach Drive, file content is served with safe headers, Trash, Restore and Delete for good work end to end, and share links behave for a visitor with no session: freeze message, PIN, download off, files outside the share refused, turned-off links gone.

**Sign in once.** Google sign-in needs your own password, so you do this step yourself:

```bash
MAPPE_URL=http://localhost:3000 npm run test:login
```

A Chrome window opens on the sign-in page. Sign in with an allowed Google account. The window closes by itself once Mappe opens, and the session is saved to `e2e/.auth/drive.json` (git-ignored, valid 30 days). Treat that file like a password: never commit or share it.

`MAPPE_URL` is where Mappe runs: `http://localhost:3000` for a local copy with `.env.local` (setup guide, section 6), or your own deployed address. Leave out `MAPPE_URL` to use `http://localhost:3000`.

**Run the tests:**

```bash
MAPPE_URL=http://localhost:3000 npm run test:drive
```

What they touch:

- They create a folder named `E2E <date time>`, work only inside it, and delete it for good at the end.
- They never press Empty Trash, so items you already have in the Trash stay there.
- If the session has expired, the first test says so: run `npm run test:login` again.

Without a saved session, the signed-in tests are skipped.
