import { drawQr } from "./qr";
import { expiryLabel, type Share } from "./shares";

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

export async function cardPng(share: Share, url: string): Promise<Blob> {
  await document.fonts?.ready;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const font = css.getPropertyValue("--font-display").trim() || "system-ui";
  const mono = css.getPropertyValue("--font-mono-ui").trim() || "ui-monospace";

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

  // Brand and kind.
  ctx.fillStyle = "#fff";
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
  ctx.fillStyle = "#fff";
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
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.textAlign = "center";
  ctx.fillText("SCAN TO OPEN", qx + q / 2, qy + q + 40);
  ctx.textAlign = "start";

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not draw the card"))), "image/png"));
}

/** Saves the card as a PNG next to the user's other downloads. */
export async function downloadCard(share: Share, url: string) {
  const blob = await cardPng(share, url);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${share.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "card"} - Mappe card.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
