/*
 * Frost for frozen links: fern-like ice crystals that grow in from the corners, and a few drifting flakes.
 * Drawn once from a fixed seed, so the server and the browser draw the same picture.
 */

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** One crystal: a spine with smaller side branches, each with its own tiny side branches. */
function crystal(r: () => number, x: number, y: number, angle: number, len: number, depth: number): string {
  const ex = x + Math.cos(angle) * len;
  const ey = y + Math.sin(angle) * len;
  let d = `M${x.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
  if (depth === 0) return d;
  const n = 3 + Math.floor(r() * 3);
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const bx = x + (ex - x) * t;
    const by = y + (ey - y) * t;
    const bl = len * (0.42 - t * 0.22) * (0.7 + r() * 0.5);
    d += crystal(r, bx, by, angle - 1.05, bl, depth - 1) + crystal(r, bx, by, angle + 1.05, bl, depth - 1);
  }
  return d;
}

const W = 400;
const H = 252;
const PATHS = (() => {
  const r = rng(7481);
  const corners: [number, number, number][] = [
    [0, 0, Math.PI * 0.25],
    [W, 0, Math.PI * 0.75],
    [0, H, -Math.PI * 0.25],
    [W, H, -Math.PI * 0.75],
  ];
  const out: string[] = [];
  for (const [cx, cy, base] of corners) {
    for (let k = 0; k < 5; k++) {
      const a = base + (r() - 0.5) * 1.3;
      out.push(crystal(r, cx + (r() - 0.5) * 30, cy + (r() - 0.5) * 30, a, 46 + r() * 58, 2));
    }
  }
  return out;
})();

const FLAKES = (() => {
  const r = rng(2026);
  return Array.from({ length: 14 }, () => ({ x: r() * 100, y: r() * 100, s: 2 + r() * 3, d: 4 + r() * 5, o: r() * -6 }));
})();

export default function Frost({ className = "" }: { className?: string }) {
  return (
    <span className={`frost ${className}`} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {PATHS.map((d, i) => (
          <path key={i} d={d} style={{ animationDelay: `${(i % 5) * 70}ms` }} />
        ))}
      </svg>
      {FLAKES.map((f, i) => (
        <i key={i} style={{ left: `${f.x}%`, top: `${f.y}%`, width: f.s, height: f.s, animationDuration: `${f.d}s`, animationDelay: `${f.o}s` }} />
      ))}
    </span>
  );
}
