export type Folder = {
  id: string;
  name: string;
  color: string;
  files: number;
  starred: boolean;
  important: boolean;
  pinned: boolean;
  createdAt: number;
  /** The folder this one sits in. Missing or null for folders on the home screen. */
  parentId?: string | null;
  /** Bytes of every file anywhere inside it. Missing from older servers. */
  bytes?: number;
};

/** A document stored in a folder. The Drive id never reaches the browser. */
export type FileItem = {
  id: string;
  name: string;
  mime: string;
  size: number;
  createdAt: number;
};

export type Crumb = { id: string; name: string; color: string };

/** Something in the Trash: a file deleted on its own, or a folder with everything inside it. */
export type TrashItem = {
  kind: "file" | "folder";
  id: string;
  name: string;
  /** Files: MIME type. Folders: colour. */
  mime?: string;
  color?: string;
  size: number;
  /** Folders: how many files were inside. */
  files?: number;
  deletedAt: number;
  /** Where it was, for example "Residence / 2026". Empty for the home screen. */
  from: string;
};

export const TRASH_DAYS = 30;

/** Everything shown when a folder is open. */
export type FolderContents = {
  folder: Folder;
  path: Crumb[];
  folders: Folder[];
  files: FileItem[];
};

export type FolderFilter = "all" | "starred" | "important";
/** "mine" is your own order, set by dragging. */
export type FolderSort = "mine" | "az" | "za" | "newest" | "oldest" | "largest" | "most";
export type FileSort = "mine" | "newest" | "oldest" | "az" | "za" | "largest" | "smallest" | "type";

export const SORT_LABEL: Record<FolderSort | FileSort, string> = {
  mine: "Your order",
  az: "A to Z",
  za: "Z to A",
  newest: "Newest",
  oldest: "Oldest",
  largest: "Largest",
  smallest: "Smallest",
  most: "Most files",
  type: "Type",
};
export const FOLDER_SORTS: FolderSort[] = ["az", "za", "newest", "oldest", "largest", "most", "mine"];
export const FILE_SORTS: FileSort[] = ["newest", "oldest", "az", "za", "largest", "smallest", "type", "mine"];
export const isFolderSort = (v: unknown): v is FolderSort => FOLDER_SORTS.includes(v as FolderSort);
export const isFileSort = (v: unknown): v is FileSort => FILE_SORTS.includes(v as FileSort);

export const FOLDER_COLORS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: "Blue", hex: "#3D7BFA" },
  { name: "Green", hex: "#4CC764" },
  { name: "Coral", hex: "#FF5E3A" },
  { name: "Gold", hex: "#A3925A" },
  { name: "Teal", hex: "#1E7F8C" },
  { name: "Violet", hex: "#8B6CF6" },
  { name: "Pink", hex: "#F2548A" },
  { name: "Amber", hex: "#F5A524" },
  { name: "Graphite", hex: "#3A3A3C" },
];

export const MAX_NAME = 40;

export const isHexColor = (c: unknown): c is string =>
  typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);

export const safeColor = (c: unknown) => (isHexColor(c) ? c : FOLDER_COLORS[0].hex);

export const nextColor = (count: number) => FOLDER_COLORS[count % FOLDER_COLORS.length].hex;

export const filesLabel = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;

/** WCAG contrast between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const lin = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const f = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
  };
  const [x, y] = [lin(a), lin(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * Text colour for a pinned folder's tab: white or near-black, whichever reads better on the tab,
 * which is the folder colour lightened 14% toward white.
 */
export function tabInk(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c * 0.86 + 255 * 0.14);
  const tab = "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, "0")).join("");
  return contrast(tab, "#ffffff") >= contrast(tab, "#141416") ? "#ffffff" : "#141416";
}

/** Relative luminance, used to pick readable tab text on a coloured folder. */
export const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

const collator = new Intl.Collator("de", { sensitivity: "base" });

