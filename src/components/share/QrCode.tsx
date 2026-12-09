import { qrPath } from "@/lib/qr";

/** A crisp QR code for any link, drawn as one SVG path. */
export default function QrCode({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  const { d, box } = qrPath(value);
  return (
    <svg className={`qr ${className}`} viewBox={`0 0 ${box} ${box}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={box} height={box} fill="#fff" />
      <path d={d} fill="#111" />
    </svg>
  );
}
