"use client";

import { useRef, useState, useSyncExternalStore } from "react";

export type SetupState = {
  database: boolean;
  google: boolean;
  authSecret: boolean;
  authSecretSet: boolean;
  encryptionKey: boolean;
  encryptionKeySet: boolean;
  allowed: number;
};

const GUIDE = "https://github.com/sahidmustakim/mymappe/blob/main/docs/SETUP.md";

/** 32 random bytes from this browser, as base64. Made here, never sent anywhere. */
function newKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b));
}

/** Selects the text of an element, so it can be copied by hand when the clipboard is blocked. */
function selectText(el: HTMLElement | null) {
  if (!el) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

function Value({ name, value }: { name: string; value: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const codeRef = useRef<HTMLElement>(null);
  return (
    <div className="su-val">
      <span className="su-name">{name}</span>
      <code ref={codeRef}>{value}</code>
      <button
        type="button"
        className="su-copy"
        aria-label={`Copy ${name}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setState("copied");
            setTimeout(() => setState("idle"), 1600);
          } catch {
            selectText(codeRef.current);
            setState("failed");
          }
        }}
      >
        {state === "copied" ? "Copied" : "Copy"}
      </button>
      {state === "failed" && <p className="su-copyfail">Couldn&apos;t copy here. The text is selected: press Ctrl+C or ⌘C to copy it.</p>}
      <span className="sr-only" role="status">
        {state === "copied" ? `${name} copied` : state === "failed" ? `Couldn't copy ${name}. The text is selected.` : ""}
      </span>
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <li className={`su-step${done ? " done" : ""}`}>
      <span className="su-dot" aria-hidden="true">{done ? "✓" : n}</span>
      <div>
        <h2>
          {title} <span className="su-state">{done ? "Done" : "To do"}</span>
        </h2>
        {!done && children}
      </div>
    </li>
  );
}

export default function SetupSteps({ state }: { state: SetupState }) {
  // This site's own address, read in the browser (empty while the page is drawn on the server).
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const [keys, setKeys] = useState<{ auth: string; enc: string } | null>(null);
  const keysDone = state.authSecret && state.encryptionKey;
  const left = [state.database, state.google, keysDone, state.allowed > 0].filter((d) => !d).length;

  return (
    <main className="setup">
      <header>
        <p className="su-kicker">Your own Mappe</p>
        <h1>Finish setting up</h1>
        <p>
          This copy runs as a demo until these steps are done. {left === 1 ? "One step is" : `${left} steps are`} left. Each one is a few clicks in a
          website; you do not need to install anything.
        </p>
        <p className="su-links">
          <a href={GUIDE} target="_blank" rel="noreferrer">Open the full guide</a> · <a href="/app">Try the demo</a>
        </p>
      </header>

      <ol>
        <Step n={1} title="Add the free database" done={state.database}>
          <p>In Vercel, open this project, then:</p>
          <p className="su-path">Storage › Create Database › Neon › Free › Create › Connect</p>
          <p>Pick the region closest to you (Frankfurt for Germany). Vercel adds the database address for you.</p>
        </Step>

        <Step n={2} title="Connect Google sign-in" done={state.google}>
          <p>Create a free Google project (the guide shows every click). When Google asks for addresses, paste these:</p>
          {origin && (
            <>
              <Value name="Authorized JavaScript origin" value={origin} />
              <Value name="Authorized redirect URI" value={`${origin}/api/auth/callback/google`} />
            </>
          )}
          <p>Google then gives you a Client ID and a Client secret. Add them in Vercel as</p>
          <p className="su-path">AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET</p>
        </Step>

        <Step n={3} title="Add two secret keys" done={keysDone}>
          <p>
            Mappe needs two long random keys: one locks your sign-in, one encrypts your private details. They are made here, in your
            browser, and never sent anywhere.
          </p>
          {state.authSecretSet && !state.authSecret && (
            <p className="su-warn">AUTH_SECRET is there but too short. Replace it with a new one from below.</p>
          )}
          {state.encryptionKeySet && !state.encryptionKey && (
            <p className="su-warn">ENCRYPTION_KEY is there but has the wrong format. Replace it with a new one from below.</p>
          )}
          {keys ? (
            <>
              <Value name="AUTH_SECRET" value={keys.auth} />
              <Value name="ENCRYPTION_KEY" value={keys.enc} />
              <p className="su-warn">
                Save ENCRYPTION_KEY in your password manager too. Without it, Mappe cannot open your Profile details later. Leave this page
                and the keys are gone.
              </p>
            </>
          ) : (
            <button type="button" className="g" onClick={() => setKeys({ auth: newKey(), enc: newKey() })}>
              Make my two keys
            </button>
          )}
          <p>In Vercel, add each one under Settings › Environment Variables, and tick Sensitive.</p>
        </Step>

        <Step n={4} title="Say who may sign in" done={state.allowed > 0}>
          <p>Add one more setting with the Google account whose Drive will hold your files:</p>
          <p className="su-path">ALLOWED_EMAILS = you@gmail.com</p>
          <p>For more people, separate the addresses with commas. Anyone else is turned away.</p>
        </Step>

        <Step n={5} title="Redeploy" done={false}>
          <p>Settings only take effect after a new deploy. In Vercel:</p>
          <p className="su-path">Deployments › the newest one › ⋯ › Redeploy</p>
          <p>Then open this page again. When it says “This Mappe is set up”, sign in.</p>
        </Step>
      </ol>
    </main>
  );
}
