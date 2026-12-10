"use client";
/** Mappe's own date picker: which look you chose, kept in this browser, and date helpers. */
import { useSyncExternalStore } from "react";

export const PICKER_STYLES = [
  { key: "glass", name: "Glass", blurb: "Frosted, like the rest of Mappe" },
  { key: "minimal", name: "Minimal", blurb: "Thin lines, nothing extra" },
  { key: "bold", name: "Bold", blurb: "The chosen date, big and clear" },
  { key: "paper", name: "Paper", blurb: "A desk calendar" },
  { key: "neon", name: "Neon", blurb: "Dark, with a glow" },
  { key: "wheel", name: "Wheel", blurb: "Spin day, month and year. Quick for dates years away" },
] as const;
export type PickerStyle = (typeof PICKER_STYLES)[number]["key"];

const KEY = "mappe:date-picker";
const listeners = new Set<() => void>();
const read = (): PickerStyle => {
  const v = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  return PICKER_STYLES.some((s) => s.key === v) ? (v as PickerStyle) : "glass";
};

export function setPickerStyle(s: PickerStyle) {
  localStorage.setItem(KEY, s);
  listeners.forEach((l) => l());
}

export function usePickerStyle(): PickerStyle {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      window.addEventListener("storage", l);
      return () => {
        listeners.delete(l);
        window.removeEventListener("storage", l);
      };
    },
    read,
    () => "glass",
  );
}

export type Ymd = { y: number; m: number; d: number };
export const parseIso = (v: string): Ymd | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
export const toIso = ({ y, m, d }: Ymd) => `${String(y).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
export const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
/** Adds months, keeping the day inside the new month. */
export function addMonths(a: Ymd, n: number): Ymd {
  const t = a.y * 12 + a.m + n;
  const y = Math.floor(t / 12);
  const m = t - y * 12;
  return { y, m, d: Math.min(a.d, daysIn(y, m)) };
}
export function addDays(a: Ymd, n: number): Ymd {
  const t = new Date(a.y, a.m, a.d + n);
  return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
}
export const todayYmd = (): Ymd => {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
};
export const same = (a: Ymd | null, b: Ymd | null) => !!a && !!b && a.y === b.y && a.m === b.m && a.d === b.d;
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
