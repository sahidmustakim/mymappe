"use client";

/**
 * Mappe's calendar, in six looks. Grid looks show days, months or years (tap the title to zoom out);
 * Wheel shows three spinning columns. Weeks start on Monday. Keyboard: arrows, Page Up/Down, Home/End, Enter.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { MONTHS, WEEK, addDays, addMonths, daysIn, parseIso, same, toIso, todayYmd, type PickerStyle, type Ymd } from "@/lib/datepick";

export type Quick = { label: string; months: number };

type Props = {
  value: string;
  look: PickerStyle;
  /** done: the picker can close (a day was tapped). The wheel picks as it turns and closes with Done. */
  onPick: (iso: string, done: boolean) => void;
  quick?: Quick[];
  /** A preview: drawn, but not focusable. */
  still?: boolean;
  onDone?: () => void;
};

type View = "days" | "months" | "years";

export default function Calendar({ value, look, onPick, quick = [], still, onDone }: Props) {
  const today = todayYmd();
  const sel = parseIso(value);
  const [cursor, setCursor] = useState<Ymd>(sel ?? today);
  const [view, setView] = useState<View>("days");
  const grid = useRef<HTMLDivElement>(null);
  const focusNext = useRef(false);

  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    grid.current?.querySelector<HTMLElement>("[data-cursor]")?.focus();
  });

  const pick = (d: Ymd, done = true) => {
    setCursor(d);
    onPick(toIso(d), done);
  };

  if (look === "wheel") return <Wheel value={sel ?? today} today={today} onPick={(d) => pick(d, false)} quick={quick} still={still} onDone={onDone} />;

  const move = (d: Ymd) => {
    focusNext.current = true;
    setCursor(d);
  };
  const onKey = (e: KeyboardEvent) => {
    const k = e.key;
    const step: Record<string, number> = view === "days" ? { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } : { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
    if (k in step) {
      e.preventDefault();
      if (view === "days") move(addDays(cursor, step[k]));
      else if (view === "months") move(addMonths(cursor, step[k]));
      else move(addMonths(cursor, step[k] * 12));
    } else if (k === "PageUp" || k === "PageDown") {
      e.preventDefault();
      move(addMonths(cursor, (k === "PageUp" ? -1 : 1) * (e.shiftKey || view !== "days" ? 12 : 1)));
    } else if (k === "Home" || k === "End") {
      e.preventDefault();
      move({ ...cursor, d: k === "Home" ? 1 : daysIn(cursor.y, cursor.m) });
    }
  };

  const tab = (on: boolean) => (still ? -1 : on ? 0 : -1);
  const first = (new Date(cursor.y, cursor.m, 1).getDay() + 6) % 7;
  const cells: Ymd[] = Array.from({ length: 42 }, (_, i) => addDays({ y: cursor.y, m: cursor.m, d: 1 }, i - first));
  const decade = Math.floor(cursor.y / 12) * 12;

  const title =
    view === "days" ? (
      <>
        <b>{MONTHS[cursor.m]}</b> {cursor.y}
      </>
    ) : view === "months" ? (
      <b>{cursor.y}</b>
    ) : (
      <b>
        {decade} – {decade + 11}
      </b>
    );
  const shift = (n: number) => setCursor(view === "days" ? addMonths(cursor, n) : view === "months" ? addMonths(cursor, n * 12) : addMonths(cursor, n * 144));

  return (
    <div className={`dp dp-${look}`} data-still={still || undefined} aria-hidden={still || undefined}>
      {look === "bold" && (
        <div className="dp-hero">
          <small>{sel ? new Date(sel.y, sel.m, sel.d).toLocaleDateString("en-GB", { weekday: "long" }) : "No date yet"}</small>
          <b>{sel ? `${sel.d} ${MONTHS[sel.m].slice(0, 3)} ${sel.y}` : "Pick a day"}</b>
        </div>
      )}
      {look === "paper" && (
        <div className="dp-tear" aria-hidden>
          <span>{MONTHS[(sel ?? cursor).m].slice(0, 3).toUpperCase()}</span>
          <b>{(sel ?? today).d}</b>
        </div>
      )}
      <div className="dp-head">
        <button type="button" className="dp-title" tabIndex={tab(true)} aria-label={view === "days" ? "Choose month" : view === "months" ? "Choose year" : "Years"} onClick={() => setView(view === "days" ? "months" : "years")}>
          {title}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        <span className="dp-nav">
          <button type="button" tabIndex={tab(true)} aria-label="Back" onClick={() => shift(-1)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <button type="button" tabIndex={tab(true)} aria-label="Today" className="dp-dot" onClick={() => (setView("days"), setCursor(today))}>
            <i />
          </button>
          <button type="button" tabIndex={tab(true)} aria-label="Next" onClick={() => shift(1)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </span>
      </div>

      <div ref={grid} onKeyDown={onKey}>
        {view === "days" && (
          <div className="dp-days" role="grid" aria-label={`${MONTHS[cursor.m]} ${cursor.y}`}>
            {WEEK.map((w, i) => (
              <span key={w} className={`dp-wk${i > 4 ? " we" : ""}`} aria-hidden>
                {w}
              </span>
            ))}
            {cells.map((c) => {
              const out = c.m !== cursor.m;
              const isCur = same(c, cursor);
              return (
                <button
                  key={toIso(c)}
                  type="button"
                  role="gridcell"
                  tabIndex={tab(isCur)}
                  data-cursor={isCur || undefined}
                  className={["dp-day", out && "out", same(c, today) && "today", same(c, sel) && "on", (new Date(c.y, c.m, c.d).getDay() + 6) % 7 > 4 && "we"].filter(Boolean).join(" ")}
                  aria-selected={same(c, sel)}
                  aria-label={new Date(c.y, c.m, c.d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  onClick={() => pick(c)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), pick(c))}
                >
                  {c.d}
                </button>
              );
            })}
          </div>
        )}
        {view === "months" && (
          <div className="dp-big">
            {MONTHS.map((name, m) => (
              <button
                key={name}
                type="button"
                tabIndex={tab(m === cursor.m)}
                data-cursor={m === cursor.m || undefined}
                className={sel?.y === cursor.y && sel.m === m ? "on" : today.y === cursor.y && today.m === m ? "today" : undefined}
                onClick={() => (setCursor({ y: cursor.y, m, d: Math.min(cursor.d, daysIn(cursor.y, m)) }), setView("days"))}
              >
                {name.slice(0, 3)}
              </button>
            ))}
          </div>
        )}
        {view === "years" && (
          <div className="dp-big">
            {Array.from({ length: 12 }, (_, i) => decade + i).map((y) => (
              <button
                key={y}
                type="button"
                tabIndex={tab(y === cursor.y)}
                data-cursor={y === cursor.y || undefined}
                className={sel?.y === y ? "on" : today.y === y ? "today" : undefined}
                onClick={() => (setCursor({ ...cursor, y, d: Math.min(cursor.d, daysIn(y, cursor.m)) }), setView("months"))}
              >
                {y}
              </button>
            ))}
          </div>
        )}
      </div>

      {quick.length > 0 && (
        <div className="dp-quick">
          {quick.map((q) => (
            <button key={q.label} type="button" tabIndex={tab(true)} onClick={() => pick(addMonths(today, q.months))}>
              {q.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const ROW = 40;

/** Three spinning columns. A turn picks; tapping a row turns to it. */
function Wheel({ value, today, onPick, quick, still, onDone }: { value: Ymd; today: Ymd; onPick: (d: Ymd) => void; quick: Quick[]; still?: boolean; onDone?: () => void }) {
  const years = Array.from({ length: 131 }, (_, i) => today.y - 100 + i);
  const cols: { key: keyof Ymd; label: string; items: { v: number; text: string }[] }[] = [
    { key: "d", label: "Day", items: Array.from({ length: daysIn(value.y, value.m) }, (_, i) => ({ v: i + 1, text: String(i + 1) })) },
    { key: "m", label: "Month", items: MONTHS.map((n, i) => ({ v: i, text: n })) },
    { key: "y", label: "Year", items: years.map((y) => ({ v: y, text: String(y) })) },
  ];
  // Scroll timers fire after later renders: always build on the newest date.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const set = (key: keyof Ymd, v: number) => {
    const next = { ...latest.current, [key]: v };
    latest.current = next;
    next.d = Math.min(next.d, daysIn(next.y, next.m));
    onPick(next);
  };
  return (
    <div className={`dp dp-wheel`} data-still={still || undefined} aria-hidden={still || undefined}>
      <div className="dp-wheels">
        <i className="dp-band" aria-hidden />
        {cols.map((c) => (
          <WheelCol key={c.key} label={c.label} items={c.items} value={value[c.key]} still={still} onPick={(v) => set(c.key, v)} />
        ))}
      </div>
      <div className="dp-quick">
        {quick.map((q) => (
          <button key={q.label} type="button" tabIndex={still ? -1 : 0} onClick={() => onPick(addMonths(today, q.months))}>
            {q.label}
          </button>
        ))}
        {onDone && (
          <button type="button" className="dp-done" tabIndex={still ? -1 : 0} onClick={onDone}>
            Done
          </button>
        )}
      </div>
    </div>
  );
}

function WheelCol({ label, items, value, onPick, still }: { label: string; items: { v: number; text: string }[]; value: number; onPick: (v: number) => void; still?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const idle = useRef<number>(0);
  const index = Math.max(0, items.findIndex((x) => x.v === value));
  const now = useRef({ value, onPick, items });
  useEffect(() => {
    now.current = { value, onPick, items };
  });

  // Keep the chosen row in the band when the value changes from outside (quick buttons, day count).
  useEffect(() => {
    const el = ref.current;
    if (el && Math.round(el.scrollTop / ROW) !== index) el.scrollTo({ top: index * ROW });
  }, [index]);

  return (
    <div
      ref={ref}
      className="dp-col"
      role="listbox"
      aria-label={label}
      tabIndex={still ? -1 : 0}
      onScroll={() => {
        window.clearTimeout(idle.current);
        idle.current = window.setTimeout(() => {
          const el = ref.current;
          if (!el) return;
          const { value: v, onPick: pick, items: list } = now.current;
          const i = Math.min(list.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)));
          if (list[i].v !== v) pick(list[i].v);
        }, 120);
      }}
      onKeyDown={(e) => {
        const n = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (!n) return;
        e.preventDefault();
        const next = items[Math.min(items.length - 1, Math.max(0, index + n))];
        onPick(next.v);
      }}
    >
      {items.map((x, i) => (
        <div
          key={x.v}
          role="option"
          aria-selected={i === index}
          className={i === index ? "on" : undefined}
          onClick={() => {
            onPick(x.v);
            ref.current?.scrollTo({ top: i * ROW, behavior: "smooth" });
          }}
        >
          {x.text}
        </div>
      ))}
    </div>
  );
}
