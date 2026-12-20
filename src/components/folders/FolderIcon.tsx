import type { CSSProperties } from "react";

/**
 * Glassy folder: coloured back with tab, a sheet of paper, and a frosted front that fades out.
 * papers: previews of what is inside, fanned out of the folder in place of the plain sheet.
 */
export default function FolderIcon({ color, className = "", papers }: { color?: string; className?: string; papers?: string[] }) {
  return (
    <span className={`fi ${className}${papers?.length ? " has-papers" : ""}`} style={color ? ({ "--c": color } as CSSProperties) : undefined} aria-hidden>
      <span className="fb" />
      {papers?.length ? (
        papers.slice(0, 3).map((src, i, all) => (
          <span key={src} className="fpp" style={{ "--i": i - (all.length - 1) / 2 } as CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={(e) => (e.currentTarget.parentElement!.style.display = "none")} />
          </span>
        ))
      ) : (
        <span className="fp" />
      )}
      <span className="ff" />
    </span>
  );
}
