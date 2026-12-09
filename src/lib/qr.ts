import QRCode from "qrcode";

/** The QR modules for a link: size x size booleans. Error correction M survives a small scratch or crease. */
export function qrMatrix(text: string) {
  const m = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
  return { size: m.size, at: (x: number, y: number) => m.get(y, x) === 1 };
}

/** One SVG path for all dark modules, with a 4-module quiet zone. */
export function qrPath(text: string) {
  const { size, at } = qrMatrix(text);
  let d = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (at(x, y)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return { d, box: size + 8 };
}

export function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, color = "#111") {
  const { size, at } = qrMatrix(text);
  const cell = w / (size + 8);
  ctx.fillStyle = color;
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      if (at(c, r)) ctx.fillRect(Math.floor(x + (c + 4) * cell), Math.floor(y + (r + 4) * cell), Math.ceil(cell), Math.ceil(cell));
}
