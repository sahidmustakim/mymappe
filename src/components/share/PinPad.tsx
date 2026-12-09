"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type PinResult = "ok" | "wrong" | "locked" | "gone" | "error";
const LEN = 6;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"] as const;

/**
 * The lock screen for a link with a PIN: six dots and a round glass keypad, like a phone's lock screen.
 * Wrong: the dots shake and clear. Right: they turn green one by one, the lock opens and the page opens.
 * Nothing about the PIN is ever shown or hinted at.
 */
export default function PinPad({
  title,
  owner,
  action,
  check,
  onOpen,
  initial,
}: {
  title: string;
  owner: string | null;
  /** Where to post the PIN (the real server). */
  action?: string;
  /** Or a check function (demo mode). */
  check?: (pin: string) => Promise<PinResult>;
  onOpen?: () => void;
  initial?: "wrong" | "locked";
}) {
  const [pin, setPin] = useState("");
  const [phase, setPhase] = useState<"idle" | "checking" | "wrong" | "open">("idle");
  const [note, setNote] = useState<string | null>(initial === "locked" ? LOCKED : initial === "wrong" ? WRONG : null);
  const [locked, setLocked] = useState(initial === "locked");
  const busy = useRef(false);

  const submit = useCallback(
    async (value: string) => {
      if (busy.current) return;
      busy.current = true;
      setPhase("checking");
      let r: PinResult = "error";
      try {
        if (check) r = await check(value);
        else if (action) {
          const res = await fetch(action, { method: "POST", headers: { accept: "application/json" }, body: new URLSearchParams({ pin: value }), credentials: "same-origin" });
          r = ((await res.json().catch(() => null)) as { result?: PinResult } | null)?.result ?? "error";
        }
      } catch {
        r = "error";
      }
      if (r === "ok") {
        setPhase("open");
        setNote(null);
        window.setTimeout(() => (onOpen ? onOpen() : window.location.reload()), 900);
        return;
      }
      if (r === "gone") return window.location.reload();
      navigator.vibrate?.([60, 40, 60]);
      setPhase("wrong");
      setNote(r === "locked" ? LOCKED : r === "error" ? "Something went wrong. Try again." : WRONG);
      if (r === "locked") setLocked(true);
      window.setTimeout(() => {
        setPin("");
        setPhase("idle");
        busy.current = false;
      }, 520);
    },
    [action, check, onOpen],
  );

  const press = useCallback(
    (k: string) => {
      if (locked || busy.current) return;
      if (k === "del") return setPin(pin.slice(0, -1));
      if (pin.length >= LEN) return;
      const next = pin + k;
      setPin(next);
      if (next.length === LEN) void submit(next);
    },
    [locked, submit, pin],
  );

  // A computer keyboard works too: digits, Backspace, and Enter for older 4 or 5 digit PINs.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
      else if (e.key === "Enter" && pin.length >= 4 && pin.length < LEN && !busy.current) void submit(pin);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [press, submit, pin]);

  return (
    <section className={`pcard glass lockcard ${phase}`} aria-label="Enter the PIN">
      <span className={`lockic${phase === "open" ? " open" : ""}`} aria-hidden>
        <svg viewBox="0 0 32 32" width="34" height="34">
          <path className="shackle" d="M10 14v-4a6 6 0 0 1 12 0v4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="6.5" y="13.5" width="19" height="14" rx="4" fill="currentColor" />
          <circle cx="16" cy="20.5" r="2" fill="var(--keyhole)" />
        </svg>
      </span>
      <h1>{title}</h1>
      <p className="pmsg">{owner ? `${owner} locked this with a PIN.` : "This link is locked with a PIN."}</p>

      <div className="dots6" role="img" aria-label={`${pin.length} of ${LEN} digits entered`}>
        {Array.from({ length: LEN }, (_, i) => (
          <i key={i} className={i < pin.length ? "on" : ""} style={{ transitionDelay: phase === "open" ? `${i * 70}ms` : undefined }} />
        ))}
      </div>
      <p className={`perr${note ? " show" : ""}`} role="alert">
        {note ?? " "}
      </p>

      <div className="keypad" role="group" aria-label="Keypad">
        {KEYS.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button key={i} type="button" className={k === "del" ? "kdel" : ""} disabled={locked || phase === "open"} aria-label={k === "del" ? "Delete" : k} onClick={() => press(k)}>
              {k === "del" ? (
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z" />
                  <path d="m12.5 9.5 5 5M17.5 9.5l-5 5" />
                </svg>
              ) : (
                k
              )}
            </button>
          ),
        )}
      </div>

      {action && (
        <noscript>
          <form className="pinform" method="post" action={action}>
            <input name="pin" inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} required aria-label="PIN" />
            <button className="pill dark" type="submit">
              Open
            </button>
          </form>
        </noscript>
      )}
    </section>
  );
}

const WRONG = "That PIN is not right. Try again.";
const LOCKED = "Too many wrong tries. Try again in 15 minutes.";
