"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";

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
const VERCEL = "https://vercel.com/dashboard";
const SCOPES =
  "openid, https://www.googleapis.com/auth/userinfo.email, https://www.googleapis.com/auth/userinfo.profile, https://www.googleapis.com/auth/drive.file";

/* ---------- Ticks, kept in this browser so leaving for Vercel or Google loses nothing ---------- */

const STORE = "mappe-setup";
const EVENT = "mappe-setup-change";
type Saved = { ticks?: string[]; step?: number };

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}
function readRaw(): string {
  try {
    return localStorage.getItem(STORE) ?? "{}";
  } catch {
    return "{}";
  }
}
function save(next: Saved) {
  try {
    localStorage.setItem(STORE, JSON.stringify(next));
  } catch {
    /* private mode: ticks just last for this visit */
  }
  window.dispatchEvent(new Event(EVENT));
}

/* ---------- Small pieces ---------- */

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

/** A link that opens another site in a new tab, so this page and its ticks stay open. */
function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="su-out" href={href} target="_blank" rel="noreferrer">
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** A menu path to click through, for example Settings › Environment Variables. */
function Path({ children }: { children: React.ReactNode }) {
  return <span className="su-path">{children}</span>;
}

/** One simple line icon per step, so each step is easy to recognise. */
const ICONS: Record<string, React.ReactNode> = {
  db: (
    <>
      <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
      <path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13" />
      <path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
    </>
  ),
  google: (
    <>
      <rect x="4" y="10.5" width="16" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.5" />
    </>
  ),
  keys: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l8-8M16 7l2.5 2.5M14 9l2 2" />
    </>
  ),
  who: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.2c2.8.3 5 2.6 5 5.8" />
    </>
  ),
  go: (
    <>
      <path d="M12 3c3.5 2 5.5 5.5 5.5 10l-2.5 3h-6l-2.5-3C6.5 8.5 8.5 5 12 3z" />
      <circle cx="12" cy="10" r="1.8" />
      <path d="M9.5 19.5L12 21l2.5-1.5M6.5 13L4 16l3 1M17.5 13l2.5 3-3 1" />
    </>
  ),
};

function StepIcon({ id }: { id: string }) {
  return (
    <svg className="su-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[id]}
    </svg>
  );
}

type Task = { title: string; body: React.ReactNode };
type StepDef = { id: string; title: string; time: string; why: string; done: boolean; tasks: Task[]; extra?: React.ReactNode };

function TaskItem({ id, task, ticked, onTick }: { id: string; task: Task; ticked: boolean; onTick: (on: boolean) => void }) {
  return (
    <li className={`su-task${ticked ? " ticked" : ""}`}>
      <label className="su-tick">
        <input type="checkbox" checked={ticked} onChange={(e) => onTick(e.target.checked)} aria-describedby={ticked ? undefined : `${id}-b`} />
        <i aria-hidden="true" />
        <span>{task.title}</span>
      </label>
      {!ticked && (
        <div className="su-body" id={`${id}-b`}>
          {task.body}
        </div>
      )}
    </li>
  );
}

/* ---------- The page ---------- */

