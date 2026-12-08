# Changelog

Every release of Mappe, newest first. Versions follow [Semantic Versioning](https://semver.org): `0.x` while the app is being built, `1.0.0` when sign-in, Drive storage and sharing are complete.

Each version has a git tag and a [GitHub release](https://github.com/sahidmustakim/mymappe/releases). Older versions stay available: check out the tag, or open its deployment in Vercel.

## [Unreleased]

## [0.2.0] - 2026-12-08

### Added
- Sign in with Google. Only addresses in `ALLOWED_EMAILS` get in; anyone else's access is handed straight back to Google.
- Real storage: a `Mappe` folder in your Google Drive with your folders inside. Creating, renaming, recolouring and deleting a folder also happens in Drive. Deleting moves it to the Drive trash, so Undo works.
- Uploads by button, drag and drop, paste or phone camera go straight from the browser to Google Drive.
- Camera scans become a sharp, small PDF in the browser (300 DPI, usually under 0.6 MB). A "Keep original camera photos" switch skips this.
- Storage bar with your real Drive usage, account panel with sign out.
- Privacy policy and terms pages.
- Step-by-step [setup guide](docs/SETUP.md) for running your own copy, locally and on Vercel.
- Changelog and release workflow (branches, pull requests, preview deployments, tags).

### Security
- PKCE and state on sign-in, encrypted session cookie, Origin check on every change.
- Google refresh token encrypted with AES-256-GCM before it reaches the database. Mappe only sees Drive files it created (`drive.file`).

### Changed
- Without keys the app still runs as a browser-only demo.

## [0.1.0] - 2026-12-08

First public version.

### Added
- Folder grid in demo mode (saved in the browser): inline naming, a new folder glides into its sorted place.
- Double-tap to rename; long-press or right-click menu with star, pin, important, colour and delete with undo.
- Pinned shelf drawn as physical folders.
- Drop, paste or camera-upload files into a folder (demo mode counts them, nothing is stored).
- Security baseline: CSP, HSTS, frame deny, no-referrer, Dependabot, CodeQL, secret scanning.
- Hosted in Frankfurt (fra1).

[Unreleased]: https://github.com/sahidmustakim/mymappe/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/sahidmustakim/mymappe/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/sahidmustakim/mymappe/releases/tag/v0.1.0
