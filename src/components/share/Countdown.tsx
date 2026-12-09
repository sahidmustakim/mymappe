"use client";

import { useEffect, useSyncExternalStore } from "react";

/* One shared one-second clock, so many timers on a page tick together. */
const listeners = new Set<() => void>();
let timer = 0;
function subscribe(fn: () => void) {
  listeners.add(fn);
  if (!timer) timer = window.setInterval(() => listeners.forEach((l) => l()), 1000);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      window.clearInterval(timer);
      timer = 0;
    }
  };
}
const nowSecond = () => Math.floor(Date.now() / 1000);

const two = (n: number) => String(n).padStart(2, "0");

/** "6d 23:59:12", "04:12:09" or "Expired". */
export function timeLeft(expiresAt: number, now: number) {
  const s = Math.max(0, Math.floor(expiresAt / 1000) - now);
  if (!s) return "Expired";
  const d = Math.floor(s / 86400);
  const clock = `${two(Math.floor((s % 86400) / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return d ? `${d}d ${clock}` : clock;
}

/**
 * A live timer until a link expires. On the visitor page it reloads at zero,
 * so the server shows "Link expired" the moment the time is up.
 */
export default function Countdown({ expiresAt, reloadOnEnd = false, prefix = "" }: { expiresAt: number | null; reloadOnEnd?: boolean; prefix?: string }) {
  const now = useSyncExternalStore(subscribe, nowSecond, () => null);
  const ended = expiresAt !== null && now !== null && now * 1000 >= expiresAt;
  useEffect(() => {
    if (ended && reloadOnEnd) window.location.reload();
  }, [ended, reloadOnEnd]);

  if (expiresAt === null) return <span className="cdown">No expiry</span>;
  if (now === null) return <span className="cdown">{prefix}…</span>;
  const left = timeLeft(expiresAt, now);
  return (
    <span className={`cdown${ended ? " over" : expiresAt - now * 1000 < 3_600_000 ? " soon" : ""}`} role="timer" aria-live="off">
      {left === "Expired" ? left : `${prefix}${left}`}
    </span>
  );
}
