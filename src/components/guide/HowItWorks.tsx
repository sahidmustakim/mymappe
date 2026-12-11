"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type NodeId = "you" | "vercel" | "signin" | "drive" | "neon" | "github";
type Glyph = NodeId | "page" | "key" | "doc" | "lock" | "code";

const NODES: Record<NodeId, { name: string; role: string; color: string }> = {
  you: { name: "You", role: "phone or laptop", color: "#64748b" },
  vercel: { name: "Your Mappe website", role: "runs on Vercel", color: "#141416" },
  signin: { name: "Google sign‑in", role: "checks it is you", color: "#ea4335" },
  drive: { name: "Google Drive", role: "your files, in “Mappe”", color: "#1f9d55" },
  neon: { name: "Neon database", role: "folders and Profile", color: "#2a5bd0" },
  github: { name: "GitHub", role: "your copy of the code", color: "#8b5cf6" },
};

/** Card centres in percent. Wide: a left-to-right flow. Narrow: top to bottom. */
const LAYOUT: Record<"wide" | "narrow", Record<NodeId, [number, number]>> = {
  wide: { you: [15, 50], vercel: [48, 50], signin: [84, 17], drive: [84, 50], neon: [84, 83], github: [48, 84] },
  narrow: { you: [24, 13], vercel: [50, 37], github: [76, 13], signin: [19, 63], drive: [50, 87], neon: [81, 63] },
};

/** Lines between cards. Uploads go from your browser straight to Drive, so You and Drive are linked too. */
const LINKS: [NodeId, NodeId][] = [
  ["you", "vercel"],
  ["vercel", "signin"],
  ["vercel", "neon"],
  ["github", "vercel"],
  ["you", "drive"],
];

const SCENES: { caption: string; from: NodeId; to: NodeId; packet: Glyph }[] = [
  { caption: "You open your own Mappe website. Vercel runs it for you, for free.", from: "you", to: "vercel", packet: "page" },
  { caption: "You sign in with Google. Only the accounts you allowed get in.", from: "vercel", to: "signin", packet: "key" },
  { caption: "You add a letter. It goes from your browser straight into your own Google Drive.", from: "you", to: "drive", packet: "doc" },
  { caption: "Folder names and your Profile are kept in a small free database. The Profile is encrypted first.", from: "vercel", to: "neon", packet: "lock" },
  { caption: "Your copy of the code lives on GitHub. Update it there, and Vercel puts the new version online.", from: "github", to: "vercel", packet: "code" },
];
const SCENE_MS = 4500;

function Icon({ id }: { id: Glyph }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>
      {id === "you" && (
        <>
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M11 18.5h2" />
        </>
      )}
      {(id === "vercel" || id === "page") && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18M6.5 6.5h.01M9 6.5h.01" />
        </>
      )}
      {id === "signin" && (
        <>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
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
      {id === "lock" && (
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
 * How Mappe's parts fit together, drawn as a diagram that plays in five short parts: something
 * travels along one line while a caption says what happens. It loops only while on screen, can be
 * paused, and with reduced motion it starts paused and only moves when you pick a part.
 */
export default function HowItWorks() {
  const reduced = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState<boolean | null>(null); // null: not chosen yet, follow reduced motion
  const [visible, setVisible] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [tick, setTick] = useState(0); // restarts the travel animation when a part is shown again
  const ref = useRef<HTMLElement>(null);
  const playing = !(paused ?? reduced) && visible;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 560));
    io.observe(el);
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setScene((s) => (s + 1) % SCENES.length);
      setTick((n) => n + 1);
    }, SCENE_MS);
    return () => clearInterval(t);
  }, [playing]);

  const pos = LAYOUT[narrow ? "narrow" : "wide"];
  const s = SCENES[scene];
  const [fx, fy] = pos[s.from];
  const [tx, ty] = pos[s.to];
  const lit = new Set<NodeId>([s.from, s.to]);
  const show = (i: number) => {
    setScene(i);
    setTick((n) => n + 1);
    setPaused(true);
  };

  return (
    <figure className="hw" ref={ref} aria-label="How Mappe's parts work together, as a short animation">
      <div className={`hw-stage${narrow ? " narrow" : ""}`}>
        <svg className="hw-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {LINKS.map(([a, b]) => {
            const on = (a === s.from && b === s.to) || (a === s.to && b === s.from);
            return <line key={a + b} className={on ? "on" : ""} x1={pos[a][0]} y1={pos[a][1]} x2={pos[b][0]} y2={pos[b][1]} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {(Object.keys(NODES) as NodeId[]).map((id) => {
          const n = NODES[id];
          return (
            <div
              key={id}
              className={`hw-node hw-${id}${lit.has(id) ? " on" : ""}`}
              style={{ left: `${pos[id][0]}%`, top: `${pos[id][1]}%`, ["--c" as string]: n.color }}
              aria-hidden="true"
            >
              <span className="hw-ic">
                <Icon id={id} />
              </span>
              <span className="hw-txt">
                <b>{n.name}</b>
                <small>{n.role}</small>
              </span>
            </div>
          );
        })}
        <span
          key={`${scene}-${tick}-${narrow}`}
          className="hw-packet"
          aria-hidden="true"
          style={{
            ["--fx" as string]: `${fx}%`,
            ["--fy" as string]: `${fy}%`,
            ["--tx" as string]: `${tx}%`,
            ["--ty" as string]: `${ty}%`,
            ["--mx" as string]: `${(fx + tx) / 2}%`,
            ["--my" as string]: `${(fy + ty) / 2}%`,
          }}
        >
          <Icon id={s.packet} />
        </span>
        {scene === 1 && (
          <span key={`ok-${tick}`} className="hw-badge" aria-hidden="true" style={{ left: `${pos.signin[0]}%`, top: `${pos.signin[1] + (narrow ? 12 : 14)}%` }}>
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
              <button
                key={i}
                type="button"
                className={i === scene ? "on" : ""}
                aria-current={i === scene ? "step" : undefined}
                aria-label={`Part ${i + 1}: ${sc.caption}`}
                onClick={() => show(i)}
              >
                <i />
              </button>
            ))}
          </div>
        </div>
      </figcaption>
    </figure>
  );
}
