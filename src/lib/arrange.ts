"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { moveBy } from "./order";

type Options = {
  /** The ids in the order shown. */
  ids: string[];
  /** Called with the new order once an item is dropped in a new place. */
  onArrange: (ids: string[]) => void;
  /** A touch hold that ends without moving (the old long press), for a menu. */
  onHold?: (id: string, x: number, y: number) => void;
  /**
   * Hold to look: called once a press has been held still (touch or mouse), and onPeekEnd when it lets go
   * or starts to move. Takes the place of onHold.
   */
  onPeek?: (id: string) => void;
  onPeekEnd?: () => void;
  disabled?: boolean;
  /** "grid" moves with all four arrows; "list" with up and down. */
  layout?: "list" | "grid";
  /** Where a press does not start a drag (small buttons, fields). */
  skip?: string;
};

/** What one item gets: spread it on the item's root element. */
export type ArrangeItem = {
  ref: (el: HTMLElement | null) => void;
  "data-arrange": string;
  onPointerDown: (e: PointerEvent) => void;
  onKeyDown: (e: KeyboardEvent) => void;
};

type Press = { id: string; x: number; y: number; touch: boolean; held: boolean; timer: number; pointer: number; peeking?: boolean };
type Drag = { id: string; grabX: number; grabY: number; start: DOMRect; tx: number; ty: number; x: number; y: number };

const HOLD_MS = 420;

