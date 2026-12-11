"use client";

import { useState } from "react";

const CARDS = [
  { name: "Documents", kicker: "Mappe · Residence", title: "Aufenthaltstitel", sub: "3 files · for the Ausländerbehörde", ends: "Ends in 6 days", bg: "#2f63d6", ink: "#ffffff" },
  { name: "Travel", kicker: "ESS → LIS", title: "Lisbon trip", sub: "Tickets and bookings · 12 to 19 May", ends: "Ends 20 May", bg: "#f0a818", ink: "#141416" },
  { name: "Work", kicker: "Application", title: "Your Name", sub: "CV, certificates, references", ends: "Ends in 30 days", bg: "#ffffff", ink: "#141416" },
  { name: "Minimal", kicker: "Private link", title: "Payslips 2026", sub: "12 files", ends: "Ends tonight", bg: "#141416", ink: "#f2f2f4" },
];

const N = 17;

/** A QR-like pattern: the three corner squares, and dots that change with each Generate. */
function pattern(seed: number): boolean[] {
  const out: boolean[] = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      let f = -1;
      for (const [R, C] of [[0, 0], [0, N - 7], [N - 7, 0]]) {
        const y = r - R, x = c - C;
        if (y >= 0 && y < 7 && x >= 0 && x < 7) f = y === 0 || y === 6 || x === 0 || x === 6 || (y >= 2 && y <= 4 && x >= 2 && x <= 4) ? 1 : 0;
      }
      out.push(f >= 0 ? f === 1 : (r * 31 + c * 17 + r * c * 7 + seed * 13) % 5 < 2);
    }
  return out;
}

/** The share card on the landing page: pick a design, and the code builds itself from dots. */
export default function CardDemo() {
  const [design, setDesign] = useState(0);
  const [seed, setSeed] = useState(1);
  const card = CARDS[design];
  return (
    <div className="lp-split">
      <div className="lp-copy">
        <p className="lp-kicker">Share cards</p>
        <h2>Share a folder like you&apos;d hand over a card.</h2>
        <p>
          A link and a QR code for one file or a whole folder. Give it a 6 digit PIN, an end date, or freeze it with a note. Pick the look
          that fits why you share it.
        </p>
        <div className="lp-pills" role="group" aria-label="Card design">
          {CARDS.map((c, i) => (
            <button
              key={c.name}
              type="button"
              aria-pressed={i === design}
              onClick={() => {
                setDesign(i);
                setSeed((s) => s + 1);
              }}
            >
              {c.name}
            </button>
          ))}
        </div>
        <button type="button" className="lp-regen" onClick={() => setSeed((s) => s + 1)}>
          <span aria-hidden="true">↻</span> Generate the code again
        </button>
      </div>
      <div className="lp-cardwrap">
        <div className="lp-card" style={{ background: card.bg, color: card.ink }} role="img" aria-label={`${card.name} share card: ${card.title}, ${card.ends.toLowerCase()}`}>
          <div className="lp-card-top">
            <div className="lp-card-text">
              <span className="lp-card-kicker">{card.kicker}</span>
              <span className="lp-card-title">{card.title}</span>
              <span className="lp-card-sub">{card.sub}</span>
            </div>
            <div className="lp-qr" key={seed} aria-hidden="true">
              {pattern(seed).map((on, k) => {
                const r = Math.floor(k / N), c = k % N;
                return (
                  <span
                    key={k}
                    style={
                      {
                        background: on ? "#141416" : "transparent",
                        animationDelay: `${(((k * 37) % 100) / 100) * 0.9}s`,
                        "--dx": `${(c - 8) * 6}px`,
                        "--dy": `${(r - 8) * 6}px`,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </div>
          </div>
          <div className="lp-card-foot">
            <span>PIN · ••••••</span>
            <span className="lp-live">
              <i aria-hidden="true" />
              {card.ends}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