export default function SetupSteps({ state }: { state: SetupState }) {
  // This site's own address, read in the browser (empty while the page is drawn on the server).
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const host = origin ? new URL(origin).host : "";
  const raw = useSyncExternalStore(subscribe, readRaw, () => "{}");
  const saved = useMemo<Saved>(() => {
    try {
      return JSON.parse(raw) as Saved;
    } catch {
      return {};
    }
  }, [raw]);
  const ticks = useMemo(() => new Set(saved.ticks ?? []), [saved]);

  const [keys, setKeys] = useState<{ auth: string; enc: string } | null>(null);
  const [emails, setEmails] = useState("");
  const headRef = useRef<HTMLHeadingElement>(null);

  const keysDone = state.authSecret && state.encryptionKey;
  const allowedValue = emails.trim() ? emails.split(",").map((s) => s.trim()).filter(Boolean).join(", ") : "you@gmail.com";

  const steps: StepDef[] = [
    {
      id: "db",
      title: "Add the free database",
      time: "about 2 minutes",
      why: "Mappe keeps its folder list and Profile details in a small free database. Your files themselves stay in your Google Drive.",
      done: state.database,
      tasks: [
        {
          title: "Create the database in Vercel",
          body: (
            <>
              <p>
                <Out href={VERCEL}>Open Vercel</Out>, click your Mappe project, then:
              </p>
              <Path>Storage › Create Database › Neon › Continue</Path>
              <p>Pick the region closest to you (Frankfurt for Germany) and the Free plan. Click Continue, then Create.</p>
            </>
          ),
        },
        {
          title: "Connect it to Mappe",
          body: (
            <>
              <p>On the Connect Project screen, choose your Mappe project, keep every box ticked, and set the prefix to</p>
              <Value name="Prefix" value="DATABASE" />
              <p>Click Connect. Vercel adds the database address by itself.</p>
            </>
          ),
        },
      ],
    },
    {
      id: "google",
      title: "Connect Google sign-in",
      time: "about 15 minutes",
      why: "This lets you sign in with Google and lets Mappe save files in your Drive. It is the longest step because Google asks many questions, but you only do it once. Use your normal Google account.",
      done: state.google,
      tasks: [
        {
          title: "Create a Google project",
          body: (
            <>
              <p>
                <Out href="https://console.cloud.google.com/projectcreate">Open Google Cloud</Out>. If Google asks, accept the terms. Name the project
              </p>
              <Value name="Project name" value="Mappe" />
              <p>Leave Location as No organization, click Create and wait a few seconds.</p>
            </>
          ),
        },
        {
          title: "Turn on Google Drive",
          body: (
            <p>
              <Out href="https://console.cloud.google.com/apis/library/drive.googleapis.com">Open the Google Drive API page</Out>. Check that it says Mappe
              at the top, then click Enable.
            </p>
          ),
        },
        {
          title: "Fill in the sign-in screen",
          body: (
            <>
              <p>
                <Out href="https://console.cloud.google.com/auth/overview">Open Google Auth Platform</Out> and click Get started. Click Next after each
                part:
              </p>
              <ul className="su-list">
                <li>
                  App name: <b>Mappe</b>
                </li>
                <li>User support email: your email</li>
                <li>
                  Audience: <b>External</b>
                </li>
                <li>Contact information: your email</li>
              </ul>
              <p>Tick the box to agree, click Continue, then Create.</p>
            </>
          ),
        },
        {
          title: "Say what Mappe may open",
          body: (
            <>
              <p>In the left menu:</p>
              <Path>Data Access › Add or remove scopes</Path>
              <p>Scroll down to Manually add scopes and paste:</p>
              <Value name="Scopes" value={SCOPES} />
              <p>
                Click Add to table, then Update, then Save. You should see four items. <b>drive.file</b> means Mappe can only open files it made
                itself.
              </p>
            </>
          ),
        },
        {
          title: "Add your website's details",
          body: (
            <>
              <p>In the left menu, click Branding and paste these:</p>
              {origin && (
                <>
                  <Value name="Application home page" value={origin} />
                  <Value name="Application privacy policy link" value={`${origin}/privacy`} />
                  <Value name="Application terms of service link" value={`${origin}/terms`} />
                  <Value name="Authorized domain" value={host} />
                </>
              )}
              <p>
                Click Save. <b>Do not upload a logo</b>: a logo makes Google ask for a review, which takes weeks.
              </p>
            </>
          ),
        },
        {
          title: "Make it permanent",
          body: (
            <>
              <p>In the left menu:</p>
              <Path>Audience › Publish app › Confirm</Path>
              <p>It should now say In production. Without this, Google signs you out of Drive every 7 days.</p>
            </>
          ),
        },
        {
          title: "Get your two Google codes",
          body: (
            <>
              <p>In the left menu:</p>
              <Path>Clients › Create client</Path>
              <p>
                Choose Web application and name it <b>Mappe web</b>. Click Add URI in each box and paste:
              </p>
              {origin && (
                <>
                  <Value name="Authorized JavaScript origin" value={origin} />
                  <Value name="Authorized redirect URI" value={`${origin}/api/auth/callback/google`} />
                </>
              )}
              <p>
                Click Create. Google shows a <b>Client ID</b> and a <b>Client secret</b>. Copy both now: the secret is shown only once.
              </p>
            </>
          ),
        },
        {
          title: "Put the codes into Vercel",
          body: (
            <>
              <p>
                <Out href={VERCEL}>Open Vercel</Out>, click your project, then:
              </p>
              <Path>Settings › Environment Variables</Path>
              <p>Add two, clicking Save after each:</p>
              <Value name="Key for the Client ID" value="AUTH_GOOGLE_ID" />
              <Value name="Key for the Client secret" value="AUTH_GOOGLE_SECRET" />
              <p>Tick Sensitive for the secret.</p>
            </>
          ),
        },
      ],
    },
    {
      id: "keys",
      title: "Add two secret keys",
      time: "about 2 minutes",
      why: "One key locks your sign-in, the other encrypts your private details before they are saved. They are made right here in your browser and never sent anywhere.",
      done: keysDone,
      tasks: [
        {
          title: "Make the keys",
          body: (
            <>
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
                  <p className="su-warn">These disappear when you leave or reload this page, so add them to Vercel now.</p>
                </>
              ) : (
                <button type="button" className="g" onClick={() => setKeys({ auth: newKey(), enc: newKey() })}>
                  Make my two keys
                </button>
              )}
            </>
          ),
        },
        {
          title: "Add them to Vercel",
          body: (
            <>
              <p>
                <Out href={VERCEL}>Open Vercel</Out>, click your project, then:
              </p>
              <Path>Settings › Environment Variables</Path>
              <p>Add both keys with the names above as the Key, and tick Sensitive for each.</p>
            </>
          ),
        },
        {
          title: "Save ENCRYPTION_KEY somewhere safe",
          body: (
            <p>
              Put it in your password manager, or write it down. If it is ever lost, Mappe cannot open your Profile details again. Your files in
              Drive are never affected.
            </p>
          ),
        },
      ],
    },
    {
      id: "who",
      title: "Say who may sign in",
      time: "about 1 minute",
      why: "Only the Google accounts you list here can open your Mappe. Everyone else is turned away.",
      done: state.allowed > 0,
      tasks: [
        {
          title: "Write the Gmail address",
          body: (
            <>
              <label className="su-field">
                <span>Gmail address whose Drive will hold your files</span>
                <input type="email" inputMode="email" autoComplete="off" placeholder="you@gmail.com" value={emails} onChange={(e) => setEmails(e.target.value)} />
              </label>
              <p className="su-hint">For more people, separate the addresses with commas. This stays on this page.</p>
            </>
          ),
        },
        {
          title: "Add it to Vercel",
          body: (
            <>
              <p>
                In <Out href={VERCEL}>Vercel</Out>, under Settings › Environment Variables, add:
              </p>
              <Value name="Key" value="ALLOWED_EMAILS" />
              <Value name="Value" value={allowedValue} />
            </>
          ),
        },
      ],
    },
    {
      id: "go",
      title: "Redeploy and sign in",
      time: "about 3 minutes",
      why: "Vercel only reads new settings after a fresh start. After that, this page checks everything for you.",
      done: false,
      tasks: [
        {
          title: "Redeploy",
          body: (
            <>
              <p>
                In <Out href={VERCEL}>Vercel</Out>, open your project, then:
              </p>
              <Path>Deployments › ⋯ next to the newest one › Redeploy › Redeploy</Path>
              <p>Wait about two minutes until it says Ready.</p>
            </>
          ),
        },
        {
          title: "Check this page again",
          body: (
            <>
              <p>When the redeploy is ready, click the button. If everything is right, this page changes to “This Mappe is set up”.</p>
              <button type="button" className="g" onClick={() => window.location.reload()}>
                Check my settings
              </button>
            </>
          ),
        },
      ],
      extra: (
        <details className="su-more">
          <summary>Optional: turn on Ask Mappe</summary>
          <p>Ask Mappe answers questions about your documents. It uses two free AI services.</p>
          <ol>
            <li>
              <Out href="https://aistudio.google.com/apikey">Get a Gemini key</Out>: sign in and click Create API key.
            </li>
            <li>
              <Out href="https://console.groq.com/keys">Get a Groq key</Out> (optional): click Create API Key. Then, in Groq, open Settings › Data
              Controls and turn on Zero Data Retention.
            </li>
            <li>
              In Vercel, add them as <b>GEMINI_API_KEY</b> and <b>GROQ_API_KEY</b>, tick Sensitive, and redeploy.
            </li>
          </ol>
        </details>
      ),
    },
  ];

  const stepDone = (s: StepDef) => s.done || s.tasks.every((_, i) => ticks.has(`${s.id}:${i}`));
  const firstOpen = Math.max(0, steps.findIndex((s) => !s.done));
  const active = saved.step !== undefined && saved.step >= 0 && saved.step < steps.length ? saved.step : firstOpen;
  const doneCount = steps.filter(stepDone).length;
  const s = steps[active];

  const go = (i: number) => {
    save({ ...saved, step: i });
    // Move focus to the new step's title, so keyboard and screen-reader users land at its start.
    requestAnimationFrame(() => {
      headRef.current?.focus({ preventScroll: true });
      headRef.current?.closest(".su-panel")?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  };
  const tick = (id: string, on: boolean) => {
    const next = new Set(ticks);
    if (on) next.add(id);
    else next.delete(id);
    save({ ...saved, ticks: [...next] });
  };

  return (
    <main className="setup">
      <header>
        <p className="su-kicker">Your own Mappe</p>
        <h1>Finish setting up</h1>
        <p>
          Your Mappe is online, but it runs as a demo until these five steps are done. Each one happens on a website: you do not need to install
          anything. Tick things off as you go. Your ticks stay in this browser, so you can stop and come back.
        </p>
        <div className="su-progress">
          <span id="su-progress-label">
            {doneCount} of {steps.length} steps done
          </span>
          <progress max={steps.length} value={doneCount} aria-labelledby="su-progress-label" />
        </div>
      </header>

      <nav aria-label="Setup steps">
        <ol className="su-nav">
          {steps.map((st, i) => {
            const d = stepDone(st);
            return (
              <li key={st.id}>
                <button type="button" className={`${i === active ? "on" : ""}${d ? " done" : ""}`} aria-current={i === active ? "step" : undefined} onClick={() => go(i)}>
                  <span className="su-dot" aria-hidden="true">
                    {d ? "✓" : i + 1}
                  </span>
                  <StepIcon id={st.id} />
                  <span className="su-navt">{st.title}</span>
                  <span className="sr-only">{d ? ", done" : ", to do"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="su-panel" aria-labelledby="su-step-title">
        <div className="su-head">
          <span className="su-iconbox">
            <StepIcon id={s.id} />
          </span>
          <div>
            <p className="su-meta">
              Step {active + 1} of {steps.length} · {s.time}
            </p>
            <h2 id="su-step-title" ref={headRef} tabIndex={-1}>
              {s.title}
            </h2>
          </div>
        </div>
        <p className="su-why">{s.why}</p>
        {s.done && <p className="su-ok">Mappe can already see this setting. Nothing to do here.</p>}
        {!s.done && (
          <ol className="su-tasks">
            {s.tasks.map((t, i) => {
              const id = `${s.id}:${i}`;
              return <TaskItem key={id} id={`su-${s.id}-${i}`} task={t} ticked={ticks.has(id)} onTick={(on) => tick(id, on)} />;
            })}
          </ol>
        )}
        {s.extra}
        <div className="su-move">
          {active > 0 ? (
            <button type="button" className="su-back" onClick={() => go(active - 1)}>
              ← Back
            </button>
          ) : (
            <span />
          )}
          {active < steps.length - 1 && (
            <button type="button" className="g su-next" onClick={() => go(active + 1)}>
              Next: {steps[active + 1].title} →
            </button>
          )}
        </div>
      </section>

      <p className="su-links">
        Stuck? <a href={GUIDE} target="_blank" rel="noreferrer">Open the full guide</a> · <a href="/app">Try the demo</a>
      </p>
    </main>
  );
}