/** The click that ends a drag or a held look must not open the item. */
function swallowClick() {
  const stop = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener("click", stop, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
}
const SKIP = "button,input,textarea,select,a,[contenteditable=true],[data-no-arrange]";

/**
 * Drag to arrange, for any list or grid.
 * Mouse: grab an item and move it. Touch: hold, then move (a hold without moving calls onHold).
 * Keyboard: Alt with the arrow keys moves the focused item.
 */
export function useArrange({ ids, onArrange, onHold, onPeek, onPeekEnd, disabled, layout = "list", skip = SKIP }: Options) {
  const els = useRef(new Map<string, HTMLElement>());
  const press = useRef<Press | null>(null);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<string[] | null>(null);
  const [lifted, setLifted] = useState<string | null>(null);
  const live = useRef({ ids, onArrange, onHold, onPeek, onPeekEnd });
  const previewRef = useRef<string[] | null>(null);
  useLayoutEffect(() => {
    live.current = { ids, onArrange, onHold, onPeek, onPeekEnd };
    previewRef.current = preview;
  });

  /** Puts the lifted item under the pointer, wherever its slot is now. */
  const place = useCallback(() => {
    const d = drag.current;
    const el = d && els.current.get(d.id);
    if (!d || !el) return;
    const r = el.getBoundingClientRect();
    const slotX = r.left - d.tx;
    const slotY = r.top - d.ty;
    d.tx = d.x - d.grabX - slotX;
    d.ty = d.y - d.grabY - slotY;
    el.style.transform = `translate(${d.tx}px, ${d.ty}px) scale(1.03)`;
  }, []);

  useLayoutEffect(() => place(), [preview, place]);

  const end = useCallback(
    (commit: boolean) => {
      const p = press.current;
      if (p) window.clearTimeout(p.timer);
      press.current = null;
      if (p?.peeking) {
        live.current.onPeekEnd?.();
        swallowClick();
      }
      const d = drag.current;
      drag.current = null;
      if (d) {
        const el = els.current.get(d.id);
        if (el) {
          el.style.transform = "";
          el.classList.remove("arr-lift");
        }
        document.documentElement.classList.remove("arranging");
        const next = previewRef.current;
        if (commit && next && next.join() !== live.current.ids.join()) live.current.onArrange(next);
        // The click that ends a drag must not open the item.
        swallowClick();
      }
      previewRef.current = null;
      setPreview(null);
      setLifted(null);
    },
    [],
  );

  const startDrag = useCallback(
    (x: number, y: number) => {
      const p = press.current;
      const el = p && els.current.get(p.id);
      if (!p || !el) return;
      if (p.peeking) {
        p.peeking = false;
        live.current.onPeekEnd?.();
      }
      const r = el.getBoundingClientRect();
      drag.current = { id: p.id, grabX: p.x - r.left, grabY: p.y - r.top, start: r, tx: 0, ty: 0, x, y };
      el.classList.add("arr-lift");
      document.documentElement.classList.add("arranging");
      setLifted(p.id);
      previewRef.current = [...live.current.ids];
      setPreview(previewRef.current);
    },
    [],
  );

  // While pressing or dragging, follow the pointer anywhere on the page.
  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.pointer) return;
      const dist = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (!drag.current) {
        if (p.touch && !p.held) {
          if (dist > 8) end(false);
          return;
        }
        if (dist < (p.touch ? 4 : 6)) return;
        startDrag(e.clientX, e.clientY);
      }
      const d = drag.current;
      if (!d) return;
      d.x = e.clientX;
      d.y = e.clientY;
      // The item under the pointer gives the new place.
      const order = previewRef.current ?? live.current.ids;
      let target = -1;
      let best = Infinity;
      for (const [i, id] of order.entries()) {
        if (id === d.id) continue;
        const r = els.current.get(id)?.getBoundingClientRect();
        if (!r) continue;
        const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        const gap = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        if (inside) {
          target = i;
          break;
        }
        if (gap < best && gap < Math.max(r.width, r.height)) {
          best = gap;
          target = i;
        }
      }
      if (target >= 0) {
        const from = order.indexOf(d.id);
        if (from !== target) {
          const next = [...order];
          next.splice(target, 0, next.splice(from, 1)[0]);
          previewRef.current = next;
          setPreview(next);
        }
      }
      place();
      // Near the top or bottom edge, scroll.
      const edge = 70;
      if (e.clientY < edge) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - edge) window.scrollBy(0, 12);
    };
    const up = (e: globalThis.PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.pointer) return;
      if (!drag.current && p.peeking) return end(false);
      if (!drag.current && p.touch && p.held) {
        const { id, x, y } = p;
        end(false);
        live.current.onHold?.(id, x, y);
        return;
      }
      end(true);
    };
    const cancel = (e: globalThis.PointerEvent) => press.current?.pointer === e.pointerId && end(false);
    // A held finger arranges instead of scrolling.
    const touchmove = (e: TouchEvent) => {
      if (press.current?.held || drag.current) e.preventDefault();
    };
    const key = (e: globalThis.KeyboardEvent) => e.key === "Escape" && drag.current && end(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("touchmove", touchmove, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("touchmove", touchmove);
      window.removeEventListener("keydown", key);
    };
  }, [end, place, startDrag]);

  useEffect(() => () => end(false), [end]);

  const item = (id: string): ArrangeItem => ({
    ref: (el: HTMLElement | null) => {
      if (el) els.current.set(id, el);
      else els.current.delete(id);
    },
    "data-arrange": "",
    onPointerDown: (e: PointerEvent) => {
      if (disabled || e.button !== 0 || press.current || (e.target as HTMLElement).closest(skip)) return;
      const touch = e.pointerType !== "mouse";
      const p: Press = { id, x: e.clientX, y: e.clientY, touch, held: false, pointer: e.pointerId, timer: 0 };
      if (touch || live.current.onPeek)
        p.timer = window.setTimeout(() => {
          if (press.current !== p || drag.current) return;
          p.held = true;
          if (live.current.onPeek) {
            p.peeking = true;
            live.current.onPeek(id);
          }
          els.current.get(id)?.classList.add("arr-held");
          window.setTimeout(() => els.current.get(id)?.classList.remove("arr-held"), 260);
          if ((navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) navigator.vibrate?.(10);
        }, HOLD_MS);
      press.current = p;
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (disabled || !e.altKey || e.target !== e.currentTarget) return;
      const delta =
        e.key === "ArrowUp" || (layout === "grid" && e.key === "ArrowLeft")
          ? -1
          : e.key === "ArrowDown" || (layout === "grid" && e.key === "ArrowRight")
            ? 1
            : 0;
      if (!delta) return;
      e.preventDefault();
      const next = moveBy(live.current.ids, id, delta);
      if (next !== live.current.ids) live.current.onArrange(next);
    },
  });

  return { order: preview ?? ids, lifted, item };
}
