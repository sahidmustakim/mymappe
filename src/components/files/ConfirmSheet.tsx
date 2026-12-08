"use client";

import Sheet from "./Sheet";

/** Asks before something that cannot be undone. The safe choice comes first and has the focus. */
export default function ConfirmSheet({ title, body, confirm, onConfirm, onClose }: { title: string; body: string; confirm: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet label={title} onClose={onClose} className="small">
      <div className="confirm">
        <span className="warn" aria-hidden>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M9 7V4.8c0-.4.4-.8.8-.8h4.4c.4 0 .8.4.8.8V7M6.5 7l.9 12.2c.1.9.8 1.8 1.8 1.8h5.6c1 0 1.7-.9 1.8-1.8L17.5 7M10 11v6M14 11v6" />
          </svg>
        </span>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="row">
          <button type="button" className="pill" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="pill danger"
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            {confirm}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
