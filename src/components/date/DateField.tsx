"use client";

/** A date field that opens Mappe's own calendar, in the look chosen under Account. Replaces the browser's date input. */
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { parseIso, usePickerStyle, MONTHS } from "@/lib/datepick";
import Calendar, { type Quick } from "./Calendar";

type Props = {
  value: string;
  onChange: (iso: string) => void;
  label: string;
  className?: string;
  /** "future" offers +1, +5 and +10 years (expiry); "past" offers years ago (issued). */
  kind?: "future" | "past";
};

const QUICK: Record<NonNullable<Props["kind"]>, Quick[]> = {
  future: [
    { label: "Today", months: 0 },
    { label: "+1 year", months: 12 },
    { label: "+5 years", months: 60 },
    { label: "+10 years", months: 120 },
  ],
  past: [
    { label: "Today", months: 0 },
    { label: "1 year ago", months: -12 },
    { label: "5 years ago", months: -60 },
    { label: "10 years ago", months: -120 },
  ],
};

export default function DateField({ value, onChange, label, className = "", kind = "future" }: Props) {
  const look = usePickerStyle();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const id = useId();
  const d = parseIso(value);

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const h = 420;
    const up = r.bottom + h > window.innerHeight && r.top > h;
    setPos({ top: up ? r.top - 8 : r.bottom + 8, left: Math.min(Math.max(8, r.left), window.innerWidth - 336), up });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => pop.current?.querySelector<HTMLElement>("[data-cursor], [role=listbox]")?.focus());
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Close only the calendar, not the form under it.
      e.stopPropagation();
      setOpen(false);
      btn.current?.focus();
    };
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    const away = () => setOpen(false);
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("resize", away);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("resize", away);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    btn.current?.focus();
  };

  return (
    <span className={`df ${className}`}>
      <button
        ref={btn}
        type="button"
        className={`df-btn${d ? "" : " empty"}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${d ? `${d.d} ${MONTHS[d.m]} ${d.y}` : "no date"}`}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <rect x="3.5" y="5" width="17" height="15" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
        <span>{d ? new Date(d.y, d.m, d.d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Pick a date"}</span>
      </button>
      {d && (
        <button type="button" className="df-clear" aria-label={`Clear ${label}`} onClick={() => onChange("")}>
          ×
        </button>
      )}
      {open &&
        pos &&
        createPortal(
          <>
            <div className="df-scrim" aria-hidden onPointerDown={() => setOpen(false)} />
            <div
              ref={pop}
              id={id}
              role="dialog"
              aria-label={`Choose ${label}`}
              className={`df-pop${pos.up ? " up" : ""}`}
              style={{ top: pos.top, left: pos.left }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Calendar
                value={value}
                look={look}
                quick={QUICK[kind]}
                onPick={(iso, done) => {
                  onChange(iso);
                  if (done) close();
                }}
                onDone={close}
              />
            </div>
          </>,
          document.body,
        )}
    </span>
  );
}
