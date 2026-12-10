"use client";

/**
 * Ask Mappe: questions about your own documents. The team's steps show as they happen,
 * answers come with numbered sources, and anything that changes your data waits for a tap.
 */
import { useEffect, useRef, useState } from "react";
import type { FolderStore } from "@/lib/storage/types";
import type { AskEvent, AskSource, AskStatus, Reminder, Who } from "@/lib/ask/types";
import { MAX_QUESTION } from "@/lib/ask/types";
import { loadChat, saveChat, type AskSettings } from "@/lib/ask/settings";
import { niceDate } from "@/lib/profile";
import { CloseIcon, LockIcon } from "@/components/icons";
import Rich from "./Rich";

type Step = { who: Who; state: "run" | "done" | "skip"; text: string };
type Answer = Extract<AskEvent, { type: "answer" }>;
type Turn = { id: string; q: string; steps: Step[]; answer?: Answer; error?: string; action?: "added" | "dismissed" };

const WHO: Record<Who, { name: string; tag: string }> = {
  planner: { name: "Planner", tag: "GROQ" },
  finder: { name: "Finder", tag: "MAPPE" },
  reader: { name: "Reader", tag: "GEMINI" },
};

const IDEAS = ["What expires this year?", "Letters with a deadline", "When does my rental contract end?"];

export function SparkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      <path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
    </svg>
  );
}

type Props = {
  store: FolderStore;
  status: AskStatus | null;
  settings: AskSettings;
  onClose: () => void;
  onSettings: () => void;
  onOpenSource: (s: AskSource) => void;
  onReminder: (r: Reminder) => void;
  say: (msg: string) => void;
};

