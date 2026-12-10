"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from "react";
import type { FileItem } from "@/lib/folders";
import { CARD_DESIGNS, DETAIL_FIELDS, SOFT_COLORS, STRONG_COLORS, type CardCover, type CardDesign, type CardDetails, type ShareKind } from "@/lib/shares";
import { COVER_ASPECT, Cover, safeImageSrc } from "./CardFace";

export type CardLook = { design: CardDesign; color: string; details: CardDetails };

const SOFT = new Set<string>(SOFT_COLORS.map(([, hex]) => hex.toLowerCase()));
const isSoft = (hex: string) => SOFT.has(hex.toLowerCase());

/** Small drawings of each design for the picker. */
function Mini({ d }: { d: CardDesign }) {
  return (
    <span className={`cdm cdm-${d}`} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

/**
 * Pick a design, a colour, the design's own words and (for photo designs) a cover from the shared folder.
 * Used when making a card and again from its settings.
 */
export default function CardDesigner({
  kind,
  look,
  onLook,
  images,
  imgSrc,
}: {
  kind: ShareKind;
  look: CardLook;
  onLook: (next: CardLook) => void;
  /** Pictures the visitor can already open through this share. Null while loading. */
  images: FileItem[] | null;
  imgSrc: (f: FileItem) => string;
}) {
  const meta = CARD_DESIGNS.find((d) => d.key === look.design)!;
  const set = (p: Partial<CardLook>) => onLook({ ...look, ...p });
  const setDetail = (k: keyof CardDetails, v: string) => set({ details: { ...look.details, [k]: v || undefined } });

  const pickDesign = (d: CardDesign) => {
    const m = CARD_DESIGNS.find((x) => x.key === d)!;
    const details: CardDetails = {};
    for (const f of DETAIL_FIELDS[d]) if (look.details[f.key]) details[f.key] = look.details[f.key];
    if (m.photo && kind !== "profile") details.cover = look.details.cover ?? (images?.[0] ? { fileId: images[0].id, zoom: 1, x: 0.5, y: 0.5 } : undefined);
    onLook({ design: d, details, color: !m.soft && isSoft(look.color) ? STRONG_COLORS[0][1] : look.color });
  };

  const cover = look.details.cover;
  const coverFile = cover ? images?.find((f) => f.id === cover.fileId) : undefined;

  return (
    <div className="cdes">
      <fieldset className="field">
        <legend>Design</legend>
        <div className="cdes-row" role="radiogroup" aria-label="Card design">
          {CARD_DESIGNS.map((d) => (
            <button key={d.key} type="button" role="radio" aria-checked={look.design === d.key} onClick={() => pickDesign(d.key)}>
              <Mini d={d.key} />
              {d.label}
            </button>
          ))}
        </div>
        <small className="cdes-hint">{meta.hint}</small>
      </fieldset>

      <fieldset className="field">
        <legend>Colour</legend>
        <div className="cdes-sw" role="radiogroup" aria-label="Card colour">
          {[...STRONG_COLORS, ...(meta.soft ? SOFT_COLORS : [])].map(([name, hex]) => (
            <button
              key={hex}
              type="button"
              role="radio"
              aria-label={name}
              title={name}
              aria-checked={look.color.toLowerCase() === hex.toLowerCase()}
              style={{ background: hex }}
              onClick={() => set({ color: hex })}
            />
          ))}
          <label className="cdes-custom" title="Any colour">
            <input type="color" aria-label="Any colour" value={look.color.toLowerCase()} onChange={(e) => set({ color: e.target.value.toUpperCase() })} />
          </label>
        </div>
        {look.design === "work" && <small className="cdes-hint">The card stays white. The colour is its accent.</small>}
        {look.design === "minimal" && <small className="cdes-hint">The card stays dark. The colour is its dot.</small>}
      </fieldset>

      {DETAIL_FIELDS[look.design].length > 0 && (
        <div className={`cdes-fields${look.design === "ticket" ? " two" : ""}`}>
          {DETAIL_FIELDS[look.design].map((f) => (
            <label key={f.key} className="field">
              <span>{f.label}</span>
              <input
                value={look.details[f.key] ?? ""}
                maxLength={f.max}
                placeholder={f.placeholder}
                onChange={(e) => setDetail(f.key, f.key === "from" || f.key === "to" ? e.target.value.toUpperCase() : e.target.value)}
              />
            </label>
          ))}
        </div>
      )}

      {meta.photo && kind !== "profile" && (
        <fieldset className="field">
          <legend>Cover photo</legend>
          {images === null ? (
            <small className="cdes-hint">Looking for photos…</small>
          ) : images.length === 0 ? (
            <small className="cdes-hint">{kind === "file" ? "This file is not a photo, so the card uses a colour instead." : "Add photos to this folder to use one as the cover."}</small>
          ) : (
            <>
              <div className="cdes-strip" role="radiogroup" aria-label="Cover photo">
                <button type="button" role="radio" aria-checked={!cover} className="none" onClick={() => set({ details: { ...look.details, cover: undefined } })}>
                  None
                </button>
                {images.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={cover?.fileId === f.id}
                    aria-label={f.name}
                    onClick={() => set({ details: { ...look.details, cover: { fileId: f.id, zoom: 1, x: 0.5, y: 0.5 } } })}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={safeImageSrc(imgSrc(f)) ?? undefined} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
              {cover && coverFile && (
                <Crop
                  key={cover.fileId}
                  src={imgSrc(coverFile)}
                  aspect={COVER_ASPECT[look.design] ?? 2}
                  cover={cover}
                  onCover={(c) => set({ details: { ...look.details, cover: c } })}
                />
              )}
            </>
          )}
        </fieldset>
      )}
    </div>
  );
}

/** Drag to move the photo, pinch or scroll to zoom. Arrow keys and + or − with the keyboard. */
function Crop({ src, aspect, cover, onCover }: { src: string; aspect: number; cover: CardCover; onCover: (c: CardCover) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const latest = useRef(cover);
  useEffect(() => {
    latest.current = cover;
  }, [cover]);

  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  /** Moves the photo by dx, dy screen pixels. */
  const move = (dx: number, dy: number) => {
    const el = box.current;
    if (!el || !natural) return;
    const c = latest.current;
    const bw = el.clientWidth, bh = el.clientHeight;
    const k = Math.max(bw / natural.w, bh / natural.h) * c.zoom;
    const ow = natural.w * k - bw, oh = natural.h * k - bh;
    latest.current = { ...c, x: ow > 0 ? clamp(c.x - dx / ow, 0, 1) : c.x, y: oh > 0 ? clamp(c.y - dy / oh, 0, 1) : c.y };
    onCover(latest.current);
  };
  const zoom = (z: number) => {
    latest.current = { ...latest.current, zoom: clamp(Math.round(z * 100) / 100, 1, 3) };
    onCover(latest.current);
  };

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: latest.current.zoom };
    }
  };
  const moveP = (e: PointerEvent) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()];
      zoom((pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.d);
    } else if (pts.current.size === 1) move(e.clientX - prev.x, e.clientY - prev.y);
  };
  const up = (e: PointerEvent) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
  };
  const wheel = (e: WheelEvent) => zoom(latest.current.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06));
  const key = (e: KeyboardEvent) => {
    const step = 16;
    const map: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (map[e.key]) {
      e.preventDefault();
      move(...map[e.key]);
    } else if (e.key === "+" || e.key === "=") zoom(latest.current.zoom + 0.1);
    else if (e.key === "-") zoom(latest.current.zoom - 0.1);
  };

  return (
    <div className="cdes-crop">
      <div
        ref={box}
        className="cdes-cropbox"
        style={{ aspectRatio: String(aspect) }}
        tabIndex={0}
        role="group"
        aria-label="Cover position. Drag to move, scroll or pinch to zoom, or use the arrow keys and + or −."
        onPointerDown={down}
        onPointerMove={moveP}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={wheel}
        onKeyDown={key}
      >
        <span className="scard-cv-host">
          <Cover src={src} cover={cover} />
        </span>
        {/* Measures the photo once, for the drag maths. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={safeImageSrc(src) ?? undefined} alt="" hidden onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
      </div>
      <label className="cdes-zoom">
        <span>Zoom</span>
        <input type="range" min={1} max={3} step={0.01} value={cover.zoom} onChange={(e) => zoom(Number(e.target.value))} />
      </label>
      <small className="cdes-hint">Drag the photo to move it. Pinch or scroll to zoom.</small>
    </div>
  );
}
