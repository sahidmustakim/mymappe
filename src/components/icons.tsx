import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const SearchIcon = (p: P) => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
export const PlusIcon = (p: P) => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth={2.2} {...base} aria-hidden {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const StarIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth={1.8} {...base} aria-hidden {...p}>
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
  </svg>
);
export const MoreIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </svg>
);
export const SortIcon = (p: P) => (
  <svg width="16" height="16" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
  </svg>
);
export const HomeIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z" />
  </svg>
);
export const LinkIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </svg>
);
export const CameraIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);
export const UserIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c1.5-4 4.5-5.5 8-5.5s6.5 1.5 8 5.5" />
  </svg>
);
