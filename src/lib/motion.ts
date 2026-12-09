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

/**
 * Emptying the Trash: every card is pulled into one stack, the stack crumples into a paper ball,
 * the ball drops into the glass bin, the bin shakes while its count runs down to zero, then it
 * sinks away in a small puff. Resolves once the cards are gone, so the list can clear.
 */
export async function emptyAll(els: HTMLElement[]): Promise<void> {
  const items = els.filter((e) => e.isConnected);
  if (!items.length || reduced()) return;
  const shown = items.slice(0, 18);
  const n = items.length;

  // Where the stack gathers: the middle of the screen, a little above centre.
  const cx = window.innerWidth / 2;
  const cy = Math.min(window.innerHeight * 0.42, window.innerHeight - 320);

  const ghosts = shown.map((el) => {
    const r = el.getBoundingClientRect();
    const g = ghost(el, r, 97);
    return { g, r };
  });
  items.forEach((el) => (el.style.visibility = "hidden"));

  // 1. Pulled together into a messy stack.
  const gather = ghosts.map(({ g, r }, i) => {
    const tx = cx - (r.left + r.width / 2);
    const ty = cy - (r.top + r.height / 2);
    const s = Math.min(1, 150 / r.width);
    const rot = rnd(-10, 10);
    return g.animate(
      [
        { transform: "none" },
        { transform: `translate(0, -10px) scale(1.03)`, offset: 0.2 },
        { transform: `translate(${tx}px, ${ty}px) scale(${s}) rotate(${rot}deg)` },
      ],
      { duration: 560, delay: i * 35, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" },
    ).finished;
  });
  const { back, front } = binParts(n);
  const rise = [{ transform: "translate(-50%, 160%)" }, { transform: "translate(-50%, -8%)", offset: 0.7 }, { transform: "translate(-50%, 0)" }];
  const ro = { duration: 460, delay: 260, easing: "cubic-bezier(.2,.9,.3,1)", fill: "forwards" as const };
  const start = back.getBoundingClientRect();
  const rest = { top: start.top - start.height * 1.6, height: start.height };
  back.animate(rise, ro);
  front.animate(rise, ro);
  const lid = back.querySelector<HTMLElement>(".lid")!;
  lid.animate([{ transform: "rotate(0)" }, { transform: "rotate(-24deg) translateY(-6px)" }], { duration: 300, delay: 620, easing: "ease-out", fill: "forwards" });
  await within(Promise.all(gather), 560 + shown.length * 35 + 500);

  // 2. The stack crumples into a ball.
  const ball = document.createElement("div");
  ball.className = "paperball";
  ball.setAttribute("aria-hidden", "true");
  Object.assign(ball.style, { left: `${cx - 34}px`, top: `${cy - 34}px` });
  document.body.append(ball);
  ghosts.forEach(({ g }, i) =>
    g.animate([{ opacity: 1 }, { opacity: 0, transform: `scale(.2) rotate(${i % 2 ? 90 : -90}deg)` }], {
      duration: 300,
      easing: "ease-in",
      fill: "forwards",
      composite: "add",
    }),
  );
  await within(
    ball.animate(
      [
        { transform: "scale(1.9) rotate(0deg)", opacity: 0, borderRadius: "18%" },
        { transform: "scale(1.3) rotate(80deg)", opacity: 1, borderRadius: "34%", offset: 0.45 },
        { transform: "scale(.92, 1.08) rotate(150deg)", borderRadius: "46%", offset: 0.75 },
        { transform: "scale(1) rotate(180deg)", opacity: 1, borderRadius: "48% 52% 45% 55%" },
      ],
      { duration: 420, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" },
    ).finished,
    800,
  );
  ghosts.forEach(({ g }) => g.remove());

  // 3. The ball drops into the bin.
  const mouthY = rest.top + rest.height * 0.45;
  const dy = mouthY - cy;
  await within(
    ball.animate(
      [
        { transform: "translate(0, 0) scale(1) rotate(180deg)" },
        { transform: `translate(0, -40px) scale(1.04) rotate(240deg)`, offset: 0.25 },
        { transform: `translate(0, ${dy}px) scale(.72) rotate(420deg)`, offset: 0.85 },
        { transform: `translate(0, ${dy + 30}px) scale(.66) rotate(450deg)` },
      ],
      { duration: 620, easing: "cubic-bezier(.45,0,.6,1)", fill: "forwards" },
    ).finished,
    1000,
  );
  ball.remove();

  // 4. Lid shuts, the bin shakes while the count runs down, then it sinks away in a puff.
  lid.animate([{ transform: "rotate(-24deg) translateY(-6px)" }, { transform: "rotate(6deg)" }, { transform: "rotate(0)" }], { duration: 300, easing: "ease-out", fill: "forwards" });
  const shake = [0, -5, 5, -4, 4, -2, 2, 0].map((d) => ({ transform: `translate(-50%, 0) rotate(${d}deg)` }));
  back.animate(shake, { duration: 640, easing: "ease-in-out" });
  front.animate(shake, { duration: 640, easing: "ease-in-out" });
  const ct = front.querySelector<HTMLElement>(".ct");
  if (ct) {
    const steps = Math.min(n, 12);
    for (let k = 1; k <= steps; k++) {
      setTimeout(() => {
        ct.textContent = String(Math.round(n * (1 - k / steps)));
        ct.animate([{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 140 });
      }, (k * 560) / steps);
    }
  }

  void sleep(820).then(() => {
    const r = front.getBoundingClientRect();
    for (let k = 0; k < 14; k++) {
      const p = document.createElement("span");
      p.className = "puff";
      p.setAttribute("aria-hidden", "true");
      const size = rnd(8, 18);
      Object.assign(p.style, { left: `${r.left + r.width / 2 - size / 2}px`, top: `${r.top + 10}px`, width: `${size}px`, height: `${size}px` });
      document.body.append(p);
      const a = (Math.PI * 2 * k) / 14 + rnd(-0.2, 0.2);
      const dist = rnd(50, 110);
      void within(
        p.animate(
          [
            { transform: "translate(0,0) scale(.4)", opacity: 0.9 },
            { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist * 0.6 - 30}px) scale(1.4)`, opacity: 0 },
          ],
          { duration: rnd(500, 750), easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" },
        ).finished,
        900,
      ).then(() => p.remove());
    }
    const out = [{ transform: "translate(-50%, 0) scale(1)", opacity: 1 }, { transform: "translate(-50%, 30%) scale(.6)", opacity: 0 }];
    const o = { duration: 380, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" as const };
    back.animate(out, o);
    void within(front.animate(out, o).finished, 800).then(() => {
      back.remove();
      front.remove();
    });
  });
}