export default function AskPanel({ store, status, settings, onClose, onSettings, onOpenSource, onReminder, say }: Props) {
  const [turns, setTurns] = useState<Turn[]>(() => (settings.keep ? loadChat<Turn>() : []));
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".sheet, .viewer, .scrim")) return;
      e.stopPropagation();
      closeRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    if (settings.keep) saveChat(turns.filter((t) => t.answer || t.error));
  }, [turns, settings.keep]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  const update = (id: string, f: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? f(t) : t)));

  const send = async (text: string) => {
    const question = text.trim().slice(0, MAX_QUESTION);
    if (question.length < 2 || busy) return;
    const id = crypto.randomUUID();
    const history = turns.filter((t) => t.answer && !t.answer.local).slice(-3).map((t) => ({ q: t.q, a: t.answer!.text }));
    setTurns((all) => [...all, { id, q: question, steps: [] }]);
    setQ("");
    setBusy(true);
    try {
      await store.ask(question, history, (e) => {
        if (e.type === "step")
          update(id, (t) => {
            const steps = t.steps.filter((s) => s.who !== e.who);
            return { ...t, steps: [...steps, { who: e.who, state: e.state, text: e.text }] };
          });
        else if (e.type === "answer") update(id, (t) => ({ ...t, answer: e }));
        else update(id, (t) => ({ ...t, error: e.message }));
      });
    } catch (e) {
      update(id, (t) => ({ ...t, error: e instanceof Error ? e.message : "Something went wrong" }));
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  };

  const addReminder = async (t: Turn) => {
    const a = t.answer?.action;
    if (!a) return;
    try {
      const r = await store.addReminder({ title: a.title, date: a.date, fileId: a.fileId });
      update(t.id, (x) => ({ ...x, action: "added" }));
      onReminder(r);
      say(`Reminder added for ${niceDate(a.date)}`);
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not add the reminder");
    }
  };

  const noAi = status && !status.reader;

  return (
    <section className="ask glass" role="dialog" aria-modal="false" aria-label="Ask Mappe">
      <header className="ask-top">
        <span className="ask-logo" aria-hidden>
          <SparkIcon />
        </span>
        <div className="ask-title">
          <b>Ask Mappe</b>
          <span>Reads your documents and Profile. Asks before it changes anything.</span>
        </div>
        <button type="button" className="ib" aria-label="What the AI sees" title="What the AI sees" onClick={onSettings}>
          <LockIcon />
        </button>
        <button type="button" className="ib" aria-label="Close Ask Mappe" onClick={onClose}>
          <CloseIcon />
        </button>
      </header>

      <div className="ask-list" ref={list} aria-live="polite">
        {!turns.length && (
          <div className="ask-empty">
            <b>Ask about your documents</b>
            <p>Mappe searches your files and Profile, then the Reader answers with the sources it used. Questions about dates in your Profile never leave Mappe.</p>
            {noAi && <p className="ask-warn">{status?.demo ? "The demo has no AI: Profile questions work, and files are found but not read." : "No AI is set up on this server yet. Profile questions still work. Add GEMINI_API_KEY to the server's settings for answers from your files."}</p>}
          </div>
        )}

        {turns.map((t) => (
          <article key={t.id} className="ask-turn" aria-label={t.q}>
            <p className="ask-q">{t.q}</p>
            {t.steps.length > 0 && (
              <ul className="ask-steps" aria-label="What the team did">
                {t.steps.map((s) => (
                  <li key={s.who} data-state={s.state}>
                    <i aria-hidden />
                    <b>{WHO[s.who].name}</b>
                    <span className="mono">{WHO[s.who].tag}</span>
                    <span className="ask-steptext">{s.text}</span>
                  </li>
                ))}
              </ul>
            )}
            {!t.answer && !t.error && !t.steps.length && <p className="ask-wait">Thinking…</p>}
            {t.error && <p className="ask-err">{t.error}</p>}
            {t.answer && (
              <div className="ask-a">
                <Rich
                  text={t.answer.text}
                  onSource={(n) => {
                    const s = t.answer?.sources.find((x) => x.n === n);
                    if (s) onOpenSource(s);
                  }}
                />
                {t.answer.sources.length > 0 && (
                  <ul className="ask-src" aria-label="Sources">
                    {t.answer.sources.map((s) => (
                      <li key={s.n}>
                        <button type="button" onClick={() => onOpenSource(s)}>
                          <span className="mono">
                            {s.n} · {s.kind === "profile" ? "PROFILE" : "FILE"}
                          </span>
                          <b>{s.title}</b>
                          <small>{s.detail}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {t.answer.action && !t.action && (
                  <div className="ask-act">
                    <b>
                      Remind me on {niceDate(t.answer.action.date)}: {t.answer.action.title}?
                    </b>
                    <span>Mappe only adds it when you tap Add.</span>
                    <div>
                      <button type="button" className="pill dark" onClick={() => void addReminder(t)}>
                        Add reminder
                      </button>
                      <button type="button" className="pill" onClick={() => update(t.id, (x) => ({ ...x, action: "dismissed" }))}>
                        Not now
                      </button>
                    </div>
                  </div>
                )}
                {t.action === "added" && <p className="ask-done">Reminder added. It shows on Home from {niceDate(t.answer.action!.date)}.</p>}
                {t.answer.sent ? (
                  <details className="ask-sent">
                    <summary>
                      <LockIcon />
                      Sent to Gemini: {t.answer.sources.filter((s) => s.kind === "file").length ? "passages of your files" : "your Profile labels"}, about {t.answer.sent.length.toLocaleString("en")} characters. Numbers masked. Never your files.
                    </summary>
                    {settings.showSent && <pre>{t.answer.sent}</pre>}
                  </details>
                ) : (
                  <p className="ask-sent local">
                    <LockIcon />
                    {t.answer.sources.length && t.answer.sources.every((x) => x.kind === "profile") ? "Answered from your Profile only. " : ""}Nothing was sent to an AI.
                  </p>
                )}
              </div>
            )}
          </article>
        ))}
      </div>

      <footer className="ask-foot">
        <div className="ask-ideas">
          {IDEAS.map((i) => (
            <button key={i} type="button" disabled={busy} onClick={() => void send(i)}>
              {i}
            </button>
          ))}
        </div>
        <form
          className="ask-in"
          onSubmit={(e) => {
            e.preventDefault();
            void send(q);
          }}
        >
          <input ref={input} type="text" value={q} maxLength={MAX_QUESTION} placeholder="Ask about your documents" aria-label="Ask about your documents" onChange={(e) => setQ(e.target.value)} />
          <button type="submit" aria-label="Send" disabled={busy || q.trim().length < 2}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </button>
        </form>
        {status && (
          <p className="ask-meta mono">
            {status.demo ? "DEMO · NO AI" : `${status.used} OF ${status.limit} TODAY`}
            {turns.length > 0 && (
              <button type="button" onClick={() => setTurns([])}>
                Clear
              </button>
            )}
          </p>
        )}
      </footer>
    </section>
  );
}
