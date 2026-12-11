"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Where each part sits on the stage, in percent. Vercel is the hub; everything talks through it. */
const NODES = {
  you: { x: 15, y: 50, label: "You", sub: "phone or laptop", color: "#64748b" },
  vercel: { x: 50, y: 20, label: "Vercel", sub: "runs your site", color: "#141416" },
  drive: { x: 85, y: 30, label: "Google Drive", sub: "your files", color: "#1f9d55" },
  neon: { x: 85, y: 74, label: "Neon", sub: "small database", color: "#2a5bd0" },
  github: { x: 50, y: 82, label: "GitHub", sub: "your copy of the code", color: "#8b5cf6" },
} as const;
type NodeId = keyof typeof NODES;

const SCENES: { caption: string; from: NodeId; to: NodeId; lit: NodeId[]; packet: "page" | "key" | "doc" | "row" | "code" }[] = [
  { caption: "You open your own Mappe website. Vercel runs it for you, for free.", from: "you", to: "vercel", lit: ["you", "vercel"], packet: "page" },
  { caption: "You sign in with Google. Only the accounts you allowed get in.", from: "you", to: "vercel", lit: ["you", "vercel"], packet: "key" },
  { caption: "You snap a letter. It goes straight into your own Google Drive.", from: "vercel", to: "drive", lit: ["you", "vercel", "drive"], packet: "doc" },
  { caption: "Folder names and your Profile go into a small free database, encrypted.", from: "vercel", to: "neon", lit: ["vercel", "neon"], packet: "row" },
  { caption: "Your copy of the code lives on GitHub. Update it there, and Vercel puts it online.", from: "github", to: "vercel", lit: ["github", "vercel"], packet: "code" },
];
const SCENE_MS = 4200;

function Glyph({ id }: { id: NodeId | "page" | "key" | "doc" | "row" | "code" }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>
      {id === "you" && (
        <>
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M11 18.5h2" />
        </>
      )}
      {id === "vercel" && (
        <>
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <path d="M7 7h.01M7 17h.01" />
        </>
      )}
      {id === "drive" && <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />}
      {id === "neon" && (
        <>
          <ellipse cx="12" cy="6" rx="7" ry="2.5" />
          <path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
        </>
      )}
      {(id === "github" || id === "code") && <path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.5 5l-3 14" />}
      {id === "page" && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18" />
        </>
      )}
      {id === "key" && (
        <>
          <circle cx="8" cy="15" r="4" />
          <path d="M11 12l8-8M16 7l2.5 2.5" />
        </>
      )}
      {id === "doc" && (
        <>
          <path d="M6 2.5h8l4 4v15H6z" />
          <path d="M14 2.5v4h4M9 12h6M9 16h6" />
        </>
      )}
      {id === "row" && (
        <>
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
        </>
      )}
    </svg>
  );
}

const reduceQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(reduceQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(reduceQuery).matches,
    () => false,
  );
}

/**
 * "How it works, in one minute" as a short animation: a letter or a signal travels between the four
 * free services while a caption says what happens. It loops, can be paused, and with reduced motion
 * it starts paused and only moves when you pick a part.
 */
export default function HowItWorks() {
  const reduced = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState<boolean | null>(null); // null: not chosen yet, follow reduced motion
  const [visible, setVisible] = useState(false);
  const [tick, setTick] = useState(0); // restarts the travel animation when a part is shown again
  const ref = useRef<HTMLDivElement>(null);
  const playing = !(paused ?? reduced) && visible;

  // Only run while the scene is on screen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setScene((s) => (s + 1) % SCENES.length);
      setTick((n) => n + 1);
    }, SCENE_MS);
    return () => clearInterval(t);
  }, [playing]);

  const s = SCENES[scene];
  const from = NODES[s.from];
  const to = NODES[s.to];
  const show = (i: number) => {
    setScene(i);
    setTick((n) => n + 1);
    setPaused(true);
  };

  return (
    <figure className="hw" ref={ref} aria-label="How Mappe works, as a short animation">
      <div className={`hw-stage${reduced ? " still" : ""}`}>
        <svg className="hw-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {(["you", "drive", "neon", "github"] as NodeId[]).map((id) => {
            const on = s.lit.includes(id) && s.lit.includes("vercel");
            return (
              <line
                key={id}
                className={on ? "on" : ""}
                x1={NODES.vercel.x}
                y1={NODES.vercel.y}
                x2={NODES[id].x}
                y2={NODES[id].y}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        {(Object.keys(NODES) as NodeId[]).map((id) => {
          const n = NODES[id];
          return (
            <div key={id} className={`hw-node ${id}${s.lit.includes(id) ? " on" : ""}`} style={{ left: `${n.x}%`, top: `${n.y}%`, ["--c" as string]: n.color }} aria-hidden="true">
              <span className="hw-ic">
                <Glyph id={id} />
              </span>
              <b>{n.label}</b>
              <small>{n.sub}</small>
            </div>
          );
        })}
        <span
          key={`${scene}-${tick}`}
          className="hw-packet"
          aria-hidden="true"
          style={{ ["--fx" as string]: `${from.x}%`, ["--fy" as string]: `${from.y}%`, ["--tx" as string]: `${to.x}%`, ["--ty" as string]: `${to.y}%`, ["--mx" as string]: `${(from.x + to.x) / 2}%`, ["--my" as string]: `${(from.y + to.y) / 2}%` }}
        >
          <Glyph id={s.packet} />
        </span>
        {scene === 1 && (
          <span key={`ok-${tick}`} className="hw-badge" aria-hidden="true">
            ✓ Signed in
          </span>
        )}
      </div>

      <figcaption>
        <p className="hw-cap" aria-live={playing ? "off" : "polite"}>
          <span className="hw-n">
            {scene + 1}/{SCENES.length}
          </span>{" "}
          {s.caption}
        </p>
        <div className="hw-controls">
          <button type="button" className="hw-play" onClick={() => setPaused(playing)}>
            {playing ? "Pause" : "Play"}
          </button>
          <div className="hw-dots" role="group" aria-label="Parts of the animation">
            {SCENES.map((sc, i) => (
              <button key={i} type="button" className={i === scene ? "on" : ""} aria-current={i === scene ? "step" : undefined} aria-label={`Part ${i + 1}: ${sc.caption}`} onClick={() => show(i)}>
                <i />
              </button>
            ))}
          </div>
        </div>
      </figcaption>
    </figure>
  );
}
