"use client";
/** Ask Mappe's switches, kept in this browser. */
export type AskSettings = { on: boolean; showSent: boolean; keep: boolean };
const KEY = "mymappe:ask:v1";
const CHAT = "mymappe:ask:chat:v1";
export const DEFAULTS: AskSettings = { on: true, showSent: true, keep: false };

export function loadAskSettings(): AskSettings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<AskSettings>;
    return { on: v.on !== false, showSent: v.showSent !== false, keep: v.keep === true };
  } catch {
    return DEFAULTS;
  }
}

export function saveAskSettings(s: AskSettings) {
  localStorage.setItem(KEY, JSON.stringify(s));
  if (!s.keep) localStorage.removeItem(CHAT);
}

export function loadChat<T>(): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHAT) ?? "[]") as unknown;
    return Array.isArray(v) ? (v.slice(-20) as T[]) : [];
  } catch {
    return [];
  }
}

export function saveChat<T>(turns: T[]) {
  localStorage.setItem(CHAT, JSON.stringify(turns.slice(-20)));
}
