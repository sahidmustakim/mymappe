/*
 * Mappe's delete motion, made for this app:
 * - Moving to the Trash: the cards lift, arc into a frosted glass bin that rises from the bottom,
 *   tuck in behind its front, the lid closes with a bounce and the bin shows how many went in.
 * - Deleting forever: the cards go through a paper shredder and the strips fall away.
 * Everything is skipped when the system asks for reduced motion.
 */

const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Waits for an animation, but never longer than ms: a tab in the background can pause animations, and a delete must not wait on them. */
const within = <T>(p: Promise<T>, ms: number) => Promise.race([p, sleep(ms)]);

function ghost(el: HTMLElement, r: DOMRect, z: number) {
  const c = el.cloneNode(true) as HTMLElement;
  c.removeAttribute("id");
  c.setAttribute("aria-hidden", "true");
  c.classList.add("ghost-fly");
  Object.assign(c.style, {
    position: "fixed",
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    margin: "0",
    zIndex: String(z),
    pointerEvents: "none",
    transformOrigin: "50% 50%",
  });
  document.body.append(c);
  return c;
}

function binParts(count: number) {
  const back = document.createElement("div");
  back.className = "bin back";
  back.innerHTML = '<span class="lid"></span>';
  const front = document.createElement("div");
  front.className = "bin front";
  front.innerHTML = `<span class="ct">${count}</span>`;
  back.setAttribute("aria-hidden", "true");
  front.setAttribute("aria-hidden", "true");
  document.body.append(back, front);
  return { back, front };
}

/** Flies the given elements into the glass bin. Resolves once they are inside, so the list can update. */
export async function flyToBin(els: HTMLElement[]): Promise<void> {
  const items = els.filter((e) => e.isConnected).slice(0, 24);
  if (!items.length || reduced()) return;
  const { back, front } = binParts(els.length);
  // Where the bin will rest: its start position minus the 160% it rises. Measured now, not mid-rise,
  // so a late-starting animation cannot send the cards to the wrong place.
  const start = back.getBoundingClientRect();
  const b = { left: start.left, top: start.top - start.height * 1.6, width: start.width, height: start.height };
  const rise = [
    { transform: "translate(-50%, 160%)" },
    { transform: "translate(-50%, -8%)", offset: 0.7 },
    { transform: "translate(-50%, 0)" },
  ];
  const opts = {
    duration: 420,
    easing: "cubic-bezier(.2,.9,.3,1)",
    fill: "forwards" as const,
  };
  back.animate(rise, opts);
  front.animate(rise, opts);
  const lid = back.querySelector<HTMLElement>(".lid")!;
  lid.animate(
    [
      { transform: "rotate(0)" },
      { transform: "rotate(-24deg) translateY(-6px)" },
    ],
    { duration: 300, delay: 260, easing: "ease-out", fill: "forwards" },
  );
  await sleep(300);

  const mouthX = b.left + b.width / 2;
  const mouthY = b.top + b.height * 0.32;
  const flights = items.map((el, i) => {
    const r = el.getBoundingClientRect();
    const c = ghost(el, r, 97);
    el.style.visibility = "hidden";
    const tx = mouthX - (r.left + r.width / 2);
    const ty = mouthY - (r.top + r.height / 2);
    const s = Math.min(1, (b.width * 0.5) / r.width);
    const spin = rnd(-14, 14);
    // An arc that rises a little before falling into the bin.
    const cx = tx * 0.45;
    const cy = Math.min(0, ty) - Math.min(180, 60 + Math.abs(tx) * 0.3);
    const frames: Keyframe[] = [
      { transform: "none", offset: 0 },
      {
        transform: "translate(0,-12px) scale(1.04) rotate(0deg)",
        offset: 0.14,
        boxShadow: "0 30px 50px -20px rgba(0,0,0,.45)",
      },
    ];
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const e = t * t * (3 - 2 * t);
      const x = 2 * (1 - e) * e * cx + e * e * tx;
      const y = -12 * (1 - e) + 2 * (1 - e) * e * cy + e * e * ty;
      const sc = 1.04 + (s - 1.04) * e;
      frames.push({
        transform: `translate(${x}px, ${y}px) scale(${sc}) rotate(${spin * e}deg)`,
        offset: 0.14 + 0.7 * t,
      });
    }
    frames.push({
      transform: `translate(${tx}px, ${ty + b.height * 0.42}px) scale(${s * 0.92}) rotate(${spin}deg)`,
      offset: 1,
    });
    return c
      .animate(frames, {
        duration: 760,
        delay: i * 70,
        easing: "linear",
        fill: "forwards",
      })
      .finished.then(() => c);
  });
  await within(Promise.all(flights), 760 + items.length * 70 + 600);
  const ghosts = [...document.querySelectorAll<HTMLElement>(".ghost-fly")];

  // Lid shuts, the bin squashes, the count pops.
  lid.animate(
    [
      { transform: "rotate(-24deg) translateY(-6px)" },
      { transform: "rotate(6deg)" },
      { transform: "rotate(0)" },
    ],
    { duration: 300, easing: "ease-out", fill: "forwards" },
  );
  const squash = [
    { transform: "translate(-50%, 0) scale(1, 1)" },
    { transform: "translate(-50%, 4px) scale(1.08, .9)" },
    { transform: "translate(-50%, -3px) scale(.97, 1.05)" },
    { transform: "translate(-50%, 0) scale(1, 1)" },
  ];
  back.animate(squash, { duration: 420, easing: "ease-out" });
  front.animate(squash, { duration: 420, easing: "ease-out" });
  front
    .querySelector(".ct")
    ?.animate(
      [
        { transform: "scale(0)" },
        { transform: "scale(1.25)" },
        { transform: "scale(1)" },
      ],
      { duration: 360, delay: 120, easing: "ease-out", fill: "both" },
    );
  ghosts.forEach((g) => g.remove());

  // Leave quietly while the list closes the gap.
  void sleep(700).then(() => {
    const out = [
      { transform: "translate(-50%, 0)" },
      { transform: "translate(-50%, 170%)" },
    ];
    const o = {
      duration: 360,
      easing: "cubic-bezier(.5,0,.75,0)",
      fill: "forwards" as const,
    };
    back.animate(out, o);
    void within(front.animate(out, o).finished, 900).then(() => {
      back.remove();
      front.remove();
    });
  });
}

