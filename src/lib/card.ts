import { drawQr } from "./qr";
import { expiryLabel, isLight, type CardCover, type Share } from "./shares";

/*
 * The downloadable share card: a bank-card shaped PNG (85.6 x 54 mm at 300 DPI) in the card's colour,
 * with the title, who shared it, the expiry and a QR code that opens the link.
 */
const W = 1011;
const H = 638;
const KIND = { file: "FILE", folder: "FOLDER", profile: "PROFILE" } as const;

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (amt > 0 ? (255 - c) * amt : c * amt))));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Fits a title into the space: shrinks it step by step on one line, then wraps it onto two lines.
 * Only cuts with "…" when even two small lines are not enough.
 */
function fitTitle(ctx: CanvasRenderingContext2D, text: string, font: string, max: number) {
  for (const size of [60, 54, 48, 44]) {
    ctx.font = `700 ${size}px ${font}`;
    if (ctx.measureText(text).width <= max) return { size, lines: [text] };
  }
  const size = 42;
  ctx.font = `700 ${size}px ${font}`;
  const fits = (t: string) => ctx.measureText(t).width <= max;
  // Break after the last word that fits; a single long word is broken by characters.
  let cut = 0;
  for (let i = 1; i <= text.length; i++) if (fits(text.slice(0, i))) cut = i; else break;
  const space = text.lastIndexOf(" ", cut);
  if (space > 0 && cut < text.length) cut = space;
  const first = text.slice(0, cut).trim();
  const rest = text.slice(cut).trim();
  return { size, lines: [first, fitText(ctx, rest, max)] };
}

function fitText(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/* ---------- v1.2 designs. u is 1% of the card width, the same unit as cqw in the CSS. ---------- */

const u = W / 100;
const SERIF = 'Georgia, "Times New Roman", serif';

async function loadImage(src: string | null) {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/** Shrinks the text until it fits in at most `lines` lines of `max` width. */
function fitLines(ctx: CanvasRenderingContext2D, text: string, weight: string, face: string, size: number, max: number, lines: number) {
  for (let s = size; s >= size * 0.5; s -= size * 0.05) {
    ctx.font = `${weight} ${s}px ${face}`;
    const out: string[] = [];
    let cur = "";
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const t = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(t).width > max && cur) {
        out.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) out.push(cur);
    if (out.length <= lines && out.every((l) => ctx.measureText(l).width <= max)) return { size: s, lines: out };
  }
  const s = size * 0.5;
  ctx.font = `${weight} ${s}px ${face}`;
  return { size: s, lines: [fitText(ctx, text, max)] };
}

type Ctx = { ctx: CanvasRenderingContext2D; share: Share; url: string; font: string; mono: string; cover: HTMLImageElement | null; ink: string; ink2: string; rule: string };

function text(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, font: string, color: string, max?: number, align: CanvasTextAlign = "start") {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(max ? fitText(ctx, t, max) : t, x, y);
  ctx.textAlign = "start";
}

function qrTile(ctx: CanvasRenderingContext2D, url: string, x: number, y: number, w: number, frame = false) {
  rounded(ctx, x, y, w, w, 2.6 * u);
  ctx.fillStyle = "#fff";
  ctx.fill();
  if (frame) {
    ctx.strokeStyle = "rgba(28,48,65,0.14)";
    ctx.lineWidth = 0.25 * u;
    ctx.stroke();
  }
  drawQr(ctx, url, x + 0.9 * u, y + 0.9 * u, w - 1.8 * u, "#1c3041");
}

function photo(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, cover: CardCover | undefined, color: string, x: number, y: number, w: number, h: number, r: number) {
  ctx.save();
  rounded(ctx, x, y, w, h, r);
  ctx.clip();
  if (img && cover) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight) * cover.zoom;
    const iw = img.naturalWidth * k;
    const ih = img.naturalHeight * k;
    ctx.drawImage(img, x - (iw - w) * cover.x, y - (ih - h) * cover.y, iw, ih);
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, shade(color, 0.6));
    g.addColorStop(1, shade(color, -0.35));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function pill(c: Ctx, label: string, x: number, y: number) {
  const { ctx, font } = c;
  ctx.font = `700 ${1.7 * u}px ${font}`;
  const w = ctx.measureText(label).width + label.length * 0.08 * 1.7 * u + 4 * u;
  rounded(ctx, x, y, w, 3.6 * u, 1.8 * u);
  ctx.fillStyle = "rgba(255,253,245,0.94)";
  ctx.fill();
  ctx.letterSpacing = `${0.08 * 1.7 * u}px`;
  text(ctx, label, x + 2 * u, y + 2.45 * u, `700 ${1.7 * u}px ${font}`, "#1c3041");
  ctx.letterSpacing = "0px";
}

