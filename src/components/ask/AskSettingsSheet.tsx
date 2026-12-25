"use client";

/** What the AI sees: what is sent, what never is, which helpers are set up, and Ask Mappe's switches. */
import Sheet from "@/components/files/Sheet";
import type { AskStatus } from "@/lib/ask/types";
import type { AskSettings } from "@/lib/ask/settings";

type Props = {
  status: AskStatus | null;
  settings: AskSettings;
  onChange: (s: AskSettings) => void;
  onClose: () => void;
};

function Tag({ on, demo }: { on: boolean | undefined; demo?: boolean }) {
  return <span className={`mono ai-tag${on ? " on" : ""}`}>{demo ? "DEMO" : on ? "KEY SET" : "NOT SET"}</span>;
}

export default function AskSettingsSheet({ status, settings, onChange, onClose }: Props) {
  const set = (p: Partial<AskSettings>) => onChange({ ...settings, ...p });
  return (
    <Sheet label="What the AI sees" onClose={onClose} className="ai-sheet">
      <span className="mono ai-kick">ACCOUNT · ASK MAPPE</span>
      <h2>What the AI sees</h2>

      <label className="switch">
        <span>
          <b>Ask Mappe</b>
          <small>Off: the button goes away, letters are sorted on this device, and nothing is ever sent</small>
        </span>
        <input type="checkbox" checked={settings.on} onChange={(e) => set({ on: e.target.checked })} />
        <i aria-hidden />
      </label>

      <div className="ai-two">
        <section className="ai-card" aria-label="Sent, only when you ask">
          <b className="ai-yes">Sent, only when you ask</b>
          <ul>
            <li>Your question</li>
            <li>Sort a letter: the start of that letter&apos;s text, which can include names and addresses, and your home folder names</li>
            <li>The few passages of your files that answer it, never whole folders</li>
            <li>Profile labels and dates, like &quot;Passport, expires 14 Oct 2027&quot;</li>
          </ul>
        </section>
        <section className="ai-card" aria-label="Never sent">
          <b className="ai-no">Never sent</b>
          <ul>
            <li>Your files themselves, photos or scans</li>
            <li>ID numbers, IBANs, tax and insurance numbers: masked first</li>
            <li>Share PINs, your Google account, your Drive</li>
          </ul>
        </section>
      </div>

      <section className="ai-who" aria-label="The team">
        <div>
          <span className="ai-ic g" aria-hidden>
            G
          </span>
          <span>
            <b>Gemini · Reader</b>
            <small>Reads the passages and writes the answer. In Germany Google applies its paid data terms to free use too: your text is not used to improve its products.</small>
          </span>
          <Tag on={status?.reader} demo={status?.demo} />
        </div>
        <div>
          <span className="ai-ic q" aria-hidden>
            Q
          </span>
          <span>
            <b>Groq · Planner and letter sorter</b>
            <small>Sees your question, to plan the search, and the masked text of a letter you ask Mappe to sort. It may keep requests for up to 30 days unless you turn on Zero Data Retention in its console, under Data Controls.</small>
          </span>
          <Tag on={status?.planner} demo={status?.demo} />
        </div>
        <div>
          <span className="ai-ic m" aria-hidden>
            M
          </span>
          <span>
            <b>Mappe · Finder</b>
            <small>Searches your files&apos; text and Profile on your own server. No AI, nothing leaves.</small>
          </span>
          <span className="mono ai-tag">BUILT IN</span>
        </div>
      </section>

      <label className="switch">
        <span>
          <b>Show what was sent</b>
          <small>Under each answer, the exact text</small>
        </span>
        <input type="checkbox" checked={settings.showSent} onChange={(e) => set({ showSent: e.target.checked })} />
        <i aria-hidden />
      </label>
      <label className="switch">
        <span>
          <b>Keep my questions</b>
          <small>On this device only. Off: each chat is gone when you close it</small>
        </span>
        <input type="checkbox" checked={settings.keep} onChange={(e) => set({ keep: e.target.checked })} />
        <i aria-hidden />
      </label>

      <p className="ai-foot">
        Actions, like adding a reminder, always wait for your tap. {status && !status.demo ? `Today: ${status.used} of ${status.limit} questions. ` : ""}Keys live in your server&apos;s settings (GEMINI_API_KEY, GROQ_API_KEY), never in the browser.
      </p>
    </Sheet>
  );
}
