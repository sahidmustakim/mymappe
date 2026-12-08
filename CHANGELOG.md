# Changelog

Every release of Mappe, newest first. Versions follow [Semantic Versioning](https://semver.org): `0.x` while the app is being built, `1.0.0` when sign-in, Drive storage and sharing are complete.

Each version has a git tag and a [GitHub release](https://github.com/sahidmustakim/mymappe/releases). Older versions stay available: check out the tag, or open its deployment in Vercel.

## [Unreleased]

### Added
- Changelog and release workflow (branches, pull requests, preview deployments, tags).

## [0.1.0] - 2026-12-08

First public version, live at https://mymappe.vercel.app.

### Added
- Folder grid in demo mode (saved in the browser): inline naming, a new folder glides into its sorted place.
- Double-tap to rename; long-press or right-click menu with star, pin, important, colour and delete with undo.
- Pinned shelf drawn as physical folders.
- Drop, paste or camera-upload files into a folder (demo mode counts them, nothing is stored).
- Security baseline: CSP, HSTS, frame deny, no-referrer, Dependabot, CodeQL, secret scanning.
- Hosted in Frankfurt (fra1).

[Unreleased]: https://github.com/sahidmustakim/mymappe/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/sahidmustakim/mymappe/releases/tag/v0.1.0
