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
export type FolderSort = "az" | "newest" | "mine";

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

/** Relative luminance, used to pick readable tab text on a coloured folder. */
export const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

const collator = new Intl.Collator("de", { sensitivity: "base" });

/** "mine" keeps the list as given: your own order is applied before. */
export function sortFolders(list: Folder[], sort: FolderSort) {
  if (sort === "mine") return [...list];
  return [...list].sort(
    sort === "az" ? (a, b) => collator.compare(a.name, b.name) : (a, b) => b.createdAt - a.createdAt,
  );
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