const titleOf = (s: Share) => (s.kind === "file" ? s.title.replace(/\.[A-Za-z0-9]{1,6}$/, "") || s.title : s.title);
const lockOf = (s: Share) => `${expiryLabel(s.expiresAt)}${s.hasPin ? " · PIN" : ""}`;
const initialsOf = (n: string) =>
  n.trim().split(/\s+/).map((w) => w[0]).filter((ch) => ch && /\p{L}/u.test(ch)).slice(0, 2).join("").toUpperCase() || "M";

const DRAW: Record<Exclude<Share["design"], "documents">, (c: Ctx) => void> = {
  work(c) {
    const { ctx, share: s } = c;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    const name = s.ownerName || titleOf(s);
    rounded(ctx, 6.3 * u, 6.3 * u, 9.6 * u, 9.6 * u, 1.8 * u);
    ctx.fillStyle = s.color;
    ctx.fill();
    text(ctx, initialsOf(name), 11.1 * u, 12.6 * u, `600 ${4.2 * u}px ${SERIF}`, "#fff", undefined, "center");
    ctx.letterSpacing = `${0.14 * 1.9 * u}px`;
    text(ctx, (s.details.label || "Mappe").toUpperCase(), W - 6.3 * u, 9.3 * u, `600 ${1.9 * u}px ${c.mono}`, "#6b6b70", 40 * u, "end");
    ctx.letterSpacing = "0px";
    const role = s.details.role, what = s.ownerName ? titleOf(s) : null;
    let y = H - 6.3 * u;
    if (what) {
      text(ctx, what, 6.3 * u, y, `400 ${2.5 * u}px ${c.font}`, "#4d5966", 54 * u);
      y -= 4.6 * u;
    }
    ctx.fillStyle = s.color;
    rounded(ctx, 6.3 * u, y - 0.5 * u, 10 * u, 0.5 * u, 0.25 * u);
    ctx.fill();
    y -= 2.4 * u;
    if (role) {
      text(ctx, role, 6.3 * u, y, `400 ${2.5 * u}px ${c.font}`, "#4d5966", 54 * u);
      y -= 4.2 * u;
    }
    const t = fitLines(ctx, name, "600", SERIF, 5.8 * u, 54 * u, 2);
    t.lines.reverse().forEach((l, i) => text(ctx, l, 6.3 * u, y - i * t.size * 1.08, `600 ${t.size}px ${SERIF}`, "#1c3041"));
    qrTile(ctx, c.url, W - 28.3 * u, H - 28.3 * u, 22 * u, true);
    ctx.strokeStyle = "rgba(28,48,65,0.12)";
    ctx.lineWidth = 3;
    rounded(ctx, 1.5, 1.5, W - 3, H - 3, 44);
    ctx.stroke();
  },
  postcard(c) {
    const { ctx, share: s } = c;
    ctx.fillStyle = s.color;
    ctx.fillRect(0, 0, W, H);
    photo(ctx, c.cover, s.details.cover, s.color, 2.2 * u, 2.2 * u, W - 4.4 * u, 39.2 * u, 2.4 * u);
    pill(c, "MAPPE / POSTCARD", 4.6 * u, 4.6 * u);
    const meta = [s.details.count, s.details.dates].filter(Boolean).join("  /  ") || (s.ownerName ? `Shared by ${s.ownerName}` : lockOf(s));
    text(ctx, meta, 4.4 * u, H - 4.4 * u, `400 ${2.4 * u}px ${c.font}`, c.ink2, 66 * u);
    const t = fitLines(ctx, titleOf(s), "italic 500", SERIF, 7 * u, 66 * u, 1);
    text(ctx, t.lines[0], 4.4 * u, H - 9 * u, `italic 500 ${t.size}px ${SERIF}`, c.ink);
    qrTile(ctx, c.url, W - 22.9 * u, H - 22.9 * u, 19.5 * u);
  },
  ticket(c) {
    const { ctx, share: s } = c;
    const d = s.details, sx = 73.6 * u;
    ctx.fillStyle = s.color;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = isLight(s.color) ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.12)";
    ctx.fillRect(sx, 0, W - sx, H);
    photo(ctx, c.cover, d.cover, s.color, 0, 0, sx, 27.8 * u, 0);
    pill(c, "MAPPE / TRIP PASS", 3.1 * u, 2.8 * u);
    const top = 31.5 * u;
    if (d.from || d.to) {
      text(ctx, d.from || "···", 4 * u, top + 8.6 * u, `700 ${9.6 * u}px ${c.font}`, c.ink, 24 * u);
      text(ctx, d.city || "", 4 * u, top + 12.6 * u, `400 ${2.3 * u}px ${c.font}`, c.ink2, 24 * u);
      ctx.font = `700 ${9.6 * u}px ${c.font}`;
      const right = sx - 3 * u;
      text(ctx, d.to || "···", right, top + 8.6 * u, `700 ${9.6 * u}px ${c.font}`, c.ink, 24 * u, "end");
      text(ctx, d.dest || "", right - ctx.measureText(d.to || "···").width, top + 12.6 * u, `400 ${2.3 * u}px ${c.font}`, c.ink2, 24 * u);
      ctx.save();
      ctx.translate(sx / 2, top + 4.6 * u);
      ctx.scale(0.07 * u, 0.07 * u);
      ctx.fillStyle = c.ink;
      ctx.fill(new Path2D("M-42 -5 L-40 -17 L-30 -17 L-20 -6 L-6 -6 L-21 -38 L-10 -38 L14 -7 L34 -7 Q54 0 34 7 L14 7 L-10 38 L-21 38 L-6 6 L-20 6 L-30 17 L-40 17Z"));
      ctx.restore();
    } else {
      const t = fitLines(ctx, titleOf(s), "700", c.font, 6.4 * u, sx - 7 * u, 2);
      t.lines.forEach((l, i) => text(ctx, l, 4 * u, top + t.size + i * t.size * 1.05, `700 ${t.size}px ${c.font}`, c.ink));
    }
    const fy = H - 4 * u - 6.5 * u;
    ctx.fillStyle = c.rule;
    ctx.fillRect(4 * u, fy, sx - 7 * u, 0.2 * u);
    const col2 = 4 * u + (sx - 5 * u) / 2;
    ctx.letterSpacing = `${0.08 * 1.6 * u}px`;
    text(ctx, "TRAVEL DATES", 4 * u, fy + 3.8 * u, `700 ${1.6 * u}px ${c.font}`, c.ink2);
    text(ctx, d.from || d.to ? "TRIP" : "SHARED BY", col2, fy + 3.8 * u, `700 ${1.6 * u}px ${c.font}`, c.ink2);
    ctx.letterSpacing = "0px";
    text(ctx, d.dates || "Any time", 4 * u, fy + 7.4 * u, `700 ${2.8 * u}px ${c.font}`, c.ink, col2 - 6 * u);
    text(ctx, d.from || d.to ? titleOf(s) : s.ownerName || "Mappe", col2, fy + 7.4 * u, `700 ${2.8 * u}px ${c.font}`, c.ink, sx - col2 - 3 * u);
    ctx.setLineDash([1.2 * u, 1.2 * u]);
    ctx.strokeStyle = c.rule;
    ctx.lineWidth = 0.25 * u;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, H);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, "mappe", sx + 3.4 * u, 8.4 * u, `700 ${4.2 * u}px ${c.font}`, c.ink);
    ctx.letterSpacing = `${0.08 * 1.6 * u}px`;
    text(ctx, "TRIP DOCUMENTS", sx + 3.4 * u, 11.6 * u, `700 ${1.6 * u}px ${c.font}`, c.ink);
    ctx.letterSpacing = "0px";
    qrTile(ctx, c.url, sx + (W - sx - 19.6 * u) / 2, (H - 19.6 * u) / 2, 19.6 * u);
    text(ctx, "Scan to open", sx + 3.4 * u, H - 7.6 * u, `700 ${2.5 * u}px ${c.font}`, c.ink);
    text(ctx, lockOf(s), sx + 3.4 * u, H - 4.6 * u, `400 ${1.7 * u}px ${c.font}`, c.ink2, W - sx - 5 * u);
    // The notches of a torn ticket.
    ctx.globalCompositeOperation = "destination-out";
    for (const y of [0, H]) {
      ctx.beginPath();
      ctx.arc(sx, y, 2.3 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  },
  personal(c) {
    const { ctx, share: s } = c;
    const light = isLight(s.color);
    ctx.fillStyle = s.color;
    ctx.fillRect(0, 0, W, H);
    const dot = (x: number, y: number, r: number, col: string) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    };
    dot(W + 8 * u - 23 * u, -14 * u + 23 * u, 23 * u, light ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.18)");
    dot(41.1 * u, 11.1 * u, 2.1 * u, "#ffd84d");
    dot(50 * u, 19 * u, 1 * u, light ? "rgba(28,48,65,0.2)" : "rgba(255,255,255,0.6)");
    // Polaroid, tilted 4 degrees.
    const pw = 31 * u, ph = 1.4 * u + (pw - 2.8 * u) / 1.38 + 5.6 * u;
    ctx.save();
    ctx.translate(W - 12 * u - pw / 2, 4.4 * u + ph / 2);
    ctx.rotate((-4 * Math.PI) / 180);
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 3 * u;
    ctx.shadowOffsetY = 1.4 * u;
    rounded(ctx, -pw / 2, -ph / 2, pw, ph, 0.7 * u);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.shadowColor = "transparent";
    photo(ctx, c.cover, s.details.cover, s.color, -pw / 2 + 1.4 * u, -ph / 2 + 1.4 * u, pw - 2.8 * u, (pw - 2.8 * u) / 1.38, 0.3 * u);
    ctx.restore();
    // Heart sticker.
    ctx.save();
    ctx.translate(W - 9 * u - 3.5 * u, 2.4 * u + 3.5 * u);
    ctx.rotate((12 * Math.PI) / 180);
    rounded(ctx, -3.5 * u, -3.5 * u, 7 * u, 7 * u, 1.8 * u);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.scale((4.6 * u) / 24, (4.6 * u) / 24);
    ctx.translate(-12, -12.5);
    ctx.fillStyle = light ? "#e8552f" : s.color;
    ctx.fill(new Path2D("M12 21s-7-4.5-9-9.5C1.6 7.8 4 4.5 7.3 4.5c2 0 3.4 1.1 4.7 2.7 1.3-1.6 2.7-2.7 4.7-2.7 3.3 0 5.7 3.3 4.3 7C19 16.5 12 21 12 21z"));
    ctx.restore();
    const t = fitLines(ctx, titleOf(s), "700", c.font, 8 * u, 64 * u, 2);
    const base = H - 5 * u;
    t.lines.forEach((l, i) => text(ctx, l, 5 * u, base - (t.lines.length - 1 - i) * t.size, `700 ${t.size}px ${c.font}`, c.ink));
    const who = s.details.forWho ? `For ${s.details.forWho}` : s.ownerName ? `From ${s.ownerName}` : "";
    if (who) text(ctx, who, 5 * u, base - t.lines.length * t.size - 0.2 * u, `600 ${2.8 * u}px ${c.font}`, c.ink2, 60 * u);
    qrTile(ctx, c.url, W - 22.2 * u, H - 22.2 * u, 17.6 * u);
  },
  minimal(c) {
    const { ctx, share: s } = c;
    ctx.fillStyle = "#141416";
    ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    ctx.arc(7.3 * u, 7.3 * u, u, 0, Math.PI * 2);
    ctx.fillStyle = s.color;
    ctx.fill();
    text(ctx, "mappe / share", 9.9 * u, 8.1 * u, `500 ${2.3 * u}px ${c.mono}`, "#9a9aa1");
    const line = `${lockOf(s).toLowerCase()}${s.ownerName ? ` · ${s.ownerName}` : ""}`;
    text(ctx, line, 6.3 * u, H - 6.3 * u, `500 ${2.2 * u}px ${c.mono}`, "#9a9aa1", 58 * u);
    const t = fitLines(ctx, titleOf(s), "500", c.mono, 6.4 * u, 58 * u, 2);
    t.lines.forEach((l, i) => text(ctx, l, 6.3 * u, H - 10.4 * u - (t.lines.length - 1 - i) * t.size * 1.08, `500 ${t.size}px ${c.mono}`, "#f2f2f4"));
    qrTile(ctx, c.url, W - 27.3 * u, H - 27.3 * u, 21 * u);
  },
};

