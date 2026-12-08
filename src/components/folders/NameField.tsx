"use client";

import { useEffect, useRef } from "react";
import { MAX_NAME } from "@/lib/folders";

type Props = {
  initial?: string;
  label: string;
  /** Return false to keep editing (for example a duplicate name). */
  onCommit: (value: string, fromBlur: boolean) => boolean;
  onCancel: () => void;
};

/** Inline name editor used for new folders and double-tap rename. Enter saves, Escape cancels. */
export default function NameField({ initial = "", label, onCommit, onCancel }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (initial) el.select();
  }, [initial]);

  const finish = (fromBlur: boolean) => {
    if (done.current || !ref.current) return;
    const ok = onCommit(ref.current.value.trim(), fromBlur);
    if (ok) done.current = true;
    else if (!fromBlur) {
      const tile = ref.current.closest(".tile");
      tile?.classList.remove("shake");
      void (tile as HTMLElement | null)?.offsetWidth;
      tile?.classList.add("shake");
      ref.current.select();
    }
  };

  return (
    <input
      ref={ref}
      className="nm"
      defaultValue={initial}
      placeholder="Folder name"
      maxLength={MAX_NAME}
      aria-label={label}
      autoComplete="off"
      enterKeyHint="done"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          finish(false);
        } else if (e.key === "Escape") {
          e.preventDefault();
          done.current = true;
          onCancel();
        }
      }}
      onBlur={() => finish(true)}
      onClick={(e) => e.stopPropagation()}
    />
  );
}