/** "mine" keeps the list as given: your own order is applied before. */
export function sortFolders(list: Folder[], sort: FolderSort) {
  if (sort === "mine") return [...list];
  const name = (a: Folder, b: Folder) => collator.compare(a.name, b.name);
  const by: Record<Exclude<FolderSort, "mine">, (a: Folder, b: Folder) => number> = {
    az: name,
    za: (a, b) => name(b, a),
    newest: (a, b) => b.createdAt - a.createdAt,
    oldest: (a, b) => a.createdAt - b.createdAt,
    largest: (a, b) => (b.bytes ?? 0) - (a.bytes ?? 0) || name(a, b),
    most: (a, b) => b.files - a.files || name(a, b),
  };
  return [...list].sort(by[sort]);
}

/** Subfolders inside an open folder follow the files' sort, as near as a folder can. */
export const folderSortFor = (s: FileSort): FolderSort => (s === "smallest" || s === "type" ? "az" : s);

const KIND_ORDER = ["application/pdf", "image/", "video/"];
const kindRank = (f: FileItem) => {
  const i = KIND_ORDER.findIndex((k) => f.mime.startsWith(k));
  return i < 0 ? KIND_ORDER.length : i;
};

/** "mine" keeps the list as given: your own order is applied before. */
export function sortFiles(list: FileItem[], sort: FileSort) {
  if (sort === "mine") return [...list];
  const name = (a: FileItem, b: FileItem) => collator.compare(a.name, b.name);
  // Files saved in the same moment (one upload) keep the order they arrived in, newest first.
  const at = new Map(list.map((f, i) => [f.id, i]));
  const arrived = (a: FileItem, b: FileItem) => at.get(a.id)! - at.get(b.id)!;
  const by: Record<Exclude<FileSort, "mine">, (a: FileItem, b: FileItem) => number> = {
    newest: (a, b) => b.createdAt - a.createdAt || arrived(a, b),
    oldest: (a, b) => a.createdAt - b.createdAt || arrived(b, a),
    az: name,
    za: (a, b) => name(b, a),
    largest: (a, b) => b.size - a.size || name(a, b),
    smallest: (a, b) => a.size - b.size || name(a, b),
    type: (a, b) => kindRank(a) - kindRank(b) || name(a, b),
  };
  return [...list].sort(by[sort]);
}

export function visibleFolders(list: Folder[], filter: FolderFilter, query: string, sort: FolderSort) {
  const q = query.trim().toLowerCase();
  return sortFolders(
    list.filter(
      (f) =>
        (filter === "all" || (filter === "starred" && f.starred) || (filter === "important" && f.important)) &&
        f.name.toLowerCase().includes(q),
    ),
    sort,
  );
}

export const nameTaken = (list: Folder[], name: string, exceptId?: string) =>
  list.some((f) => f.id !== exceptId && f.name.toLowerCase() === name.toLowerCase());

export const isImage = (mime: string) => mime.startsWith("image/");
export const isPdf = (mime: string) => mime === "application/pdf";

/** Starter folders for life in Germany. Created once, then fully editable. */
export const STARTER_FOLDERS: ReadonlyArray<Pick<Folder, "name" | "color" | "pinned" | "important">> = [
  { name: "Identity", color: "#3D7BFA", pinned: false, important: false },
  { name: "Residence", color: "#1E7F8C", pinned: true, important: true },
  { name: "Tax", color: "#A3925A", pinned: true, important: false },
  { name: "Health", color: "#4CC764", pinned: false, important: false },
  { name: "Banking", color: "#3A3A3C", pinned: true, important: false },
  { name: "Education", color: "#8B6CF6", pinned: false, important: false },
  { name: "Work", color: "#FF5E3A", pinned: false, important: false },
  { name: "Housing", color: "#F5A524", pinned: false, important: false },
  { name: "Letters & fines", color: "#F2548A", pinned: false, important: true },
];
