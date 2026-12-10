"use client";

/** Explained: a read letter in plain words, with its dates and amount checked against the letter itself. */
import { useState } from "react";
import type { FileItem } from "@/lib/folders";
import type { FolderStore } from "@/lib/storage/types";
import type { AskEvent, Explanation } from "@/lib/ask/types";
import { daysUntil, niceDate } from "@/lib/profile";
import { useToday } from "@/components/profile/ProfileView";
import { CopyIcon, LockIcon } from "@/components/icons";
import Rich from "./Rich";

/** Explanations of this visit, so opening a file again does not ask the AI again. */
const cache = new Map<string, Explanation>();

/** Tells Home a reminder was added from somewhere other than the Ask panel. */
export const REMINDER_EVENT = "mappe:reminder";

const IBAN = /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?\b/;

export default function Explained({ store, file, text, say }: { store: FolderStore; file: FileItem; text: string; say: (msg: string) => void }) {
  const [ex, setEx] = useState<Explanation | null>(() => cache.get(file.id) ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<{ q: string; text: string | null; err?: string } | null>(null);
  const today = useToday();

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await store.explain(file.id);
      cache.set(file.id, r);
      setEx(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not explain this file");
    } finally {
      setBusy(false);
    }
  };

  const remind = async () => {
    if (!ex?.reminder) return;
    try {
      const r = await store.addReminder({ ...ex.reminder, fileId: file.id });
      window.dispatchEvent(new CustomEvent(REMINDER_EVENT, { detail: r }));
      setAdded(true);
      say(`Reminder added for ${niceDate(r.date)}`);
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not add the reminder");
    }
  };

  // Payment details come from the letter's own text on this device, not from the AI.
  const iban = text.match(IBAN)?.[0] ?? null;
  const copyPay = () => {
    const v = [ex?.amount?.checked ? `Amount: ${ex.amount.text}` : null, iban ? `IBAN: ${iban}` : null, `Reference: ${file.name}`].filter(Boolean).join("\n");
    navigator.clipboard.writeText(v).then(
      () => say("Payment details copied"),
      () => say("Could not copy"),
    );
  };

  const ask = async () => {
    const question = q.trim();
    if (question.length < 2) return;
    setQ("");
    setAnswer({ q: question, text: null });
    try {
      await store.ask(`About the file "${file.name}": ${question}`, [], (e: AskEvent) => {
        if (e.type === "answer") setAnswer({ q: question, text: e.text });
        if (e.type === "error") setAnswer({ q: question, text: null, err: e.message });
      });
    } catch (e) {
      setAnswer({ q: question, text: null, err: e instanceof Error ? e.message : "Something went wrong" });
    }
  };

  if (!ex)
    return (
      <div className="fdet-body ex">
        <p className="fdet-muted">Mappe sends this file&apos;s text, with ID numbers, IBANs and tax numbers masked, to the Reader and shows what it means, what the deadlines are and what to do.</p>
        {err && <p className="ask-err">{err}</p>}
        <button type="button" className="pill dark big" disabled={busy} onClick={() => void run()}>
          {busy ? "Explaining…" : "Explain this file"}
        </button>
      </div>
    );

  return (
    <div className="fdet-body ex">
      <section className="ex-sum">
        <span className="mono">IN SHORT{ex.language && ex.language.toLowerCase() !== "english" ? ` · FROM ${ex.language.toUpperCase()}` : ""}</span>
        <p>{ex.summary}</p>
      </section>

      {(ex.dates.length > 0 || ex.amount) && (
        <div className="ex-dates">
          {ex.amount && (
            <div className={ex.amount.checked ? "ok" : "unsure"}>
              <small>Amount</small>
              <b>{ex.amount.text}</b>
              <span>{ex.amount.checked ? "Checked in the letter" : "Not found in the letter: check it"}</span>
            </div>
          )}
          {ex.dates.map((d) => {
            const n = daysUntil(d.date, today);
            return (
              <div key={d.label + d.date} className={d.checked ? "ok" : "unsure"}>
                <small>{d.label}</small>
                <b>{niceDate(d.date)}</b>
                <span>
                  {n < 0 ? "Passed" : n === 0 ? "Today" : `in ${n} ${n === 1 ? "day" : "days"}`}
                  {d.checked ? "" : " · not found in the letter"}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {ex.steps.length > 0 && (
        <section className="ex-steps">
          <span className="mono">WHAT TO DO</span>
          <ol>
            {ex.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      )}

      {(ex.reminder || iban || ex.amount) && (
        <div className="ask-act">
          {ex.reminder && !added && (
            <>
              <b>
                Remind me on {niceDate(ex.reminder.date)}: {ex.reminder.title}?
              </b>
              <span>Mappe only adds it when you tap Add.</span>
            </>
          )}
          {added && <b>Reminder added. It shows on Home from {niceDate(ex.reminder!.date)}.</b>}
          <div>
            {ex.reminder && !added && (
              <button type="button" className="pill dark" onClick={() => void remind()}>
                Add reminder
              </button>
            )}
            {(iban || ex.amount?.checked) && (
              <button type="button" className="pill" onClick={copyPay}>
                <CopyIcon />
                Copy payment details
              </button>
            )}
          </div>
        </div>
      )}

      <p className="ex-note">
        <LockIcon />
        An AI explanation, not legal or tax advice. Amounts and dates marked checked were found in the letter&apos;s own text.
      </p>

      {answer && (
        <div className="ex-ans">
          <p className="ask-q">{answer.q}</p>
          {answer.err ? <p className="ask-err">{answer.err}</p> : answer.text ? <Rich text={answer.text} onSource={() => {}} /> : <p className="ask-wait">Thinking…</p>}
        </div>
      )}
      <form
        className="ask-in"
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
      >
        <input type="text" value={q} maxLength={400} placeholder="Ask about this letter" aria-label="Ask about this letter" onChange={(e) => setQ(e.target.value)} />
        <button type="submit" aria-label="Send" disabled={q.trim().length < 2}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
        </button>
      </form>
    </div>
  );
}
