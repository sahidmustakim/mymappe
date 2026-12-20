"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** checked makes the item one choice of several (a sort order, say), shown with a tick. */
export type MenuItem = { label: string; hint?: string; danger?: boolean; checked?: boolean; onSelect: () => void } | "divider";

/** A small glass context menu that stays on screen and closes on outside tap, Escape, scroll or resize. */
export default function Menu({ x, y, label, items, onClose }: { x: number; y: number; label: string; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setPos({
      left: Math.max(8, Math.min(x, window.innerWidth - el.offsetWidth - 8)),
      top: Math.max(8, y + el.offsetHeight > window.innerHeight - 8 ? y - el.offsetHeight : y),
    });
    el.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [x, y]);

  useEffect(() => {
    const away = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const btns = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
        const i = btns.indexOf(document.activeElement as HTMLButtonElement);
        btns[(i + (e.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length]?.focus();
      }
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", onClose);
    // Close on a real scroll only. A scroll that is just settling when the menu opens must not shut it at once.
    const y0 = window.scrollY;
    const scrolled = () => Math.abs(window.scrollY - y0) > 12 && onClose();
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", scrolled);
    };
  }, [onClose]);

  return (
    <div ref={ref} className="menu glass" role="menu" aria-label={label} style={pos}>
      {items.map((it, i) =>
        it === "divider" ? (
          <hr key={i} />
        ) : (
          <button
            key={it.label}
            role={it.checked === undefined ? "menuitem" : "menuitemradio"}
            aria-checked={it.checked}
            className={it.danger ? "del" : undefined}
            onClick={() => {
              onClose();
              it.onSelect();
            }}
          >
            {it.label}
            {it.hint && <kbd>{it.hint}</kbd>}
            {it.checked && (
              <svg className="tick" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            )}
          </button>
        ),
      )}
    </div>
  );
}
