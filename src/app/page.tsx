import type { Metadata } from "next";
import CardDemo from "@/components/landing/CardDemo";

export const metadata: Metadata = { title: { absolute: "Mappe · Every letter, in its folder" } };

const GUIDE = "/guide";
const CODE = "https://github.com/sahidmustakim/mymappe";

const STEPS = [
  { title: "Snap or drop it in", text: "Photograph a letter with your phone, or drag in PDFs and whole folders. Scans become small, sharp PDFs." },
  { title: "It lands in the right folder", text: "Straight into your own Google Drive. Smart scan reads IDs, tax numbers and IBANs on your phone and checks their check digits." },
  { title: "Find it, share it, be reminded", text: "Search inside every letter. Share a card with a PIN and an end date. Hear about expiring documents 90 days early." },
];

const FEATURES = [
  { color: "#3d7bfa", title: "Smart scan", text: "Reads passports, residence permits, tax IDs and bank letters on your device, then fills your Profile after you look it over." },
  { color: "#e2532c", title: "Expiry reminders", text: "Your Aufenthaltstitel, passport and health card, each with a quiet heads-up months before it runs out." },
  { color: "#1f9d55", title: "QR scanner", text: "Green for your own live links, red for turned off ones and look-alikes. Nothing opens by itself." },
  { color: "#f0a818", title: "Ask Mappe", text: "“When does my residence permit end?” Answers from your own documents, with the source, and your numbers hidden." },
  { color: "#8b5cf6", title: "Profile card", text: "Your phones, links and socials on one card with a QR, like a link page you control." },
  { color: "#64748b", title: "Trash and undo", text: "Deleted files wait 30 days. Every move can be undone." },
];

function Logo() {
  return (
    <svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true">
      <path d="M2 5a3 3 0 0 1 3-3h7l3 3h10a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="#3d7bfa" />
      <path d="M2 10h26v11a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="#6f9cff" />
    </svg>
  );
}

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <a href="#top" className="lp-brand">
          <Logo />
          Mappe
        </a>
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#private">Privacy</a>
          <a href="#own">Get your own</a>
          <a href="/signin" className="lp-btn">Sign in</a>
        </nav>
      </header>

      <main>
        <section id="top" className="lp-hero">
          <div className="lp-copy">
            <p className="lp-kicker">Your documents, in your own Drive</p>
            <h1>
              Every letter,
              <br />
              in its folder.
            </h1>
            <p className="lp-lead">
              Snap a letter from the bank, the Ausländerbehörde or your insurance. Mappe files it in your own Google Drive, reads the numbers
              that matter on your phone, and lets you share any of it as a card that expires when you say.
            </p>
            <div className="lp-actions">
              <a href="/signin" className="lp-btn big">Sign in with Google</a>
              <a href="#own" className="lp-btn big ghost">Get your own, free</a>
            </div>
            <p className="lp-small">Open source · No ads, no tracking · Files never leave your Drive</p>
          </div>

          <div className="lp-stage lp-rise" aria-hidden="true">
            <div className="lp-letter">
              <b>Bank letter</b>
              <i style={{ width: "70%" }} />
              <i style={{ width: "90%" }} />
              <i style={{ width: "55%" }} />
              <i className="hl" style={{ width: "80%" }} />
              <i className="hl" style={{ width: "62%" }} />
              <i style={{ width: "85%" }} />
              <i style={{ width: "40%" }} />
            </div>
            <div className="lp-stack">
              <div className="lp-back y" />
              <div className="lp-back o" />
              <div className="lp-front">
                <div className="lp-tab" />
                <div className="lp-body">
                  <strong>Bank</strong>
                  <span className="lp-count">
                    {/* The count goes up the moment the letter lands in the folder. */}
                    <span className="was" aria-hidden="true">12 files · pinned</span>
                    <span className="now">13 files · pinned</span>
                  </span>
                </div>
              </div>
            </div>
            <div className="lp-toast">
              <span>✓</span>Saved to Bank · IBAN checked, ready for Profile
            </div>
          </div>
        </section>

        <section id="how" className="lp-band">
          <div className="lp-wrap">
            <div className="lp-head">
              <p className="lp-kicker">How it works</p>
              <h2>Three steps. Then it just keeps up.</h2>
            </div>
            <ol className="lp-grid3 lp-steps">
              {STEPS.map((s, i) => (
                <li key={s.title} className="lp-tile">
                  <span className="lp-num">{i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-sec">
          <div className="lp-wrap">
            <CardDemo />
          </div>
        </section>

        <section className="lp-band">
          <div className="lp-wrap">
            <h2 className="lp-h2wide">Made for life in Germany, where everything comes on paper.</h2>
            <ul className="lp-grid3">
              {FEATURES.map((f) => (
                <li key={f.title} className="lp-tile">
                  <span className="lp-swatch" style={{ background: f.color }} aria-hidden="true" />
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="private" className="lp-dark">
          <div className="lp-wrap lp-split">
            <div className="lp-copy">
              <p className="lp-kicker">Private by design</p>
              <h2>Your Drive. Your keys. Nobody else&apos;s server.</h2>
              <p>
                Every Mappe is a private copy that its owner runs. Files stay in your Google Drive, and Mappe can only see the ones it put
                there. Your IDs and IBANs are encrypted, photos are read on your phone, and when Ask Mappe uses AI, your numbers are hidden
                first.
              </p>
            </div>
            <figure className="lp-mask">
              <div>Kontonummer <mark>[number hidden]</mark></div>
              <div>IBAN <mark>[IBAN hidden]</mark></div>
              <div>BIC <em>stays, it is public</em></div>
              <div>Online-banking ID <mark>[login hidden]</mark></div>
              <figcaption>What an AI sees of a bank letter. The real numbers never leave.</figcaption>
            </figure>
          </div>
        </section>

        <section id="own" className="lp-own">
          <h2>Get your own Mappe.</h2>
          <p>
            Free, about 45 minutes, and no coding. Everything happens in your browser, on free accounts. A setup page checks each step for
            you and makes your secret keys.
          </p>
          <div className="lp-actions center">
            <a href={GUIDE} className="lp-btn big">Read the setup guide</a>
            <a href={CODE} className="lp-btn big ghost" target="_blank" rel="noreferrer">See the code</a>
          </div>
          <ul className="lp-chips">
            <li>Free</li>
            <li>No coding</li>
            <li>About 45 minutes</li>
            <li>Your own Google Drive</li>
          </ul>
        </section>
      </main>

      <footer className="lp-foot">
        <span>Mappe · open source, MIT licence</span>
        <span>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href={CODE} target="_blank" rel="noreferrer">GitHub</a>
        </span>
      </footer>
    </div>
  );
}
