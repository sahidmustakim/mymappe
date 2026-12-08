import type { CSSProperties } from "react";

/** Glassy folder: coloured back with tab, a sheet of paper, and a frosted front that fades out. */
export default function FolderIcon({ color, className = "" }: { color?: string; className?: string }) {
  return (
    <span className={`fi ${className}`} style={color ? ({ "--c": color } as CSSProperties) : undefined} aria-hidden>
      <span className="fb" />
      <span className="fp" />
      <span className="ff" />
    </span>
  );
}
