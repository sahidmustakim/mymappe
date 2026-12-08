"use client";

import type { ReactNode } from "react";

export type BarAction = { label: string; icon?: ReactNode; danger?: boolean; disabled?: boolean; onClick: () => void };

/** Floating glass bar while items are selected: count, select all, and the actions. */
export default function SelectBar({ count, total, onAll, onCancel, actions }: { count: number; total: number; onAll: () => void; onCancel: () => void; actions: BarAction[] }) {
  return (
    <div className="selbar glass" role="toolbar" aria-label={`${count} selected`}>
      <button type="button" className="sb-x" onClick={onCancel}>
        Cancel
      </button>
      <div className="sb-n">
        <b>{count ? `${count} selected` : "Select items"}</b>
        <button type="button" onClick={onAll}>
          {count === total && total ? "Deselect all" : "Select all"}
        </button>
      </div>
      <div className="sb-a">
        {actions.map((a) => (
          <button key={a.label} type="button" className={a.danger ? "danger" : undefined} disabled={a.disabled || !count} onClick={a.onClick} aria-label={a.label} title={a.label}>
            {a.icon}
            <span>{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
