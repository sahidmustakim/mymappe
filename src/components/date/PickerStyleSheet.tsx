"use client";

/** Account → Date picker: every look, drawn live with today's date. Tap one to use it everywhere. */
import { useState } from "react";
import Sheet from "@/components/files/Sheet";
import { PICKER_STYLES, setPickerStyle, toIso, todayYmd, addMonths, usePickerStyle } from "@/lib/datepick";
import Calendar from "./Calendar";
import DateField from "./DateField";

export default function PickerStyleSheet({ onClose }: { onClose: () => void }) {
  const look = usePickerStyle();
  const [sample, setSample] = useState(() => toIso(addMonths(todayYmd(), 14)));
  return (
    <Sheet label="Date picker" onClose={onClose} className="dps-sheet">
      <span className="mono ai-kick">ACCOUNT · LOOK</span>
      <h2>Date picker</h2>
      <p className="dps-try">
        Try it:
        <DateField label="Sample date" value={sample} onChange={(v) => setSample(v || sample)} />
      </p>
      <div className="dps-grid" role="radiogroup" aria-label="Date picker style">
        {PICKER_STYLES.map((s) => (
          <button key={s.key} type="button" role="radio" aria-checked={look === s.key} className="dps-card" onClick={() => setPickerStyle(s.key)}>
            <span className="dps-prev">
              <Calendar value={sample} look={s.key} onPick={() => {}} still quick={s.key === "wheel" ? [] : [{ label: "+1 year", months: 12 }]} />
            </span>
            <span className="dps-name">
              <b>{s.name}</b>
              <small>{s.blurb}</small>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