export async function cardPng(share: Share, url: string, coverSrc: string | null = null): Promise<Blob> {
  await document.fonts?.ready;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const font = css.getPropertyValue("--font-display").trim() || "system-ui";
  const mono = css.getPropertyValue("--font-mono-ui").trim() || "ui-monospace";

  if (share.design && share.design !== "documents") {
    const light = share.design !== "work" && share.design !== "minimal" && isLight(share.color);
    rounded(ctx, 0, 0, W, H, 44);
    ctx.save();
    ctx.clip();
    DRAW[share.design]({
      ctx, share, url, font, mono,
      cover: share.details.cover ? await loadImage(coverSrc) : null,
      ink: light ? "#1c3041" : "#ffffff",
      ink2: light ? "#455866" : "rgba(255,255,255,0.82)",
      rule: light ? "rgba(28,48,65,0.22)" : "rgba(255,255,255,0.35)",
    });
    ctx.restore();
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not draw the card"))), "image/png"));
  }
  const light = isLight(share.color);

  // Body: the card colour, lit from the top left, with a soft sheen and fine printed lines.
  rounded(ctx, 0, 0, W, H, 44);
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, shade(share.color, 0.28));
  g.addColorStop(0.55, share.color);
  g.addColorStop(1, shade(share.color, -0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sheen = ctx.createRadialGradient(W * 0.15, -H * 0.2, 10, W * 0.15, -H * 0.2, W * 0.9);
  sheen.addColorStop(0, "rgba(255,255,255,0.35)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 2;
  for (let i = -H; i < W; i += 26) {
    ctx.beginPath();
    ctx.moveTo(i, H);
    ctx.lineTo(i + H, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Brand and kind. Dark text on the soft colours.
  const ink = light ? "#1c3041" : "#fff";
  ctx.fillStyle = ink;
  ctx.font = `600 34px ${font}`;
  ctx.fillText("Mappe", 64, 92);
  ctx.font = `600 22px ${mono}`;
  ctx.globalAlpha = 0.8;
  ctx.fillText(KIND[share.kind], 64, 132);
  ctx.globalAlpha = 1;

  // Chip.
  const chip = ctx.createLinearGradient(64, 200, 154, 268);
  chip.addColorStop(0, "#f6e7b0");
  chip.addColorStop(1, "#c9a548");
  rounded(ctx, 64, 196, 92, 70, 14);
  ctx.fillStyle = chip;
  ctx.fill();
  ctx.strokeStyle = "rgba(90,70,20,0.45)";
  ctx.lineWidth = 2;
  for (const yy of [219, 243]) {
    ctx.beginPath();
    ctx.moveTo(64, yy);
    ctx.lineTo(156, yy);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(110, 196);
  ctx.lineTo(110, 266);
  ctx.stroke();

  // Title, owner and expiry.
  ctx.fillStyle = ink;
  const t = fitTitle(ctx, share.kind === "file" ? share.title.replace(/\.[A-Za-z0-9]{1,6}$/, "") || share.title : share.title, font, 560);
  ctx.font = `700 ${t.size}px ${font}`;
  t.lines.forEach((line, i) => ctx.fillText(line, 64, 400 - (t.lines.length - 1 - i) * Math.round(t.size * 1.12)));
  ctx.font = `500 30px ${font}`;
  ctx.globalAlpha = 0.9;
  if (share.ownerName) ctx.fillText(fitText(ctx, `Shared by ${share.ownerName}`, 560), 64, 452);
  ctx.font = `500 24px ${mono}`;
  ctx.globalAlpha = 0.75;
  ctx.fillText(`${expiryLabel(share.expiresAt).toUpperCase()}${share.hasPin ? " · PIN" : ""}`, 64, 560);
  ctx.globalAlpha = 1;

  // QR on a white tile.
  const q = 300;
  const qx = W - q - 64;
  const qy = (H - q) / 2 - 16;
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  rounded(ctx, qx, qy, q, q, 26);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.shadowColor = "transparent";
  drawQr(ctx, url, qx + 6, qy + 6, q - 12);
  ctx.font = `600 20px ${mono}`;
  ctx.fillStyle = light ? "rgba(28,48,65,0.8)" : "rgba(255,255,255,0.85)";
  ctx.textAlign = "center";
  ctx.fillText("SCAN TO OPEN", qx + q / 2, qy + q + 40);
  ctx.textAlign = "start";

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not draw the card"))), "image/png"));
}

/** Saves the card as a PNG next to the user's other downloads. */
export async function downloadCard(share: Share, url: string, coverSrc: string | null = null) {
  const blob = await cardPng(share, url, coverSrc);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${share.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "card"} - Mappe card.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