/** Paper shredder: each element is cut into strips that fall away. */
export async function shred(els: HTMLElement[]): Promise<void> {
  const items = els.filter((e) => e.isConnected).slice(0, 24);
  if (!items.length || reduced()) return;
  const N = 9;
  const all: Promise<unknown>[] = [];
  items.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    el.style.visibility = "hidden";
    for (let k = 0; k < N; k++) {
      const c = ghost(el, r, 97);
      const left = (k * 100) / N;
      const right = 100 - ((k + 1) * 100) / N;
      c.style.clipPath = `inset(0 ${right}% 0 ${left}%)`;
      const drop = r.height * 0.9 + rnd(40, 160);
      const a = c.animate(
        [
          { transform: "none", opacity: 1 },
          {
            transform: `translate(0, ${r.height * 0.12}px)`,
            opacity: 1,
            offset: 0.25,
          },
          {
            transform: `translate(${rnd(-6, 6)}px, ${r.height * 0.35}px) rotate(${rnd(-4, 4)}deg)`,
            opacity: 1,
            offset: 0.5,
          },
          {
            transform: `translate(${rnd(-40, 40)}px, ${drop}px) rotate(${rnd(-28, 28)}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: 900 + rnd(0, 250),
          delay: i * 80 + (k % 3) * 35,
          easing: "cubic-bezier(.45,0,.8,.4)",
          fill: "forwards",
        },
      );
      all.push(a.finished.then(() => c.remove()));
    }
  });
  await within(Promise.all(all), 1200 + items.length * 80 + 400);
  document.querySelectorAll(".ghost-fly").forEach((g) => g.remove());
}

/** Restored items pop up and away, back to where they came from. */
export async function popOut(els: HTMLElement[]): Promise<void> {
  if (!els.length || reduced()) return;
  await within(
    Promise.all(
      els.map(
        (el, i) =>
          el.animate(
            [
              { transform: "none", opacity: 1 },
              {
                transform: "translateY(-14px) scale(1.04)",
                opacity: 1,
                offset: 0.4,
              },
              { transform: "translateY(-46px) scale(.82)", opacity: 0 },
            ],
            {
              duration: 440,
              delay: i * 50,
              easing: "cubic-bezier(.3,.8,.4,1)",
              fill: "forwards",
            },
          ).finished,
      ),
    ),
    440 + els.length * 50 + 400,
  );
}

/** Remembers where children are; call the returned function after the DOM changes to glide them into their new spots. */
export function captureFlip(
  container: HTMLElement | null,
  selector = "[data-key]",
) {
  if (!container || reduced()) return () => {};
  const before = new Map<string, DOMRect>();
  container
    .querySelectorAll<HTMLElement>(selector)
    .forEach((el) => before.set(el.dataset.key!, el.getBoundingClientRect()));
  return () => {
    container.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      const a = before.get(el.dataset.key!);
      if (!a) return;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: 520, easing: "cubic-bezier(.22,.9,.24,1)" },
      );
    });
  };
}
