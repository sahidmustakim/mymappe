# Changelog

Every release of Mappe, newest first. Versions follow [Semantic Versioning](https://semver.org): `0.x` while the app is being built, `1.0.0` when sign-in, Drive storage and sharing are complete.

Each version has a git tag and a [GitHub release](https://github.com/sahidmustakim/mymappe/releases). Older versions stay available: check out the tag, or open its deployment in Vercel.

## [Unreleased]

### Added
- **Sort a letter for me**, in the + menu. Take a photo or choose a photo or PDF: Mappe reads it on your device and suggests one of your folders, or a new one when none fits. Nothing is saved until you tap. With a Groq key, the start of the text is sent once to suggest the folder, with ID, account, tax and insurance numbers hidden; without one, with Ask Mappe off, or when Groq does not answer, it is sorted on your device. Mappe does not keep the text.

### Changed
- Phones: the star no longer covers the folder icon, "Search" fits, and content no longer shows above the top bar or behind the bottom bar.
- The upload message uses the full width, shows progress, and stays until the upload ends.
- Adding a file always says where it went. Scans and photos show the folder while they are read and after, with a button to open it. Other uploads get a "Show" button. The new file is marked in its folder.

### Fixed
- Uploading, dropping or pasting files on Home into a folder inside another folder saves them there. Before, nothing was saved and no message appeared.
- A scan that could not be uploaded no longer says "File saved", and the message uses the name a scan is saved under.
- The search box shows an outline while you type in it, and "Search" fits on very small phones.

## [1.8.0] - 2026-12-21

### Added
- Hold a file to look at it. Photos show full size, videos play muted, PDFs show a sharp first page, and other files show their name, size and date. Let go and it closes. The file menu is still on ••• and right-click.
- Folder tiles show what is inside: up to three previews peek out of the folder, with a line such as "3 photos · 1 PDF · 328 KB". Files in subfolders count too.
- File cards carry a small PDF, IMG or VIDEO badge, and videos show a play mark.

### Changed
- Landscape pages, like most certificates, now show whole on their card instead of cropped.
- Long file names wrap to two lines and break at _ - and . so the end of the name stays readable.

## [1.7.0] - 2026-12-21

### Added
- **Sort inside folders.** A Sort button in every folder opens a menu: Newest, Oldest, A to Z, Z to A, Largest, Smallest, Type (PDFs, then images, then videos, then the rest) or Your order. Subfolders follow along as near as a folder can.
- **More ways to sort Home:** Z to A, Oldest, Largest (everything inside a folder, subfolders included) and Most files, next to A to Z, Newest and Your order.
- **Your choices are remembered** on each device, after a reload too.

### Changed
- **Sort is now a menu** with a tick next to the current choice, in place of a button that went through the orders one tap at a time.
- **Dragging a file or folder** switches to Your order and keeps everything else where it was on screen.
- **On phones**, Download and New folder in an open folder are icon buttons, so Select and Sort keep their words.
- Folders now report their total size, which is what Largest uses.

## [1.6.1] - 2026-12-20

### Changed
- **Stats: Videos are their own type.** Videos used to count under Other. They now have their own colour and a VID badge. A video still counts as one when the phone sent no file type, because its name ending (.mp4, .mov and others) is checked too.

## [1.6.0] - 2026-12-20

### Added
- **Stats page.** Open it from Stats in the top bar, or tap the Google Drive card on Home (this works on phones too). It shows:
  - total size, how many files and folders, and the average file size;
  - what kind of files you keep (PDFs, images, documents), by size and share;
  - every folder on Home by size, with a bar, plus the biggest folders anywhere;
  - the ten largest files, the smallest file and the one added last;
  - possible duplicates, empty folders, the deepest folder, and how much of your Drive Mappe uses.
  Tap a folder or file to open it.
- **Download a folder as a ZIP.** Use Download in an open folder, "Download as ZIP" in a folder's menu, or the download button beside each folder on the Stats page. You get the folder and everything inside it, with its subfolders, in one file. It works on iPhone and Android. Files are stored in the ZIP as they are, not compressed again, so a phone makes it quickly. Files come only through your own Mappe server.

### Changed
- **No duplicates on upload.** A file is skipped when the folder already has one with the same name and size, or when the same file is picked twice, even under two names. The message says how many were skipped. Scans are not checked, because they become new PDFs.

## [1.5.4] - 2026-12-11

### Fixed
Readable text across the app, checked on every main screen (home, folders, file viewer, Trash, Shares, the share sheet, Profile, Ask Mappe, menus, the account panel and the bottom bar on phones) in light and dark mode, against the 4.5:1 contrast minimum.
- **Folder tabs** on pinned folders pick dark or white text, whichever reads better on that colour. Teal, blue, coral and similar colours now get dark text (white was 3.7:1 or less).
- **Floating surfaces** (the top bar, menus and the account panel) and sheets are less see-through, so their text no longer fades when something busy scrolls behind them.
- **Dark mode:** secondary grey text is lighter (#b0b0b7), the red for Delete is lighter, and the date picker's blue header is darker so its white text reads.
- **The Trash count badge** had grey, faded text because of a style meant for something else. It is white on red again.
- **Profile tiles:** the "+ Add" text and icons on empty sections are readable in every colour (green was 2:1).
- **Ask Mappe:** "Sent, only when you ask" and the Groq "Q" badge are readable.
- The counts in the All, Starred and Important buttons are no longer faded.

## [1.5.3] - 2026-12-11

### Changed
- **How it works is now a drawn, animated diagram** in place of the text diagram in that section of the guide. It shows all six parts as cards (you, your Mappe website on Vercel, Google sign-in, Google Drive, the Neon database and GitHub) on a clean grid. Each of the five parts lights up the line it uses. It now shows correctly that uploads go from your browser straight to Drive. On a phone it rearranges from top to bottom. The text diagram for people reading the guide on GitHub is redrawn to match.
- **Landing page:** the folder's count goes from 12 to 13 files the moment the letter lands in it, with a small pop. With reduced motion it simply shows 13.

### Fixed
- **Guide tables:** short IDs such as S-1 no longer break across two lines, and long setting names wrap instead of making the page wider than a phone screen.
- **Readable links in dark mode.** Text links on the guide, setup, privacy and terms pages were below the 4.5:1 contrast minimum on the see-through dark cards. They use a lighter blue in dark mode now (#aecbff), at least 5.2:1 everywhere. Light mode is unchanged.
- The ✓ in the landing page's "Saved to Bank" message and the part counter under the guide's diagram are easier to read.

## [1.5.2] - 2026-12-11

### Added
- **"How it works, in one minute" is now an animation** at the top of that section of the guide. In five short parts, a letter or a signal travels between you, Vercel, Google Drive, Neon and GitHub while a caption says what happens. It loops while it is on screen and has a Pause button and a dot for each part. If your device is set to reduce motion, it starts paused and moves only when you pick a part.

## [1.5.1] - 2026-12-11

### Changed
- **The setup guide is now a page on your own site, at /guide.** "Read the setup guide" on the home page and "Open the full guide" on the setup page open it there, instead of sending you to GitHub. The page is built from the same guide file, so both always match. Its contents links jump to each section, and the "check that everything works" list has real tick boxes. Links to other project files, such as the changelog, still open on GitHub.

## [1.5.0] - 2026-12-11

### Changed
- **The setup page is now a guided walkthrough.** It shows one step at a time, with a progress bar and an icon for each step. Every click for Google sign-in is written out on the page, so the guide no longer has to be open beside it. Each step has Copy buttons for every value, including the Google scopes and website details, and Back and Next buttons.
- **Tick boxes that are remembered.** Each part of a step has a tick box. Ticked parts fold away, and ticks and the current step stay in this browser, so leaving for Vercel or Google and coming back loses nothing. Links to other sites open in a new tab.
- **Who may sign in** builds the ALLOWED_EMAILS value from the addresses you type, ready to copy. The address stays on the page.
- **Check my settings** on the last step reloads the page after a redeploy. Ask Mappe's optional keys are explained there too.

## [1.4.3] - 2026-12-11

### Fixed
- **Readable small text in light mode, across the app.** The shared grey, blue, orange and red were below the 4.5:1 contrast minimum on Mappe's light backgrounds. They are darker now (grey #5f5f66, blue #2a5bd0, orange #a8391a, red #c42a20); dark mode keeps its colours. Step numbers on the setup page are brighter in dark mode.
- **Setup page Copy buttons.** Screen readers now hear "… copied". If the browser blocks the clipboard, the page says so and selects the text to copy by hand, instead of doing nothing.
- **Setup page only says "set up" when it is.** A copy with a wrongly formatted ENCRYPTION_KEY or a too-short AUTH_SECRET used to show "This Mappe is set up" and fail later; it now shows the key step with a warning for each.

## [1.4.2] - 2026-12-11

### Fixed
- **Landing page accessibility (WCAG 2.2 AA audit).**
  - The "12 files · pinned" line on the hero's blue folder was faded to 4.4:1 contrast; it is now full white.
  - The "Generate the code again" button no longer has the arrow symbol read aloud as part of its name.

## [1.4.1] - 2026-12-11

### Fixed
- **Landing page, after a UI/UX review.**
  - Text on the blue share card is now easy to read (a deeper blue, no faded small text): it was below the 4.5:1 contrast minimum.
  - Every link in the top bar and footer is at least 44 px tall to tap.
  - The animations play three times and then rest on the "Saved to Bank" frame, instead of moving forever.
  - The headline and intro text show at once; only the picture beside them fades in.

## [1.4.0] - 2026-12-11

### Added
- **An animated landing page** at the home address, instead of going straight to the app. A bank letter drops into its folder, a share card can be switched between designs while its QR code builds itself from dots, and a dark section shows what an AI sees of a bank letter (numbers hidden). It links to Sign in, the setup guide and the code, works in light and dark mode and on phones, and stays still for people who turn off motion.
- **Setup page for a fresh copy** at `/setup`. It lists which steps are left (database, Google sign-in, two secret keys, who may sign in), shows the exact addresses to paste into Google with Copy buttons, and makes the two secret keys in the browser. It shows whether a setting is there, never its value, and once everything is set it only says "This Mappe is set up". The sign-in page of an unfinished copy links to it.

### Changed
- **The setup guide is rewritten for people who don't code.** Everything happens in the browser on free accounts: fork on GitHub, import into Vercel, add the Neon database from Vercel's Storage tab, connect Google click by click, then go live. New parts: keeping Mappe up to date with Sync fork and Instant Rollback, backups, your own domain, free limits, and a longer troubleshooting table. Commands for running on your own computer or server moved to a "For developers" part at the end.

## [1.3.1] - 2026-12-10

### Fixed
- **Online-banking logins stay private.** Before any text goes to an AI, Ask Mappe now also hides the value after labels like "Deutsche Bank ID", "Kundennummer", "Login-ID" or "Benutzername", even when it is only letters. The BIC and the bank's name stay.
- **Smart scan names the bank.** A bank letter now fills in the Bank field, read from the letter or from the BIC (Deutsche Bank, Sparkasse, Commerzbank, ING, N26 and others).

## [1.3.0] - 2026-12-10

### Added
- **Mappe's own date picker, in six looks.** The Issued and Expires fields open it instead of the browser's calendar. Pick a look under Account → Date picker, where each one is drawn live:
  - **Glass:** frosted, like the rest of Mappe.
  - **Minimal:** thin lines.
  - **Bold:** the chosen date, big.
  - **Paper:** a red tear-off desk calendar.
  - **Neon:** dark, with a glow.
  - **Wheel:** spin day, month and year.
- Tap the title to jump to months and years. Quick buttons set +1, +5 or +10 years for an expiry, or years ago for an issue date. Arrow keys, Page Up and Down, and Enter work too. On phones it opens as a bottom sheet.

## [1.2.0] - 2026-12-10

### Added
- **Card designs.** Every share card can have the look that fits why you share it. Pick one when you make the link, or change it later under Settings > Card design; the link and QR code stay the same.
  - **Documents**: the bank card, for IDs, contracts and letters.
  - **Work**: a white business card with your initials, your name in a serif, your role and one accent line. For job applications.
  - **Photos**: a postcard made of one of your own pictures. Visitors see the folder as a gallery.
  - **Travel**: a boarding pass with From and To, the cities, the trip dates and a tear-off stub for the QR code.
  - **Personal**: a bold colour, round shapes, a tilted polaroid and a heart. "For Anna" above the title.
  - **Minimal**: dark and monospace, with one dot of colour. For quick, private links.
- **A colour for every card.** Eight strong colours, six soft ones (for designs where the card itself is coloured) and any colour you like. Text turns dark on soft colours by itself.
- **Cover photos from the shared folder.** Photos, Travel and Personal can use a picture from the folder (or the shared photo itself). Drag to move it, pinch or scroll to zoom, or use the arrow keys and + or −. Visitors see the cover only after the PIN, and only while the photo is still in the shared folder.
- **The visitor's page follows the design**: calm paper and a serif name for Work, a gallery for Photos, the route for Travel, round and playful for Personal, dark for Minimal.
- **Save card** draws the same design as a PNG.

### Changed
- Cards made before 1.2.0 keep the bank-card look.

## [1.0.2] - 2026-12-10

### Fixed
- **German questions about your Profile.** "Was läuft dieses Jahr ab?" is answered in German, still from your Profile alone with nothing sent to an AI. A question that also asks what to do ("was muss ich tun", "verlängern", "mitbringen") goes to the Reader, as the English ones do.

## [1.0.1] - 2026-12-10

### Fixed
- **Ask Mappe answers in the language you ask in.** An English question gets an English answer even when your documents are in German. Official German words, like Aufenthaltstitel, are kept with their meaning.
- **The Planner stays on topic.** It searches only for words about your question, so a visa question no longer pulls in rental contracts or health insurance.

## [1.0.0] - 2026-12-10

### Added
- **Ask Mappe.** A sparkle button in the top bar opens a panel (full screen on a phone) where you ask about your own documents. A small team answers, and each step shows as it happens:
  - **Planner** (Groq) turns your question into search words in German and English. It sees only the question.
  - **Finder** (Mappe, no AI) searches the text of your read files and your Profile on your own server.
  - **Reader** (Gemini) answers from the few passages found, with numbered sources you can open.
- **Questions about expiry dates are answered from your Profile alone**, with nothing sent to an AI. This works in the demo too.
- **Reminders that wait for your tap.** When an answer has a deadline, Mappe offers a reminder. It is added only when you tap Add, and it shows on Home from its date with a Done button.
- **Explained**, a new tab in a file's Details:
  - the letter in plain English ("In short");
  - the dates and the amount, each marked whether it was found in the letter's own text;
  - what to do, and a reminder to add;
  - "Copy payment details", taken from the letter on your device;
  - "Ask about this letter".
- **What the AI sees**, under Account:
  - what is sent and what never is;
  - which helpers have a key;
  - switches for Ask Mappe, Show what was sent and Keep my questions;
  - today's count against the daily limit.

### Security
- Before any text goes to an AI, these are replaced with markers: ID and passport numbers, the lines at the bottom of an ID, IBANs, tax and insurance numbers, and other long numbers. Files, photos and scans are never sent.
- AI keys stay on the server. Each account has a daily limit, `ASK_DAILY_LIMIT` (250 by default).

## [0.9.1] - 2026-12-10

### Added
- **PDF reading screen.** A PDF you upload, or open with Details and "Read this PDF", opens beside its pages: thumbnails on the left, the page in the middle with what was found outlined (ID lines in blue, QR codes in green), and "Found in this PDF" on the right:
  - IDs with their check digits, and "Review and add to Profile".
  - QR codes with what kind they are, and "Show what it holds", which opens the scanner's checked result.
  - The full text, with Find. Scanned pages are read like photos, so their text is found too.
- **Attach a scan in a Profile form and it fills the form.** The scan is read on your device, its check digits are tested, and empty fields are filled. The form says whether the check digits match, which values it is not sure about, and if the document has expired. Nothing is saved until you tap Save.

## [0.9.0] - 2026-12-10

### Added
- **Drag to arrange, everywhere:** folders, files, pinned items, share cards, Profile sections and the items inside them (phones, emails, addresses, IDs and more). With a mouse, drag. On a phone, hold for a moment, then move; a hold without moving still opens the menu. With a keyboard, Alt and the arrow keys move the focused item. Your order is saved to your account, and Home gets a "Your order" sort.
- **Drop a folder anywhere on Home.** A panel shows what will be added; drop on a folder to put it inside. Folders keep their subfolders.
- **Ended share cards:** Shares now has Live and Ended groups. Turned off and expired cards can be deleted one by one (bin button, or swipe left on a phone) or all at once, with Undo. Only the card goes; your files stay.
- **QR scanner on a computer:** Camera and Picture or PDF tabs, a drop zone, and paste a screenshot with Ctrl V or ⌘ V. The result sits in a panel beside the picture.
- **PDFs are read on your device:** the QR scanner looks through the pages of a PDF (up to 20) for a code, and Smart scan reads PDFs you upload or open with Details: the text of text PDFs directly, and scanned pages like photos.

### Changed
- A calmer share form: Works for, Allow download and PIN are rows that open when you tap them, and your name and a note sit behind "Add your name or a note".

## [0.8.1] - 2026-12-10

### Fixed
- The QR scanner reads codes saved from the web: see-through backgrounds, codes with no white border and small codes. SVG pictures open too.
- A picked photo shows whole inside the corners, and the camera picture behind it is hidden.

## [0.8.0] - 2026-12-10

### Added
- **QR scanner**, from the + menu or the QR button at the top. The camera reads the code on your device, and Mappe says what it is before anything opens:
  - **Green** for a link of your own Mappe that is live: what it shares, who shared it, when it expires and whether it needs a PIN. Your own links say so, with a way to Shares.
  - **Red** for a Mappe link that is turned off, expired or paused, and for an address made to look like your Mappe, with the part that differs marked and a warning not to sign in there. Red results have no Open button.
  - Web links show the site name in large letters and warn when the address is not secure. Bank transfer codes (GiroCode) show the payee and IBAN, checked with its check digits; Mappe only copies them and never pays. Wi-Fi codes keep the password hidden until you tap Show. Text can be copied.
  - On a computer, or when the camera is blocked, read a code from a photo or screenshot. A torch button appears on phones that have one.

### Fixed
- A profile test used the UTC date and failed between midnight and 1 am in Germany.
- The full text in a file's Details now uses the app's mono font.

### Security
- `GET /api/shares/check` tells the scanner only what a link's own public page shows before its PIN. Whether downloads are on stays hidden while a PIN guards the link. Turned off, deleted and unknown links all answer the same "off". Checking never counts as a view.

## [0.7.0] - 2026-12-09

### Added
- **Smart scan.** When you add a photo or a camera scan, Mappe reads it on your device and offers what it finds for your Profile:
  - Passports, ID cards and residence permits from the machine-readable lines, German tax IDs, health insurance numbers and IBANs.
  - Every number is checked with its check digits. A letter misread as a digit (O and 0, I and 1, B and 8) is fixed only when exactly one reading passes the check. When two could, you pick.
  - Nothing goes into your Profile until you look it over and tap Add. Untick what you do not want, or edit it first. The scan is attached to the new card, and you can ask to be reminded before it expires.
  - Smart scan can be turned off in Account.
- **Details** on every file in the viewer: what went into your Profile from it, the other details found (name, date and place of birth, issuing authority) with Copy buttons, and the full text with Find. "Forget the text" removes the text and keeps the file. Photos that were never read have a "Read this photo" button.
- **Search finds files**, by name or by a word inside them, and opens the file where it is.

### Security
- The reader (PaddleOCR.js with PP-OCRv6 tiny models) runs entirely in the browser and is served by your own deployment. The photo is never sent anywhere to be read.
- The text read from a file is sealed with AES-256-GCM per file. Search opens it on the server for the signed-in owner only. In demo mode it is kept in memory only.
- The reader's Web Worker gets its own policy with `'unsafe-eval'` (its OpenCV and ONNX Runtime glue code needs it). The app's pages keep the strict policy, which now adds only `'wasm-unsafe-eval'` and `worker-src 'self' blob:`.

## [0.6.0] - 2026-12-09

### Added
- A Profile for your details, in its own tab (and the person button in the phone dock):
  - **Phones** from any country: tap a country (Germany, Bangladesh, Austria and the UK are one tap, 44 countries in all), type the number, and Mappe adds the dialling code and drops the first 0. Labels, a WhatsApp mark and one main number.
  - **IDs, insurance and bank** as cards in a wallet: passport, residence permit, tax ID, health and liability policies, IBAN and more. Numbers stay hidden until you tap the eye and hide again after 30 seconds. Copy with one tap.
  - **Education and work**, with dates.
  - Attach a scan or photo to any item. It is saved in your Drive in a folder for that section (photos become a compact PDF).
- Expiry reminders: documents with an expiry date show a reminder on Home and in Profile from 90 days before they run out, and in red once they have.
- Choose what your public profile card shows: the about line, a WhatsApp button, an Email button and your links. The number and address are never printed on the page: the buttons ask the server only when a visitor taps them, and only while the card is live.

### Changed
- The profile card's name, about line and links moved from Shares to Profile, next to the switches. Shares links there.
- Links on the card get "https://" added when it is missing, in demo mode too.

### Security
- Every profile item is sealed with AES-256-GCM as a whole before it is stored, so the database only knows which section an item belongs to. Hidden numbers are sent to the browser only when you tap the eye, through a same-site POST that is never cached.
- In demo mode, hidden numbers are kept in memory only and never written to the browser's storage, so they are gone after a reload.

## [0.5.2] - 2026-12-09

### Added
- A lock screen for links with a PIN: six dots and a round glass keypad, like a phone. A wrong PIN shakes the dots and clears them; the right one opens the lock and the page. The keyboard works too.
- A live countdown: visitors see exactly how long the link still works ("Link expires in 6d 23:59:12"), and the page switches to "Link expired" the moment time is up. The share sheet shows the same timer.
- A freeze screen: freezing a link now opens its own frosty screen with the card, what will happen and your message, and frozen cards get ice crystals, drifting flakes and a blurred QR. Unfreezing melts the frost away.

### Changed
- New PINs are exactly 6 digits (PINs set before still work).
- The share sheet is laid out like a card app: the card, round buttons for Copy link, Save card, Freeze and Settings, then tiles for the link, the time left and views, and one big Share link button. Settings moved to their own calm screen instead of being squeezed under the card.
- A new link's QR draws itself in: a light sweeps across the card, a scan line runs over the tile and the code grows from the centre.
- Visitor pages show titles without the file extension and no longer repeat the file name.
- Long titles on share cards fit themselves: the text gets smaller step by step and wraps onto two lines before anything is cut. Same on screen and in the downloaded PNG.
- A file's card title starts without the file extension ("Passport" instead of "Passport.pdf"). It can still be edited.

### Fixed
- The signed-in tests: the PIN check now matches the page wording, and the Trash test waits for Restore to finish before deleting. All five pass against a live copy.

## [0.5.1] - 2026-12-09

### Fixed
- Shared folder links failed to open on a real (signed-in) copy of Mappe: the page tried to run a browser-only date helper on the server. Demo mode was not affected.
- The signed-in tests now really check visits without a session; before, the "no session" check quietly reused the saved sign-in.

## [0.5.0] - 2026-12-09

### Added
- Share any file or folder as a link and a QR code: "Share link and QR…" in the file and folder menus. Visitors can view; downloading is off unless you turn it on.
- Share cards: every link comes as a bank-card style card in the folder's colour with its QR code. Download it as a PNG (85.6 x 54 mm at 300 DPI), copy the link, or use your phone's share menu.
- Freeze: pause a link and its QR at any time. Visitors see "This link is paused right now. Try again in a few hours." or your own message. Unfreeze and the same link and QR work again.
- Expiry (1 hour, 24 hours, 7 days, 30 days or never), an optional 4 to 6 digit PIN, and Turn off for good.
- Profile card: a public page with your name, a line about you and up to 12 links, like a digital business card, shared the same way.
- A Shares screen (top bar and dock) lists every card with its state and views, and holds the profile card editor.

### Security
- Visitors only ever see the public name you choose, never your email. Every page and file request checks the link again: frozen, expired, turned off, PIN, and that the file really is inside what was shared. A file or folder in the Trash (or inside a folder in the Trash) stops working for visitors at once.
- PINs are stored as PBKDF2 hashes; five wrong tries lock the link for 15 minutes. Shared pages are never indexed by search engines.

## [0.4.1] - 2026-12-09

### Added
- Empty Trash has its own animation: every item is pulled into one stack, crumpled into a paper ball and dropped into the bin, which counts down to zero.
- End-to-end tests with Playwright: `npm test` runs the whole app in demo mode (also on every pull request), `npm run test:login` and `npm run test:drive` check a signed-in copy against your real Google Drive. See [docs/TESTING.md](docs/TESTING.md).

- GitHub checks on every pull request: types, lint and the demo tests, plus a [Trivy](https://github.com/aquasecurity/trivy) scan for vulnerable packages and leaked secrets (also every Monday).

### Fixed
- A folder or file menu no longer closes by itself when it is opened right as the page finishes scrolling.

## [0.4.0] - 2026-12-09

### Added
- Select many files at once: long-press or right-click a file and choose Select, then tick more. Select all, Cmd/Ctrl-click and Shift-click work too, and Cmd/Ctrl+A selects everything in the folder.
- A bar at the bottom while selecting: Move, Download and Move to Trash for all of them in one go.
- Trash: deleted files and folders wait there for 30 days. Restore them, delete them for good to free the space in Google Drive, or empty the whole Trash. The Trash shows how many items it holds in the dock and the top bar.
- A delete animation made for Mappe: the cards arc into a glass bin that rises from the bottom, the lid closes and the bin shows how many went in. Deleting for good runs the cards through a shredder; restored items float away.
- Any kind of file can be uploaded now, up to 1 GB each: text, CSV, Word, ZIP, video, audio and more.
- The viewer plays videos and audio, shows text files, and shows CSV files as a table. Other files get a Download and an Open in Google Drive button.

### Changed
- Deleting a file from the viewer closes the viewer, instead of jumping to the next file.
- Deleting moves files and folders to the Trash; the toast says so and Undo still works.
- The Shares placeholder in the dock is replaced by the Trash.

### Security
- Only safe types are shown inline (PDF, common images, video, audio). Text files are sent as plain text. Everything else is always a download.
- Deleting for good only works on items already in the Trash.

## [0.3.0] - 2026-12-08

### Added
- Open a folder: tap it to see what is inside, with a path at the top (Home / Residence / 2026). Back, reload and links keep you in the folder.
- Folders inside folders. Create them from the folder screen or the + menu.
- Files show as page previews with name, size and date.
- Full-screen viewer for PDFs and photos. Arrow keys or a swipe move between files. Download, open in Google Drive, rename, move and delete from the viewer or a long-press.
- Upload a whole folder, subfolders included. Drop it anywhere or choose Folder in the + menu. Uploading the same folder again adds to it instead of making a copy.
- A + button on phones opens one menu for Files, Photos, Scan, Folder and New folder.

### Changed
- Uploads no longer go to whichever folder happened to be selected. Inside a folder they go there; on the home screen Mappe asks which folder.
- Tap opens a folder, double-tap still renames. Enter opens the selected folder, F2 renames.
- Files that are not PDFs or images are skipped with a note, instead of counted as failed. (Since 0.4.0 every type is accepted.)

### Security
- File content and previews stream through Mappe after a session check; Drive ids never reach the browser.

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

[Unreleased]: https://github.com/sahidmustakim/mymappe/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/sahidmustakim/mymappe/compare/v1.0.2...v1.2.0
[0.2.0]: https://github.com/sahidmustakim/mymappe/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/sahidmustakim/mymappe/releases/tag/v0.1.0
