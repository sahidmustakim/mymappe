"use client";
/**
 * Shows an answer: paragraphs, "- " bullets, **bold** and [n] source marks.
 * Built as React elements from plain text, so nothing in an answer can become markup.
 */
import { Fragment, type ReactNode } from "react";

function inline(s: string, onSource: (n: number) => void, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(<Fragment key={`${key}t${i++}`}>{s.slice(last, m.index)}</Fragment>);
    if (m[1]) out.push(<b key={`${key}b${i++}`}>{m[1]}</b>);
    else
      for (const n of m[2].split(",").map((x) => Number(x.trim())))
        out.push(
          <button key={`${key}s${i++}`} type="button" className="ask-cite" aria-label={`Source ${n}`} onClick={() => onSource(n)}>
            {n}
          </button>,
        );
    last = re.lastIndex;
  }
  if (last < s.length) out.push(<Fragment key={`${key}e`}>{s.slice(last)}</Fragment>);
  return out;
}

export default function Rich({ text, onSource }: { text: string; onSource: (n: number) => void }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    const items = list;
    blocks.push(
      <ul key={`u${blocks.length}`}>
        {items.map((l, i) => (
          <li key={i}>{inline(l, onSource, `u${blocks.length}-${i}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (/^[-*•]\s+/.test(line)) list.push(line.replace(/^[-*•]\s+/, ""));
    else {
      flush();
      if (line) blocks.push(<p key={`p${blocks.length}`}>{inline(line, onSource, `p${blocks.length}`)}</p>);
    }
  }
  flush();
  return <div className="ask-rich">{blocks}</div>;
}
