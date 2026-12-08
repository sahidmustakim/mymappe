"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Bottom sheet on phones, centred glass card on larger screens. Escape or a tap outside closes it. */
export default function Sheet({ label, onClose, children, className = "" }: { label: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button, [href]")?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        // Keep focus inside the sheet while it is open.
        const items = Array.from(ref.current.querySelectorAll<HTMLElement>("button:not(:disabled), [href]"));
        const first = items[0];
        const last = items[items.length - 1];
        const edge = e.shiftKey ? first : last;
        if (document.activeElement === edge) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      prev?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`sheet glass ${className}`} role="dialog" aria-modal="true" aria-label={label}>
        <span className="grab" aria-hidden />
        {children}
      </div>
    </div>
  );
}
