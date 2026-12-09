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
export const ChevronLeftIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={2.2} {...base} aria-hidden {...p}>
    <path d="m15 5-7 7 7 7" />
  </svg>
);
export const ChevronRightIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={2.2} {...base} aria-hidden {...p}>
    <path d="m9 5 7 7-7 7" />
  </svg>
);
export const CloseIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth={2.2} {...base} aria-hidden {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const DownloadIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
  </svg>
);
export const ExternalIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M14 5h5v5M19 5l-8 8M17 14v5H5V7h5" />
  </svg>
);
export const DocIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={1.8} {...base} aria-hidden {...p}>
    <path d="M7 3h7l5 5v13H7z" />
    <path d="M14 3v5h5" />
  </svg>
);
export const FilesIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M8 3h6l4 4v10H8z" />
    <path d="M14 3v4h4M5 7v14h10" />
  </svg>
);
export const FolderUpIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M3 7.5V18a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8l-2-2.5H4a1 1 0 0 0-1 1z" />
    <path d="M12 16v-5M9.5 13.2 12 10.7l2.5 2.5" />
  </svg>
);
export const FolderPlusIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M3 7.5V18a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8l-2-2.5H4a1 1 0 0 0-1 1z" />
    <path d="M12 10.5v6M9 13.5h6" />
  </svg>
);
export const PhotoIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" />
  </svg>
);
export const ScanIcon = (p: P) => (
  <svg width="24" height="24" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
    <path d="M7.5 12h9" />
  </svg>
);
export const UploadIcon = (p: P) => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth={2.1} {...base} aria-hidden {...p}>
    <path d="M12 16V5M7 9.5l5-5 5 5M5 20h14" />
  </svg>
);
export const TrashIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M4 7h16M9 7V4.8c0-.4.4-.8.8-.8h4.4c.4 0 .8.4.8.8V7M6.5 7l.9 12.2c.1.9.8 1.8 1.8 1.8h5.6c1 0 1.7-.9 1.8-1.8L17.5 7" />
  </svg>
);
export const RestoreIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" />
    <path d="M4 4v4.5h4.5" />
  </svg>
);
export const MoveIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M3 7.5V18a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8l-2-2.5H4a1 1 0 0 0-1 1z" />
    <path d="M10 13.5h5.5M13 11l2.5 2.5L13 16" />
  </svg>
);
export const CheckCircleIcon = (p: P) => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m8.5 12.2 2.4 2.4 4.6-4.8" />
  </svg>
);
export const CheckIcon = (p: P) => (
  <svg width="14" height="14" viewBox="0 0 24 24" strokeWidth={2.6} {...base} aria-hidden {...p}>
    <path d="m5 12 5 5 9-10" />
  </svg>
);
export const WarnIcon = (p: P) => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M12 9v4M12 17h.01" />
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0" />
  </svg>
);
export const DetailsIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
);
export const CopyIcon = (p: P) => (
  <svg width="16" height="16" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <rect x="9" y="9" width="12" height="12" rx="3" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </svg>
);
export const ShieldIcon = (p: P) => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
export const QrIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth={1.9} {...base} aria-hidden {...p}>
    <rect x="4" y="4" width="6" height="6" rx="1.2" />
    <rect x="14" y="4" width="6" height="6" rx="1.2" />
    <rect x="4" y="14" width="6" height="6" rx="1.2" />
    <path d="M14 14h2.5v2.5M20 14v.01M14 20h.01M17 20h3v-3" />
  </svg>
);
export const TorchIcon = (p: P) => (
  <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M8 2h8l-1 6H9L8 2zM9 8v13h6V8M12 12v3" />
  </svg>
);
export const GlobeIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z" />
  </svg>
);
export const BankIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />
  </svg>
);
export const WifiIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.5v.01" />
  </svg>
);
export const TextIcon = (p: P) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <path d="M5 6h14M5 11h14M5 16h9" />
  </svg>
);
export const LockIcon = (p: P) => (
  <svg width="16" height="16" viewBox="0 0 24 24" strokeWidth={2} {...base} aria-hidden {...p}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
