"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  filesLabel,
  nameTaken,
  nextColor,
  sortFolders,
  sortFiles,
  folderSortFor,
  visibleFolders,
  isFileSort,
  isFolderSort,
  FILE_SORTS,
  FOLDER_SORTS,
  SORT_LABEL,
  type FileSort,
  type Crumb,
  type FileItem,
  type Folder,
  type FolderContents,
  type FolderFilter,
  type FolderSort,
  type TrashItem,
} from "@/lib/folders";
import { fromDrop, fromFolderInput, uploadTree, withType, type PickedFile } from "@/lib/folder-upload";
import { createDemoStore } from "@/lib/storage/demo-store";
import { createDriveStore } from "@/lib/storage/drive-store";
import type { FolderStore } from "@/lib/storage/types";
import { cleanFileName, formatBytes } from "@/lib/uploads";
import { DownloadIcon, LinkIcon, HomeIcon, MoveIcon, PlusIcon, RestoreIcon, SearchIcon, SortIcon, TrashIcon, UploadIcon, UserIcon, ChevronRightIcon, QrIcon } from "@/components/icons";
import ConfirmSheet from "@/components/files/ConfirmSheet";
import SelectBar from "@/components/files/SelectBar";
import TrashView from "@/components/files/TrashView";
import StatsView from "@/components/stats/StatsView";
import { downloadFolder } from "@/lib/folder-download";
import { kindOf, type Inventory, type Kind } from "@/lib/inventory";
import Peek from "@/components/files/Peek";
import type { FolderPeek } from "@/components/folders/FolderTile";
import { captureFlip, emptyAll, flyToBin, popOut, shred } from "@/lib/motion";
import FolderIcon from "@/components/folders/FolderIcon";
import FolderTile from "@/components/folders/FolderTile";
import FolderMenu, { type MenuAction } from "@/components/folders/FolderMenu";
import ShareSheet, { coverSrcOf, type ShareTarget } from "@/components/share/ShareSheet";
import SharesView from "@/components/share/SharesView";
import { applyOrder, mergeOrder, type Orders } from "@/lib/order";
import { useArrange } from "@/lib/arrange";
import ProfileView, { useToday, type ProfilePage } from "@/components/profile/ProfileView";
import { daysUntil, dueSoon, expiryText, itemTitle, niceDate, sectionOf, type ProfileItem } from "@/lib/profile";
import { shareState, type Profile, type Share } from "@/lib/shares";
import NameField from "@/components/folders/NameField";
import PinnedShelf from "@/components/folders/PinnedShelf";
import AddSheet, { type AddKind } from "@/components/files/AddSheet";
import FileViewer from "@/components/files/FileViewer";
import type { Destination, SaveOutcome } from "@/components/files/SavedTo";
import SmartScan from "@/components/smart/SmartScan";
import SortLetter from "@/components/smart/SortLetter";
import QrScanner from "@/components/qr/QrScanner";
import { FileGlyph } from "@/components/files/FileCard";
import { isImage, warmUp } from "@/lib/smart/ocr";
import { isPdfFile } from "@/lib/pdf";
import type { Line } from "@/lib/smart/extract";
import PdfReader from "@/components/smart/PdfReader";
import type { FoundFile } from "@/lib/smart/notes";
import FolderPicker from "@/components/files/FolderPicker";
import FolderView from "@/components/files/FolderView";
import Menu, { type MenuItem } from "@/components/files/Menu";
import Sheet from "@/components/files/Sheet";
import AskPanel, { SparkIcon } from "@/components/ask/AskPanel";
import AskSettingsSheet from "@/components/ask/AskSettingsSheet";
import PickerStyleSheet from "@/components/date/PickerStyleSheet";
import { REMINDER_EVENT } from "@/components/ask/Explained";
import { DEFAULTS as ASK_DEFAULTS, loadAskSettings, saveAskSettings, type AskSettings } from "@/lib/ask/settings";
import type { AskSource, AskStatus, Reminder } from "@/lib/ask/types";

/** progress (0–1) marks a running task: the toast stays up and shows a bar until the next message. */
type Toast = { id: number; msg: string; undo?: () => void; progress?: number; show?: () => void };
type Picker = { title: string; action: string; current?: string | null; start?: Crumb[]; onPick: (c: Crumb) => void };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const folderFromUrl = () => {
  const f = new URLSearchParams(window.location.search).get("f");
  return f && UUID.test(f) ? f : null;
};
const viewInUrl = () => {
  const v = new URLSearchParams(window.location.search).get("view");
  return v === "trash" || v === "shares" || v === "profile" || v === "stats" ? v : null;
};
const profilePageFromUrl = (): ProfilePage => {
  const s = new URLSearchParams(window.location.search).get("s");
  return s === "card" || (s && sectionOf(s)) ? (s as ProfilePage) : null;
};
const trashInUrl = () => viewInUrl() === "trash";

/** Runs work over items, a few at a time, so many deletions do not flood the server. */
async function each<T>(items: T[], fn: (t: T) => Promise<unknown>, n = 4) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    for (let t = queue.shift(); t !== undefined; t = queue.shift()) await fn(t);
  }));
}

/** Menu items for a sort order: one tick on the current one, your own order set apart at the end. */
function sortItems<K extends FolderSort | FileSort>(keys: K[], current: K, pick: (k: K) => void): MenuItem[] {
  const items: MenuItem[] = [];
  for (const k of keys) {
    if (k === "mine") items.push("divider");
    items.push({ label: SORT_LABEL[k], checked: k === current, onSelect: () => pick(k) });
  }
  return items;
}

const KIND_WORD: Record<Kind, [string, string]> = {
  pdf: ["PDF", "PDFs"],
  image: ["photo", "photos"],
  video: ["video", "videos"],
  doc: ["document", "documents"],
  other: ["other file", "other files"],
};

export type DashboardUser = { name: string; email: string; picture: string | null };

const KEEP_KEY = "mappe:keep-original";
/** Sort orders you picked, kept on this device. */
const SORT_HOME_KEY = "mappe:sort:home";
const SORT_FILES_KEY = "mappe:sort:files";
/** Smart scan reads photo uploads on this device. On unless turned off. */
const SMART_KEY = "mappe:smart-scan";
/** A scan longer than this is saved without reading it. */
const SMART_MAX_PAGES = 6;

export default function Dashboard({ mode = "demo", user }: { mode?: "demo" | "drive"; user?: DashboardUser }) {
  const store = useMemo<FolderStore | null>(
    () => (typeof window === "undefined" ? null : mode === "drive" ? createDriveStore() : createDemoStore()),
    [mode],
  );
  const [account, setAccount] = useState(false);
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [smartOn, setSmartOn] = useState(true);
  const [smart, setSmart] = useState<{ key: number; images: File[]; pdf?: File; preread?: { lines: Line[]; preview: Blob; name: string }; saved: Promise<FileItem | null>; to?: Destination } | null>(null);
  /** A PDF open in the reading screen (v0.9.1). */
  const [pdfRead, setPdfRead] = useState<{ key: number; pdf: File; saved: Promise<FileItem | null>; to?: Destination } | null>(null);
  const [qrStart, setQrStart] = useState<{ text: string; image: Blob; source: string } | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [filter, setFilter] = useState<FolderFilter>("all");
  const [sort, setSort] = useState<FolderSort>("az");
  /** How files and subfolders are ordered inside every folder. */
  const [fileSort, setFileSort] = useState<FileSort>("newest");
  const saveSort = useCallback((v: FolderSort) => {
    setSort(v);
    localStorage.setItem(SORT_HOME_KEY, v);
  }, []);
  const saveFileSort = useCallback((v: FileSort) => {
    setFileSort(v);
    localStorage.setItem(SORT_FILES_KEY, v);
  }, []);
  const [query, setQuery] = useState("");
  const [qr, setQr] = useState(false);
  const [letter, setLetter] = useState(false);
  /** Files whose name or read text matches the search, with the query they belong to. */
  const [found, setFound] = useState<{ q: string; files: FoundFile[] } | null>(null);
  /** A search result to open once its folder has loaded. */
  const openAfter = useRef<string | null>(null);
  /** A file that was just added, marked in its folder for a few seconds. */
  const [fresh, setFresh] = useState<string | null>(null);
  /** What to say about an upload once the reading screen on top of it closes. */
  const held = useRef<((quiet: boolean) => void) | null>(null);
  const reading = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [draftColor, setDraftColor] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [dropping, setDropping] = useState<string | null>(null);
  /** Files dragged over the home screen: how many items (0 when none). */
  const [homeDrop, setHomeDrop] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [greeting, setGreeting] = useState("Hello");

  /* v0.3: open folders, files, the add sheet and pickers. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [view, setView] = useState<FolderContents | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [renaming, setRenaming] = useState<FileItem | null>(null);
  /** The open context menu. Its items are built when it opens, not while drawing. */
  const [ctx, setCtx] = useState<{ x: number; y: number; label: string; items: MenuItem[] } | null>(null);

  /* v0.4: selecting many, and the Trash. */
  const [selecting, setSelecting] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [trashOpen, setTrashOpen] = useState(false);
  const [trash, setTrash] = useState<TrashItem[] | null>(null);
  const [trashCount, setTrashCount] = useState(0);
  const [sharesOpen, setSharesOpen] = useState(false);
  const [shares, setShares] = useState<Share[] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  /* v0.6: the private profile. Loaded with the home screen for expiry reminders. */
  const [profileOpen, setProfileOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [inv, setInv] = useState<Inventory | null>(null);
  /** The folder being downloaded as a ZIP. */
  const [zipping, setZipping] = useState<string | null>(null);
  /** The file being held to look at. */
  const [peek, setPeek] = useState<FileItem | null>(null);
  const [profilePage, setProfilePage] = useState<ProfilePage>(null);
  const [items, setItems] = useState<ProfileItem[] | null>(null);
  const today = useToday();
  const [shareSheet, setShareSheet] = useState<{ target: ShareTarget; existing: Share | null } | null>(null);
  /* v0.9: your own order of lists, by key. */
  const [orders, setOrders] = useState<Orders>({});
  /* v1.0: Ask Mappe. */
  const [askOpen, setAskOpen] = useState(false);
  const [askSheet, setAskSheet] = useState(false);
  const [pickerSheet, setPickerSheet] = useState(false);
  const [askSettings, setAskSettings] = useState<AskSettings>(ASK_DEFAULTS);
  const [askStatus, setAskStatus] = useState<AskStatus | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [confirm, setConfirm] = useState<{ title: string; body: string; action: string; run: () => void } | null>(null);
  const filesRef = useRef<HTMLDivElement>(null);
  const trashRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<string | null>(null);
  const flipPending = useRef<(() => void) | null>(null);

  const grid = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const arriving = useRef<string | null>(null);
  const lastTap = useRef<{ id: string | null; t: number }>({ id: null, t: 0 });
  const openTimer = useRef(0);
  const openRef = useRef<string | null>(null);
  /** Where the next system file picker result goes. */
  const pending = useRef<{ folderId: string | null; scan?: boolean; known?: Crumb }>({ folderId: null });

  const say = useCallback((msg: string, undo?: () => void, progress?: number) => setToast({ id: Date.now(), msg, undo, progress }), []);
  /** Closes a reading screen, then says where the file went unless that screen already did. */
  const endReading = useCallback((told = false) => {
    reading.current = false;
    held.current?.(told);
    held.current = null;
  }, []);

  /** Drive storage used. Refreshed after deleting for good, which frees space. */
  const loadUsage = useCallback(() => {
    if (mode !== "drive") return;
    fetch("/api/drive/quota", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((q: { used: number; limit: number } | null) => q && setUsage(q))
      .catch(() => {});
  }, [mode]);

  useEffect(() => {
    store
      ?.list()
      .then((loaded) => {
        setFolders(loaded);
        store.inventory().then(setInv, () => {});
        const h = new Date().getHours();
        const first = user?.name.split(" ")[0];
        const g = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
        setGreeting(first ? `${g}, ${first}` : g);
        setKeepOriginal(localStorage.getItem(KEEP_KEY) === "1");
        setSmartOn(localStorage.getItem(SMART_KEY) !== "0");
        setAskSettings(loadAskSettings());
        const savedHome = localStorage.getItem(SORT_HOME_KEY);
        const savedFiles = localStorage.getItem(SORT_FILES_KEY);
        if (isFolderSort(savedHome)) setSort(savedHome);
        if (isFileSort(savedFiles)) setFileSort(savedFiles);
      })
      .catch(() => {
        setFolders([]);
        setToast({ id: Date.now(), msg: "Could not load your folders. Try reloading the page." });
      });
    if (mode === "drive") loadUsage();
    store?.listTrash().then((t) => setTrashCount(t.length), () => {});
    store?.listProfileItems().then(setItems, () => {});
    store?.listReminders().then(setReminders, () => {});
    if ("chrome" in window) document.documentElement.classList.add("lgx");
  }, [store, mode, user, loadUsage]);

  useEffect(() => {
    if (!toast || toast.progress !== undefined) return;
    const t = window.setTimeout(() => setToast(null), toast.undo || toast.show ? 6000 : 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  /* Navigation between home and folders. The folder lives in the address (?f=…), so Back and reload work. */
  const go = useCallback((id: string | null, push = true) => {
    window.clearTimeout(openTimer.current);
    setMenu(null);
    setCtx(null);
    setViewer(null);
    setEditing(null);
    setDraftColor(null);
    setSelected(null);
    setDropping(null);
    setSelecting(false);
    setChecked(new Set());
    setTrashOpen(false);
    setSharesOpen(false);
    setProfileOpen(false);
    setStatsOpen(false);
    if (openRef.current !== id) setView(null);
    openRef.current = id;
    setOpenId(id);
    if (push) window.history.pushState(null, "", id ? `/app?f=${id}` : "/app");
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const loadTrash = useCallback(() => {
    store
      ?.listTrash()
      .then((t) => {
        setTrash(t);
        setTrashCount(t.length);
      })
      .catch(() => setTrash([]));
  }, [store]);

  const goShares = useCallback(
    (push = true) => {
      go(null, false);
      setSharesOpen(true);
      if (push) window.history.pushState(null, "", "/app?view=shares");
      store?.listShares().then(setShares, () => setShares([]));
      store?.getProfile().then(setProfile, () => {});
    },
    [go, store],
  );

  const goProfile = useCallback(
    (page: ProfilePage = null, push = true) => {
      go(null, false);
      setProfileOpen(true);
      setProfilePage(page);
      if (push) window.history.pushState(null, "", page ? `/app?view=profile&s=${page}` : "/app?view=profile");
      store?.listProfileItems().then(setItems, () => setItems((cur) => cur ?? []));
      store?.getProfile().then(setProfile, () => {});
    },
    [go, store],
  );

  useEffect(() => {
    const add = (e: Event) => {
      const r = (e as CustomEvent<Reminder>).detail;
      setReminders((all) => [...all.filter((x) => x.id !== r.id), r].sort((a, b) => a.date.localeCompare(b.date)));
    };
    window.addEventListener(REMINDER_EVENT, add);
    return () => window.removeEventListener(REMINDER_EVENT, add);
  }, []);

  const openAsk = useCallback(() => {
    setAskOpen(true);
    store?.askStatus().then(setAskStatus, () => {});
  }, [store]);

  const openSource = useCallback(
    (src: AskSource) => {
      if (src.kind === "profile") return goProfile((src.section ?? null) as ProfilePage);
      if (!src.folderId) return;
      setAskOpen(false);
      openAfter.current = src.id;
      go(src.folderId);
    },
    [go, goProfile],
  );

  const goStats = useCallback(
    (push = true) => {
      go(null, false);
      setStatsOpen(true);
      if (push) window.history.pushState(null, "", "/app?view=stats");
      store?.inventory().then(setInv, () => setInv({ folders: [], files: [] }));
    },
    [go, store],
  );

  const goTrash = useCallback(
    (push = true) => {
      go(null, false);
      setTrashOpen(true);
      setTrash(null);
      loadTrash();
      if (push) window.history.pushState(null, "", "/app?view=trash");
    },
    [go, loadTrash],
  );

  useEffect(() => {
    // Opening a link to a folder (or reloading inside one): show it once the page is ready.
    const fromUrl = folderFromUrl();
    const byUrl = () => {
      const v = viewInUrl();
      if (v === "trash") goTrash(false);
      else if (v === "shares") goShares(false);
      else if (v === "profile") goProfile(profilePageFromUrl(), false);
      else if (v === "stats") goStats(false);
      else go(folderFromUrl(), false);
    };
    const t = fromUrl || viewInUrl() ? window.setTimeout(byUrl, 0) : 0;
    const pop = byUrl;
    window.addEventListener("popstate", pop);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("popstate", pop);
    };
  }, [go, goTrash, goShares, goProfile, goStats]);

  // Search also looks inside files: names, and the text Smart scan read from them.
  useEffect(() => {
    const q = query.trim();
    if (!store || q.length < 2) return;
    let live = true;
    const t = window.setTimeout(() => {
      store.searchFiles(q).then(
        (files) => live && setFound({ q, files }),
        () => live && setFound({ q, files: [] }),
      );
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [query, store]);

  useEffect(() => {
    if (!openId || !store) return;
    let live = true;
    store
      .open(openId)
      .then((c) => live && setView(c))
      .catch((e: unknown) => {
        if (!live) return;
        say(e instanceof Error && e.message !== "Signed out" ? e.message : "Could not open that folder");
        go(null, false);
        window.history.replaceState(null, "", "/app");
      });
    return () => {
      live = false;
    };
  }, [openId, store, go, say]);

  /** Reloads the home list and the open folder, for true counts after uploads and moves. */
  const refresh = useCallback(async () => {
    if (!store) return;
    const id = openRef.current;
    const [home, v] = await Promise.all([store.list(), id ? store.open(id).catch(() => null) : null]);
    setFolders(home);
    store.inventory().then(setInv, () => {});
    if (v && v.folder.id === openRef.current) setView(v);
  }, [store]);

  /** Saves in the background; if the server refuses, show why and reload the true state. */
  const persist = useCallback(
    (work: Promise<unknown> | undefined) => {
      work?.catch((e: unknown) => {
        say(e instanceof Error && e.message !== "Signed out" ? e.message : "Could not save. Reloading your folders.");
        void refresh().catch(() => {});
      });
    },
    [refresh, say],
  );

  /* FLIP: record where tiles are, let React re-render, then glide each tile from old to new spot. */
  const capture = useCallback((newId?: string) => {
    const map = new Map<string, DOMRect>();
    grid.current?.querySelectorAll<HTMLElement>("[data-tile]").forEach((el) => map.set(el.dataset.tile!, el.getBoundingClientRect()));
    before.current = map;
    arriving.current = newId ?? null;
  }, []);

  useLayoutEffect(() => {
    const prev = before.current;
    if (!prev || !grid.current) return;
    before.current = null;
    const newId = arriving.current;
    arriving.current = null;
    if (reducedMotion()) return;
    grid.current.querySelectorAll<HTMLElement>("[data-tile]").forEach((el) => {
      const id = el.dataset.tile!;
      const from = prev.get(id) ?? (id === newId ? prev.get("draft") : undefined);
      const to = el.getBoundingClientRect();
      const opts = { duration: 620, easing: "cubic-bezier(.22,.9,.24,1)" };
      if (from) {
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        if (Math.abs(dx) + Math.abs(dy) > 1) {
          el.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 5 }, { transform: "none", zIndex: 5 }], opts);
        }
      } else {
        el.animate([{ opacity: 0, transform: "scale(.92) translateY(12px)" }, { opacity: 1, transform: "none" }], { ...opts, duration: 420 });
      }
      if (id === newId) {
        window.setTimeout(
          () =>
            el.animate(
              [{ boxShadow: "0 0 0 2px #3D7BFA, 0 0 0 0 rgba(61,123,250,.45)" }, { boxShadow: "0 0 0 2px #3D7BFA, 0 0 0 14px rgba(61,123,250,0)" }],
              { duration: 700, easing: "ease-out" },
            ),
          600,
        );
      }
    });
  });

  useLayoutEffect(() => {
    const play = flipPending.current;
    flipPending.current = null;
    play?.();
  });

  const list = useMemo(() => folders ?? [], [folders]);
  /** Home folders in your own order (new ones first, newest first). */
  const mine = useMemo(() => applyOrder(sortFolders(list, "newest"), orders.home, (f) => f.id), [list, orders.home]);
  const shown = useMemo(() => (sort === "mine" ? visibleFolders(mine, filter, query, "mine") : visibleFolders(list, filter, query, sort)), [list, mine, filter, query, sort]);
  /** The open folder with its subfolders and files in your own order. */
  const shownView = useMemo(
    () =>
      view && {
        ...view,
        folders:
          fileSort === "mine"
            ? applyOrder(view.folders, orders[`folders:${view.folder.id}`], (f) => f.id)
            : sortFolders(view.folders, folderSortFor(fileSort)),
        files: fileSort === "mine" ? applyOrder(view.files, orders[`files:${view.folder.id}`], (f) => f.id) : sortFiles(view.files, fileSort),
      },
    [view, orders, fileSort],
  );

  /** For each folder: previews of what is inside (subfolders too) and a line such as "5 photos · 2 PDFs". */
  const peeks = useMemo(() => {
    const out = new Map<string, FolderPeek>();
    if (!inv || !store) return out;
    const parent = new Map(inv.folders.map((f) => [f.id, f.parentId]));
    const inside = new Map<string, Inventory["files"]>();
    for (const file of inv.files) {
      for (let id: string | null | undefined = file.folderId, n = 0; id && n < 20; id = parent.get(id), n++) {
        const l = inside.get(id);
        if (l) l.push(file);
        else inside.set(id, [file]);
      }
    }
    for (const [id, list] of inside) {
      const newest = [...list].sort((a, b) => b.createdAt - a.createdAt);
      const thumbs = newest.map((x) => store.thumbUrl(x)).filter((u): u is string => !!u).slice(0, 3);
      const count = new Map<Kind, number>();
      for (const x of list) {
        const k = kindOf(x.mime, x.name);
        count.set(k, (count.get(k) ?? 0) + 1);
      }
      const summary = [...count.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, n]) => `${n} ${KIND_WORD[k][n === 1 ? 0 : 1]}`)
        .join(" · ");
      out.set(id, { thumbs, summary });
    }
    return out;
  }, [inv, store]);

  // Opens a search result once its folder is on screen.
  useEffect(() => {
    const id = openAfter.current;
    if (!id || !shownView) return;
    const i = shownView.files.findIndex((f) => f.id === id);
    openAfter.current = null;
    if (i >= 0) setViewer(i);
  }, [shownView]);
  // Brings a file that was just added into view, and unmarks it after a few seconds.
  useEffect(() => {
    if (!fresh || !shownView?.files.some((f) => f.id === fresh)) return;
    document.querySelector(`[data-key="${CSS.escape(fresh)}"]`)?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "instant" : "smooth" });
    const t = window.setTimeout(() => setFresh(null), 5000);
    return () => window.clearTimeout(t);
  }, [fresh, shownView]);
  /** Folders at the level on screen: home, or inside the open folder. */
  const scope = useMemo(() => (openId ? (view?.folders ?? []) : list), [openId, view, list]);
  const byId = useCallback(
    (id: string) => list.find((f) => f.id === id) ?? view?.folders.find((f) => f.id === id) ?? (view?.folder.id === id ? view.folder : undefined),
    [list, view],
  );
  const totalFiles = list.reduce((a, f) => a + f.files, 0);
  const counts = { all: list.length, starred: list.filter((f) => f.starred).length, important: list.filter((f) => f.important).length };

  /** Applies a change to a folder wherever it is shown. */
  const setFolder = useCallback((id: string, fn: (f: Folder) => Folder | null) => {
    const apply = (arr: Folder[]) => arr.flatMap((x) => (x.id === id ? (fn(x) ?? []) : [x]));
    setFolders((cur) => (cur ? apply(cur) : cur));
    setView((v) => (v ? { ...v, folders: apply(v.folders), folder: v.folder.id === id ? (fn(v.folder) ?? v.folder) : v.folder } : v));
  }, []);

  const patch = useCallback(
    (id: string, p: Partial<Folder>, flip = false) => {
      const f = byId(id);
      if (!f) return;
      const next = { ...f, ...p };
      if (flip) capture();
      setFolder(id, () => next);
      persist(store?.upsert(next));
    },
    [byId, capture, persist, setFolder, store],
  );

  const startDraft = () => {
    setMenu(null);
    if (draftColor) return;
    setEditing(null);
    if (!openId) {
      setFilter("all");
      setQuery("");
    }
    capture();
    setDraftColor(openId && view ? view.folder.color : nextColor(list.length));
    requestAnimationFrame(() =>
      (openId ? grid.current : trayRef.current)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: openId ? "center" : "start" }),
    );
  };

  const commitDraft = (name: string, fromBlur: boolean) => {
    if (!draftColor) return true;
    if (!name) {
      capture();
      setDraftColor(null);
      return true;
    }
    if (nameTaken(scope, name)) {
      if (fromBlur) {
        capture();
        setDraftColor(null);
        say("A folder with that name already exists here");
        return true;
      }
      return false;
    }
    const f: Folder = {
      id: crypto.randomUUID(),
      name,
      color: draftColor,
      files: 0,
      starred: false,
      important: false,
      pinned: false,
      createdAt: Date.now(),
      parentId: openId,
    };
    capture(f.id);
    if (openId) setView((v) => (v ? { ...v, folders: [...v.folders, f] } : v));
    else setFolders((cur) => [...(cur ?? []), f]);
    setDraftColor(null);
    persist(store?.upsert(f));
    say(`“${name}” created`);
    return true;
  };

  const commitRename = (id: string, name: string, fromBlur: boolean) => {
    const f = byId(id);
    if (!f) return true;
    if (!name || name === f.name) {
      setEditing(null);
      return true;
    }
    if (nameTaken(scope, name, id)) {
      if (fromBlur) {
        setEditing(null);
        say("A folder with that name already exists here");
        return true;
      }
      return false;
    }
    setEditing(null);
    patch(id, { name }, true);
    say("Renamed");
    return true;
  };

  const remove = async (id: string) => {
    const f = byId(id);
    if (!f) return;
    const nested = !!openId;
    const i = (nested ? (view?.folders ?? []) : list).findIndex((x) => x.id === id);
    const tile = document.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`);
    persist(store?.remove(id));
    await flyToBin(tile ? [tile] : []);
    if (tile) tile.style.visibility = "";
    capture();
    setFolder(id, () => null);
    setTrashCount((n) => n + 1);
    if (selected === id) setSelected(null);
    say(`“${f.name}” moved to Trash`, () => {
      setTrashCount((n) => Math.max(0, n - 1));
      capture(f.id);
      const put = (arr: Folder[]) => {
        const next = [...arr];
        next.splice(Math.min(Math.max(i, 0), next.length), 0, f);
        return next;
      };
      if (nested) setView((v) => (v && v.folder.id === f.parentId ? { ...v, folders: put(v.folders) } : v));
      else setFolders((cur) => put(cur ?? []));
      persist(store?.upsert(f));
      say("Folder restored");
    });
  };

  /** Opens a folder with one of its files marked. */
  const showIn = useCallback(
    (folderId: string, fileId: string | null) => {
      setFresh(fileId);
      setQuery("");
      go(folderId);
    },
    [go],
  );

  const addFiles = useCallback(
    async (id: string, picked: File[], scan = false, read: boolean | "pdf" = false, known?: Crumb): Promise<boolean> => {
      const files = picked.map(withType);
      // known: a folder that is not on screen, such as one just created or one inside another folder.
      const f = byId(id) ?? known;
      if (!f || !store || !files.length) return false;
      const live = store.kind === "google-drive";
      // Smart scan reads one photo from the library, or the pages of one camera scan, while the upload runs.
      const readable = read === true && smartOn && files.every(isImage) && (scan ? files.length <= SMART_MAX_PAGES : files.length === 1);
      // v0.9: one PDF is read too (its text, and its scanned pages like photos).
      const readPdfFile = !!read && smartOn && !scan && files.length === 1 && isPdfFile(files[0]);
      const folder: Crumb = { id, name: f.name, color: f.color };
      let settle: (o: SaveOutcome) => void = () => {};
      if (readable || readPdfFile) {
        const to: Destination = { folder, done: new Promise<SaveOutcome>((ok) => (settle = ok)) };
        const saved = to.done.then((o) => o.file);
        held.current = null;
        reading.current = true;
        if (readPdfFile) setPdfRead({ key: Date.now(), pdf: files[0], saved, to });
        else setSmart({ key: Date.now(), images: files, saved, to });
      }
      if (live && !readable && !readPdfFile) say(scan && !keepOriginal ? "Preparing scan…" : files.length === 1 ? `Uploading ${files[0].name}…` : `Uploading ${files.length} files…`, undefined, 0);
      let result;
      try {
        result = await store.addFiles(id, files, {
          scan,
          keepOriginal,
          onProgress: (done, total) => live && total > 1 && done < total && say(`Uploading ${done + 1} of ${total} to ${f.name}…`, undefined, done / total),
        });
      } catch {
        settle({ state: "failed", file: null });
        if (live) say("Upload failed. Try again.");
        return false;
      }
      settle({ state: result.saved ? "saved" : result.skipped ? "there" : "failed", file: result.added[0] ?? null });
      if (result.saved) {
        await refresh().catch(() => {});
        const el = document.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`);
        if (el && !reducedMotion()) el.animate([{ transform: "scale(1)" }, { transform: "scale(1.045)" }, { transform: "scale(1)" }], { duration: 460 });
      }
      // A scan is renamed when it becomes a PDF, so use the name it was saved under.
      const what = result.saved === 1 ? (files.length === 1 ? (result.added[0]?.name ?? files[0].name) : "1 file") : `${result.saved} files`;
      const dupes = result.skipped ? `${result.skipped} already there, skipped` : "";
      const msg =
        !result.saved
          ? dupes ? `Nothing new: ${dupes}` : "Upload failed. Files can be up to 1 GB."
          : `Added ${what} to ${f.name}${result.note ? ` (${result.note})` : ""}${dupes ? `, ${dupes}` : ""}${result.failed ? `, ${result.failed} failed` : ""}`;
      const first = result.added[0]?.id ?? null;
      const tell = (quiet: boolean) => {
        const here = openRef.current === id;
        if (here) setFresh(first);
        const show = here || !(result.saved || result.skipped) ? undefined : () => showIn(id, first);
        if (!quiet) setToast({ id: Date.now(), msg, show });
      };
      if ((readable || readPdfFile) && reading.current) held.current = tell;
      else tell(false);
      return result.saved > 0 || !!result.skipped;
    },
    [byId, keepOriginal, refresh, say, showIn, smartOn, store],
  );

  /** Uploads a whole folder, keeping its subfolders. parentId null puts it on the home screen. */
  const uploadFolder = useCallback(
    async (parentId: string | null, picked: PickedFile[]) => {
      if (!store || !picked.length) return;
      const color = parentId ? (byId(parentId)?.color ?? nextColor(list.length)) : nextColor(list.length);
      say(`Uploading ${filesLabel(picked.length)}…`, undefined, 0);
      try {
        const r = await uploadTree(store, parentId, picked, color, { keepOriginal, onStatus: (m, pr) => say(`${m}…`, undefined, pr) });
        await refresh().catch(() => {});
        const parts = [
          r.saved ? `Added ${filesLabel(r.saved)}${r.folders ? ` in ${r.folders} ${r.folders === 1 ? "folder" : "folders"}` : ""}` : "Nothing was added",
          r.dupes ? `${r.dupes} already there, skipped` : "",
          r.skipped ? `${r.skipped} skipped` : "",
          r.failed ? `${r.failed} failed` : "",
        ];
        say(parts.filter(Boolean).join(" · "));
      } catch (e) {
        say(e instanceof Error && e.message !== "Signed out" ? e.message : "Upload stopped");
        void refresh().catch(() => {});
      }
    },
    [byId, keepOriginal, list.length, refresh, say, store],
  );

  /** Asks where loose files should go when they were not dropped or pasted onto a folder. */
  const askFolderFor = useCallback(
    (files: File[]) =>
      setPicker({
        title: `Add ${filesLabel(files.length)} to which folder?`,
        action: "Add",
        onPick: (c) => {
          setPicker(null);
          void addFiles(c.id, files, false, false, c);
        },
      }),
    [addFiles],
  );

  /** A drop onto a folder (or, with null, onto the open folder or home). Dropped folders keep their structure. */
  const dropData = useCallback(
    (id: string | null, dt: DataTransfer) => {
      // Read everything now: the browser empties the DataTransfer once the drop event ends.
      const files = Array.from(dt.files);
      const tree = fromDrop(dt);
      void tree.then((picked) => {
        const target = id ?? openRef.current;
        if (picked) return uploadFolder(target, picked);
        if (!files.length) return;
        if (target) return void addFiles(target, files);
        askFolderFor(files);
      });
    },
    [addFiles, askFolderFor, uploadFolder],
  );

  /** Tap opens a folder; a second tap within 340 ms renames it instead. */
  const tap = (id: string) => {
    const now = performance.now();
    window.clearTimeout(openTimer.current);
    if (lastTap.current.id === id && now - lastTap.current.t < 340) {
      lastTap.current = { id: null, t: 0 };
      setSelected(id);
      if (!draftColor) setEditing(id);
      return;
    }
    lastTap.current = { id, t: now };
    setSelected(id);
    openTimer.current = window.setTimeout(() => go(id), 300);
  };

  const openMenu = (id: string, x: number, y: number) => {
    window.clearTimeout(openTimer.current);
    setSelected(id);
    setMenu({ id, x, y });
  };

  const onMenuAction = (a: MenuAction) => {
    if (!menu) return;
    const f = byId(menu.id);
    setMenu(null);
    if (!f) return;
    if (a === "open") go(f.id);
    if (a === "rename") setEditing(f.id);
    if (a === "star") patch(f.id, { starred: !f.starred }, filter === "starred");
    if (a === "pin") {
      patch(f.id, { pinned: !f.pinned });
      say(f.pinned ? "Removed from shelf" : "Pinned to shelf");
    }
    if (a === "important") patch(f.id, { important: !f.important }, filter === "important");
    if (a === "delete") void remove(f.id);
  };

  /** The folder and everything in it as one ZIP, saved to this device. */
  const downloadZip = async (id: string) => {
    if (!store || zipping) return;
    setZipping(id);
    say("Getting the files…");
    try {
      const r = await downloadFolder(store, id, (m) => say(`${m}…`));
      say(`Saved ${r.name} · ${filesLabel(r.files)} · ${formatBytes(r.bytes)}${r.failed ? ` · ${r.failed} could not be read` : ""}`);
    } catch (e) {
      say(e instanceof Error && e.message !== "Signed out" ? e.message : "Download stopped");
    } finally {
      setZipping(null);
    }
  };

  const onShare = () => {
    const f = menu && byId(menu.id);
    setMenu(null);
    if (f) void openShare({ kind: "folder", id: f.id, name: f.name, color: f.color });
  };

  /* Sharing: one sheet for files, folders and the profile card. An existing live link is reused. */
  const openShare = async (target: ShareTarget) => {
    if (!store) return;
    try {
      const list = await store.listShares();
      setShares(list);
      const existing = list.find((s) => s.kind === target.kind && s.targetId === target.id && ["active", "frozen"].includes(shareState(s))) ?? null;
      setShareSheet({ target, existing });
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not open sharing");
    }
  };
  const openExistingShare = (s: Share) =>
    setShareSheet({ target: { kind: s.kind, id: s.targetId, name: s.title, color: s.color }, existing: s });
  /** Takes ended cards off the list. They are deleted for good after the Undo has gone. */
  const deleteCards = (gone: Share[]) => {
    if (!store || !gone.length) return;
    const ids = new Set(gone.map((s) => s.id));
    setShares((cur) => (cur ?? []).filter((s) => !ids.has(s.id)));
    let undone = false;
    const commit = () => {
      window.removeEventListener("pagehide", commit);
      if (undone) return;
      undone = true;
      void Promise.all(gone.map((s) => store.revokeShare(s.id, true))).catch(() => {
        say("Could not delete every card");
        void store.listShares().then(setShares, () => {});
      });
    };
    const timer = window.setTimeout(commit, 5400);
    window.addEventListener("pagehide", commit);
    say(gone.length === 1 ? "Card deleted" : `${gone.length} cards deleted`, () => {
      if (undone) return;
      undone = true;
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", commit);
      setShares((cur) => [...gone, ...(cur ?? [])].sort((a, b) => b.createdAt - a.createdAt));
    });
  };

  /** Saves your own order of a list. */
  useEffect(() => {
    store?.getOrders().then((o) => {
      setOrders(o);
      if (o.home?.length && !localStorage.getItem(SORT_HOME_KEY)) setSort("mine");
    }, () => {});
  }, [store]);

  const arrangeList = useCallback(
    (key: string, ids: string[]) => {
      setOrders((o) => ({ ...o, [key]: ids }));
      store?.saveOrder(key, ids).catch(() => say("Could not save the order"));
    },
    [store, say],
  );

  const shareChanged = (s: Share, removed?: boolean) =>
    setShares((cur) => {
      const list = cur ?? [];
      if (removed) return list.filter((x) => x.id !== s.id);
      return list.some((x) => x.id === s.id) ? list.map((x) => (x.id === s.id ? s : x)) : [s, ...list];
    });

  /* Files */

  const files = shownView?.files ?? [];

  const endSelect = () => {
    setSelecting(false);
    setChecked(new Set());
    anchor.current = null;
  };

  /** Ticks an item. With range (Shift), ticks everything between the last ticked item and this one. */
  const toggle = (id: string, range: boolean, order: string[]) => {
    setSelecting(true);
    setChecked((cur) => {
      const next = new Set(cur);
      if (range && anchor.current && order.includes(anchor.current)) {
        const [a, b] = [order.indexOf(anchor.current), order.indexOf(id)].sort((x, y) => x - y);
        order.slice(a, b + 1).forEach((x) => next.add(x));
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    anchor.current = id;
  };

  const elsFor = (root: HTMLElement | null, ids: string[]) =>
    ids.map((id) => root?.querySelector<HTMLElement>(`[data-key="${CSS.escape(id)}"]`)).filter((e): e is HTMLElement => !!e);

  /** Moves files to the Trash with the bin animation. Undo brings them back. */
  const trashFiles = async (ids: string[]) => {
    if (!store || !ids.length) return;
    const gone = files.filter((f) => ids.includes(f.id));
    const folderId = openId;
    endSelect();
    setViewer(null);
    const work = each(gone, (f) => store.removeFile(f.id));
    await flyToBin(elsFor(filesRef.current, ids));
    flipPending.current = captureFlip(filesRef.current);
    setView((v) => (v ? { ...v, files: v.files.filter((x) => !ids.includes(x.id)) } : v));
    setTrashCount((n) => n + gone.length);
    try {
      await work;
    } catch (e) {
      persist(Promise.reject(e));
      return;
    }
    void refresh().catch(() => {});
    say(gone.length === 1 ? `“${gone[0].name}” moved to Trash` : `${gone.length} files moved to Trash`, () => {
      setTrashCount((n) => Math.max(0, n - gone.length));
      setView((v) => (v && v.folder.id === folderId ? { ...v, files: [...gone, ...v.files.filter((x) => !ids.includes(x.id))] } : v));
      persist(
        store.restore(gone.map((f) => ({ kind: "file" as const, id: f.id }))).then(() => {
          if (trashInUrl()) loadTrash();
          return refresh();
        }),
      );
    });
  };

  const deleteFile = (file: FileItem) => {
    // Close the viewer first so the card can be seen flying into the bin.
    setViewer(null);
    requestAnimationFrame(() => void trashFiles([file.id]));
  };

  const moveFiles = (list: FileItem[]) =>
    setPicker({
      title: list.length === 1 ? `Move “${list[0].name}”` : `Move ${list.length} files`,
      action: "Move",
      current: openId,
      start: view?.path,
      onPick: (c) => {
        setPicker(null);
        setViewer(null);
        endSelect();
        const ids = list.map((f) => f.id);
        flipPending.current = captureFlip(filesRef.current);
        setView((v) => (v ? { ...v, files: v.files.filter((x) => !ids.includes(x.id)) } : v));
        each(list, (f) => store!.moveFile(f.id, c.id))
          .then(() => {
            say(`Moved ${list.length === 1 ? `“${list[0].name}”` : `${list.length} files`} to ${c.name}`);
            return refresh();
          })
          .catch((e: unknown) => persist(Promise.reject(e)));
      },
    });
  const moveFile = (file: FileItem) => moveFiles([file]);

  /* Trash actions */

  const trashRefs = (ids: string[]) => (trash ?? []).filter((t) => ids.includes(t.id)).map(({ kind, id }) => ({ kind, id }));

  const restoreItems = async (ids: string[]) => {
    if (!store || !ids.length) return;
    const refs = trashRefs(ids);
    endSelect();
    const work = store.restore(refs);
    await popOut(elsFor(trashRef.current, ids));
    flipPending.current = captureFlip(trashRef.current);
    setTrash((t) => t?.filter((x) => !ids.includes(x.id)) ?? t);
    setTrashCount((n) => Math.max(0, n - refs.length));
    try {
      await work;
      say(refs.length === 1 ? "Restored" : `${refs.length} items restored`);
    } catch (e) {
      persist(Promise.reject(e));
    }
    void refresh().catch(() => {});
  };

  const deleteForever = (ids: string[]) => {
    if (!store || !ids.length) return;
    const refs = trashRefs(ids);
    const one = refs.length === 1 ? (trash ?? []).find((t) => t.id === refs[0].id) : null;
    setConfirm({
      title: one ? `Delete “${one.name}” for good?` : `Delete ${refs.length} items for good?`,
      body: "This frees the space in your Google Drive. It cannot be undone.",
      action: "Delete for good",
      run: async () => {
        endSelect();
        const work = store.deleteForever(refs);
        await shred(elsFor(trashRef.current, ids));
        flipPending.current = captureFlip(trashRef.current);
        setTrash((t) => t?.filter((x) => !ids.includes(x.id)) ?? t);
        setTrashCount((n) => Math.max(0, n - refs.length));
        try {
          await work;
          say(refs.length === 1 ? "Deleted for good" : `${refs.length} items deleted for good`);
          loadUsage();
        } catch (e) {
          persist(Promise.reject(e));
          loadTrash();
        }
      },
    });
  };

  const emptyTrash = () => {
    if (!store || !trash?.length) return;
    const n = trash.length;
    setConfirm({
      title: "Empty the Trash?",
      body: `${n} ${n === 1 ? "item is" : "items are"} deleted for good and the space in your Google Drive is freed. This cannot be undone.`,
      action: "Empty Trash",
      run: async () => {
        endSelect();
        const work = store.emptyTrash();
        await emptyAll(elsFor(trashRef.current, trash.map((t) => t.id)));
        setTrash([]);
        setTrashCount(0);
        try {
          await work;
          say("Trash emptied");
          loadUsage();
        } catch (e) {
          persist(Promise.reject(e));
          loadTrash();
        }
      },
    });
  };

  const trashMenu = (it: TrashItem): MenuItem[] => [
    { label: "Restore", onSelect: () => void restoreItems([it.id]) },
    { label: "Select", onSelect: () => toggle(it.id, false, (trash ?? []).map((t) => t.id)) },
    "divider",
    { label: "Delete for good", danger: true, onSelect: () => deleteForever([it.id]) },
  ];

  const renameFile = (file: FileItem, name: string) => {
    setRenaming(null);
    const clean = cleanFileName(name);
    if (!clean || clean === file.name) return;
    setView((v) => (v ? { ...v, files: v.files.map((x) => (x.id === file.id ? { ...x, name: clean } : x)) } : v));
    persist(store?.renameFile(file.id, clean).then(() => say("Renamed")));
  };

  const fileItems = (file: FileItem, inViewer: boolean): MenuItem[] => {
    const drive = store?.driveUrl(file);
    return [
      ...(inViewer
        ? []
        : [
            { label: "Open", hint: "↵", onSelect: () => setViewer(files.findIndex((x) => x.id === file.id)) },
            { label: "Select", onSelect: () => toggle(file.id, false, files.map((x) => x.id)) },
          ]),
      {
        label: "Download",
        onSelect: () => {
          const a = document.createElement("a");
          a.href = store!.fileUrl(file, true);
          a.download = file.name;
          a.click();
        },
      },
      { label: "Share link and QR…", onSelect: () => void openShare({ kind: "file", id: file.id, name: file.name, color: view?.folder.color ?? "#3D7BFA" }) },
      { label: "Rename", onSelect: () => setRenaming(file) },
      { label: "Move to…", onSelect: () => moveFile(file) },
      ...(drive ? [{ label: "Open in Google Drive", onSelect: () => window.open(drive, "_blank", "noopener,noreferrer") }] : []),
      "divider",
      { label: "Move to Trash", danger: true, onSelect: () => deleteFile(file) },
    ];
  };

  /* Adding: the + sheet, the top Upload button, the camera button. */

  const inputFor = (k: AddKind) => (k === "scan" ? cameraInput : k === "photos" ? photoInput : k === "folder" ? folderInput : fileInput);

  const closeLetter = useCallback(() => setLetter(false), []);

  const add = (kind: AddKind) => {
    setSheet(false);
    // Start loading the reader while the camera or photo picker is open.
    if (smartOn && (kind === "scan" || kind === "photos")) warmUp();
    if (kind === "new-folder") return startDraft();
    if (kind === "qr") return setQr(true);
    if (kind === "letter") return setLetter(true);
    const input = inputFor(kind).current;
    if (!input) return;
    // A folder upload on the home screen becomes a new folder there.
    if (openId || kind === "folder") {
      pending.current = { folderId: openId, scan: kind === "scan" };
      return input.click();
    }
    setPicker({
      title: kind === "scan" ? "Save the scan in which folder?" : "Upload to which folder?",
      action: kind === "scan" ? "Save" : "Upload",
      onPick: (c) => {
        setPicker(null);
        pending.current = { folderId: c.id, scan: kind === "scan", known: c };
        // Still part of the tap on the folder, so the browser lets the picker open.
        input.click();
      },
    });
  };

  const fromInput = (picked: File[], scan = false, read: boolean | "pdf" = false) => {
    const id = pending.current.folderId;
    if (id && picked.length) void addFiles(id, picked, scan, read, pending.current.known);
  };

  /* Keyboard: shortcuts on the selected folder, Escape steps back. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest?.("input, textarea, [role=menu], [role=dialog]") || viewer !== null || sheet || picker || renaming || confirm || shareSheet) return;
      const order = trashOpen ? (trash ?? []).map((x) => x.id) : files.map((x) => x.id);
      if ((openId || trashOpen) && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a" && order.length) {
        e.preventDefault();
        setSelecting(true);
        setChecked(new Set(order));
        return;
      }
      if (selecting) {
        if (e.key === "Escape") return endSelect();
        if ((e.key === "Delete" || e.key === "Backspace") && checked.size) {
          e.preventDefault();
          if (trashOpen) deleteForever([...checked]);
          else void trashFiles([...checked]);
        }
        return;
      }
      if (e.key === "Escape") {
        if (trashOpen || sharesOpen) return go(null);
        if (selected) return setSelected(null);
        if (openId) return go(view && view.path.length > 1 ? view.path[view.path.length - 2].id : null);
        return;
      }
      if (!selected || editing || draftColor) return;
      if (e.key === "Enter") {
        e.preventDefault();
        go(selected);
      } else if (e.key === "F2") {
        e.preventDefault();
        setEditing(selected);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        void remove(selected);
      } else if (e.key.toLowerCase() === "s" && !e.metaKey && !e.ctrlKey && !openId) {
        const f = byId(selected);
        if (f) patch(f.id, { starred: !f.starred }, filter === "starred");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* Paste files (for example a PDF copied in Finder). Drops that miss a folder are handled here too. */
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea")) return;
      const pasted = Array.from(e.clipboardData?.files ?? []);
      if (!pasted.length) return;
      e.preventDefault();
      const target = openRef.current ?? selected;
      if (target) void addFiles(target, pasted);
      else askFolderFor(pasted);
    };
    const over = (e: DragEvent) => {
      if (!Array.from(e.dataTransfer?.types ?? []).includes("Files")) return;
      e.preventDefault();
      if (!openRef.current) setHomeDrop(e.dataTransfer?.items.length || 1);
      // Browsers repeat dragover while files are held over the page; once it stops, the drag has left.
      window.clearTimeout(dropHide);
      dropHide = window.setTimeout(() => setHomeDrop(0), 250);
    };
    let dropHide = 0;
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) {
        window.clearTimeout(dropHide);
        dropHide = window.setTimeout(() => setHomeDrop(0), 80);
      }
    };
    const drop = (e: DragEvent) => {
      setDropping(null);
      setHomeDrop(0);
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes("Files")) return;
      e.preventDefault();
      dropData(null, e.dataTransfer);
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragleave", leave);
      window.clearTimeout(dropHide);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [addFiles, askFolderFor, dropData, selected]);

  const menuFolder = menu ? byId(menu.id) : undefined;

  /* v0.9: drag to arrange folders and files. */
  const homeArr = useArrange({
    ids: shown.map((f) => f.id),
    layout: "grid",
    disabled: !!query || !!editing || !!draftColor,
    onHold: (id, x, y) => openMenu(id, x, y),
    onArrange: (ids) => {
      const full = (sort === "mine" ? mine : visibleFolders(list, "all", "", sort)).map((f) => f.id);
      arrangeList("home", mergeOrder(full, ids));
      saveSort("mine");
    },
  });
  const subArr = useArrange({
    ids: (shownView?.folders ?? []).map((f) => f.id),
    layout: "grid",
    disabled: !!editing || !!draftColor,
    onHold: (id, x, y) => openMenu(id, x, y),
    onArrange: (ids) => {
      if (!openId) return;
      arrangeList(`folders:${openId}`, ids);
      // Dragging means "this is my order": the files keep the order they are shown in now.
      if (fileSort !== "mine") arrangeList(`files:${openId}`, files.map((f) => f.id));
      saveFileSort("mine");
    },
  });
  const fileArr = useArrange({
    ids: files.map((f) => f.id),
    layout: "grid",
    disabled: selecting,
    // Hold a file to look at it; letting go closes it. The menu stays on ••• and right-click.
    onPeek: (id) => setPeek(files.find((x) => x.id === id) ?? null),
    onPeekEnd: () => setPeek(null),
    onArrange: (ids) => {
      if (!openId) return;
      arrangeList(`files:${openId}`, ids);
      if (fileSort !== "mine") arrangeList(`folders:${openId}`, (shownView?.folders ?? []).map((f) => f.id));
      saveFileSort("mine");
    },
  });

  const tiles = (items: Folder[], nested: boolean): ReactNode => (
    <>
      {draftColor && (
        <article className="tile" data-tile="draft" data-selected="true" style={{ "--c": draftColor } as CSSProperties}>
          <FolderIcon color={draftColor} />
          <NameField label="New folder name" onCommit={commitDraft} onCancel={() => { capture(); setDraftColor(null); }} />
          <p className="mono">0 files</p>
        </article>
      )}
      {(nested ? subArr : homeArr).order.map((id) => items.find((x) => x.id === id)).filter((f): f is Folder => !!f).map((f) => (
        <FolderTile
          key={f.id}
          arrange={(nested ? subArr : homeArr).item(f.id)}
          folder={f}
          selected={selected === f.id}
          editing={editing === f.id}
          dropping={dropping === f.id}
          showStar={!nested}
          onTap={tap}
          onToggleStar={(id) => {
            const x = byId(id);
            if (x) patch(id, { starred: !x.starred }, filter === "starred");
          }}
          onOpenMenu={openMenu}
          onRename={commitRename}
          onCancelRename={() => setEditing(null)}
          onDragState={setDropping}
          onDropData={dropData}
          peek={peeks.get(f.id)}
        />
      ))}
    </>
  );

  return (
    <>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter id="lg" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.01" numOctaves={2} seed={4} result="n" />
          <feGaussianBlur in="n" stdDeviation="2" result="nb" />
          <feDisplacementMap in="SourceGraphic" in2="nb" scale={26} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <div className="topfade" aria-hidden />
      <header className="top glass">
        <button type="button" className="logo" onClick={() => go(null)} aria-label="Mappe, home">
          <FolderIcon />
          Mappe
        </button>
        <nav className="nav" aria-label="Main">
          <a
            href="/app"
            aria-current={openId || trashOpen || sharesOpen || profileOpen || statsOpen ? undefined : "page"}
            onClick={(e) => {
              e.preventDefault();
              go(null);
            }}
          >
            Home
          </a>
          <a
            href="/app?view=trash"
            aria-current={trashOpen ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              goTrash();
            }}
          >
            Trash{trashCount ? <span className="nbadge">{trashCount}</span> : null}
          </a>
          <a
            href="/app?view=shares"
            aria-current={sharesOpen ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              goShares();
            }}
          >
            Shares
          </a>
          <a
            href="/app?view=profile"
            aria-current={profileOpen ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              goProfile();
            }}
          >
            Profile
          </a>
          <a
            href="/app?view=stats"
            aria-current={statsOpen ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              goStats();
            }}
          >
            Stats
          </a>
        </nav>
        <label className="search">
          <SearchIcon />
          <span className="sr">Search folders and files</span>
          <input
            type="search"
            placeholder="Search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (openId) go(null);
            }}
          />
        </label>
        {askSettings.on && (
          <button type="button" className="qbtn ask-btn" aria-label="Ask Mappe" title="Ask Mappe" onClick={openAsk}>
            <SparkIcon />
          </button>
        )}
        <button type="button" className="qbtn" aria-label="Scan a QR code" title="Scan a QR code" onClick={() => setQr(true)}>
          <QrIcon />
        </button>
        <button className="pill dark" type="button" onClick={() => setSheet(true)}>
          <UploadIcon />
          Upload
        </button>
        <button
          className="av"
          type="button"
          aria-label={user ? `Account: ${user.email}` : "Account"}
          aria-expanded={account}
          onClick={() => setAccount((a) => !a)}
        >
          {user?.picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.picture} alt="" referrerPolicy="no-referrer" />
          ) : (
            <UserIcon width={20} height={20} />
          )}
        </button>
      </header>

      {account && (
        <AccountPanel
          mode={mode}
          user={user}
          keepOriginal={keepOriginal}
          onKeepOriginal={(v) => {
            setKeepOriginal(v);
            localStorage.setItem(KEEP_KEY, v ? "1" : "0");
          }}
          smartOn={smartOn}
          onSmart={(v) => {
            setSmartOn(v);
            localStorage.setItem(SMART_KEY, v ? "1" : "0");
          }}
          onPicker={() => {
            setAccount(false);
            setPickerSheet(true);
          }}
          onAskSettings={() => {
            setAccount(false);
            setAskSheet(true);
            store?.askStatus().then(setAskStatus, () => {});
          }}
          onClose={() => setAccount(false)}
        />
      )}

      {profileOpen && store ? (
        <ProfileView
          store={store}
          user={user ?? null}
          items={items}
          profile={profile}
          page={profilePage}
          onPage={(pg) => goProfile(pg)}
          onItems={(fn) => setItems((cur) => fn(cur ?? []))}
          onSaveProfile={async (p) => {
            try {
              setProfile(await store.saveProfile(p));
              say("Card saved");
            } catch (e) {
              say(e instanceof Error ? e.message : "Could not save the card");
            }
          }}
          onShareCard={() => void openShare({ kind: "profile", id: null, name: profile?.name || user?.name || "My profile", color: profile?.color ?? "#3D7BFA" })}
          onBack={() => go(null)}
          onAccount={() => setAccount(true)}
          say={say}
          orders={orders}
          onArrange={arrangeList}
        />
      ) : sharesOpen && store ? (
        <SharesView
          shares={shares}
          profile={profile}
          order={orders.shares}
          onArrange={(ids) => arrangeList("shares", ids)}
          onDelete={deleteCards}
          onBack={() => go(null)}
          onOpen={openExistingShare}
          onEditProfile={() => goProfile("card")}
          coverSrc={(s) => coverSrcOf(store, s.details.cover?.fileId)}
          onProfileCard={() => void openShare({ kind: "profile", id: null, name: profile?.name || user?.name || "My profile", color: profile?.color ?? "#3D7BFA" })}
        />
      ) : statsOpen && store ? (
        <StatsView
          inv={inv}
          usage={mode === "drive" ? usage : null}
          zipping={zipping}
          onBack={() => go(null)}
          onOpenFolder={(id) => go(id)}
          onOpenFile={(f) => {
            openAfter.current = f.id;
            go(f.folderId);
          }}
          onDownload={(id) => void downloadZip(id)}
        />
      ) : trashOpen && store ? (
        <TrashView
          store={store}
          items={trash}
          gridRef={trashRef}
          selecting={selecting}
          checked={checked}
          onBack={() => go(null)}
          onSelectMode={() => (selecting ? endSelect() : setSelecting(true))}
          onToggle={(id, range) => toggle(id, range, (trash ?? []).map((t) => t.id))}
          onMenu={(item, x, y) => setCtx({ x, y, label: `${item.name} actions`, items: trashMenu(item) })}
          onEmpty={emptyTrash}
        />
      ) : openId && store ? (
        <FolderView
          filesRef={filesRef}
          selecting={selecting}
          checked={checked}
          onSelectMode={() => (selecting ? endSelect() : setSelecting(true))}
          onToggle={(id, range) => toggle(id, range, files.map((f) => f.id))}
          store={store}
          contents={shownView}
          fileOrder={fileArr.order}
          fileArrange={fileArr.item}
          tiles={tiles(shownView?.folders ?? [], true)}
          hasTiles={!!view?.folders.length || !!draftColor}
          gridRef={grid}
          dropping={dropping === "view"}
          onNavigate={(id) => go(id)}
          onNewFolder={startDraft}
          onAdd={() => setSheet(true)}
          sortLabel={SORT_LABEL[fileSort]}
          onSort={(x, y) => setCtx({ x, y, label: "Sort files", items: sortItems(FILE_SORTS, fileSort, saveFileSort) })}
          zipping={zipping === openId}
          onDownload={() => void downloadZip(openId)}
          onOpenFile={setViewer}
          fresh={fresh}
          onFileMenu={(file, x, y) => setCtx({ x, y, label: `${file.name} actions`, items: fileItems(file, false) })}
          onDragState={(on) => setDropping(on ? "view" : null)}
          onDrop={(dt) => dropData(openId, dt)}
        />
      ) : (
        <main className="wrap">
          <section className="hello">
            <div>
              <h1>{greeting}</h1>
              <p className="mono">
                {filesLabel(totalFiles)} · {list.length} folders · {counts.important} important
              </p>
            </div>
            {mode === "drive" ? (
              <button type="button" className="store glass" onClick={() => goStats()} aria-label="Google Drive storage. See stats">
                <span className="st-top"><b>Google Drive</b><span className="st-see">See stats <ChevronRightIcon width={16} height={16} /></span></span>
                <div className="bar">
                  <i style={{ width: usage?.limit ? `${Math.max(2, Math.min(100, (usage.used / usage.limit) * 100))}%` : "2%" }} />
                </div>
                <span className="mono">{usage ? `${formatBytes(usage.used)} of ${usage.limit ? formatBytes(usage.limit) : "unlimited"} used` : "Connected"}</span>
              </button>
            ) : (
              <button type="button" className="store glass" onClick={() => goStats()} aria-label="Demo mode. See stats">
                <span className="st-top"><b>Demo mode</b><span className="st-see">See stats <ChevronRightIcon width={16} height={16} /></span></span>
                <div className="bar"><i /></div>
                <span className="mono">Saved in this browser only</span>
              </button>
            )}
          </section>

          {reminders
            .filter((r) => today && daysUntil(r.date, today) <= 0)
            .map((r) => (
              <div key={r.id} className="pf-due home rem">
                <span className="pf-dueic" aria-hidden>
                  <SparkIcon />
                </span>
                <span>
                  <b>{r.title}</b>
                  <small>Reminder from Ask Mappe · {niceDate(r.date)}</small>
                </span>
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    setReminders((all) => all.filter((x) => x.id !== r.id));
                    store?.deleteReminder(r.id).catch(() => say("Could not remove the reminder"));
                  }}
                >
                  Done
                </button>
              </div>
            ))}

          {dueSoon(items ?? [], today).map((d) => (
            <button key={d.id} type="button" className={`pf-due home${daysUntil(d.expires!, today) < 0 ? " over" : ""}`} onClick={() => goProfile(d.section)}>
              <span className="pf-dueic" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <span>
                <b>
                  {itemTitle(d)} {daysUntil(d.expires!, today) < 0 ? "has expired" : "expires soon"}
                </b>
                <small>
                  {niceDate(d.expires!)} · {expiryText(d.expires!, today)}
                </small>
              </span>
              <ChevronRightIcon />
            </button>
          ))}

          {query.trim().length >= 2 && found?.q === query.trim() && (
            <section className="found glass" aria-label="Files found">
              <div className="sh">
                <h2>Files</h2>
                <span className="mono">{found.files.length ? `${found.files.length} found` : "None found"}</span>
              </div>
              {found.files.length > 0 && (
                <ul>
                  {found.files.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => {
                          openAfter.current = f.id;
                          setQuery("");
                          go(f.folderId);
                        }}
                      >
                        <span className="found-ic" aria-hidden>
                          <FileGlyph mime={f.mime} name={f.name} />
                        </span>
                        <span>
                          <b>{f.name}</b>
                          <small>
                            {f.folder}
                            {f.snippet && <> · {f.snippet}</>}
                          </small>
                        </span>
                        <ChevronRightIcon />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <div className="sh">
            <h2>Pinned</h2>
            <span className="mono">{list.filter((f) => f.pinned).length} folders</span>
          </div>
          <PinnedShelf folders={list} dropping={dropping} onOpen={(id) => go(id)} onDragState={setDropping} onDropData={dropData} order={orders.pinned} onArrange={(ids) => arrangeList("pinned", ids)} />

          <section className="tray" ref={trayRef} aria-label="Your folders">
            <div className="th">
              <div className="ring">
                <FolderIcon color="#3D7BFA" />
              </div>
              <div>
                <h2>Your folders</h2>
                <p className="mono" style={{ margin: "4px 0 0" }}>
                  {list.length} folders · {filesLabel(totalFiles)}
                </p>
              </div>
              <div className="tools">
                <div className="seg" role="group" aria-label="Filter folders">
                  {(
                    [
                      ["all", "All"],
                      ["starred", "Starred"],
                      ["important", "Important"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={filter === k}
                      onClick={() => {
                        capture();
                        setFilter(k);
                      }}
                    >
                      {label}
                      <span>{counts[k]}</span>
                    </button>
                  ))}
                </div>
                <button
                  className="sortb"
                  type="button"
                  aria-haspopup="menu"
                  aria-label={`Sort folders: ${SORT_LABEL[sort]}`}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setCtx({
                      x: r.left,
                      y: r.bottom + 6,
                      label: "Sort folders",
                      items: sortItems(FOLDER_SORTS, sort, (k) => {
                        capture();
                        saveSort(k);
                      }),
                    });
                  }}
                >
                  <SortIcon />
                  {SORT_LABEL[sort]}
                </button>
                <button className="pill dark" type="button" onClick={startDraft}>
                  <PlusIcon />
                  New folder
                </button>
              </div>
            </div>
            <p className="tips">
              <span><b>Tap</b> to open</span>
              <span><b>Double-tap</b> to rename</span>
              <span><b>Right-click</b> or <b>long-press</b> for more</span>
              <span><b>Drag</b> to arrange</span>
              <span><b>Drop</b> files or whole folders</span>
            </p>

            <div className="tiles" ref={grid}>
              {folders === null ? (
                <div className="none">Loading folders…</div>
              ) : shown.length || draftColor ? (
                tiles(shown, false)
              ) : (
                <div className="none">
                  {query
                    ? `No folder matches “${query}”.`
                    : filter === "starred"
                      ? "Star a folder and it shows up here."
                      : filter === "important"
                        ? "Nothing marked important yet."
                        : "No folders yet. Create your first one."}
                </div>
              )}
            </div>
          </section>
          {mode === "demo" && (
            <p className="note">Demo mode: folders are saved in this browser only. Files you add stay until you reload the page.</p>
          )}
        </main>
      )}

      {homeDrop > 0 && !openId && (
        <div className="homedrop" aria-hidden>
          <div>
            <span className="hd-ic">
              <UploadIcon />
            </span>
            <b>{dropping && byId(dropping) ? `Drop into ${byId(dropping)!.name}` : homeDrop === 1 ? "Drop to add it" : `Drop to add ${homeDrop} items`}</b>
            <span>Folders keep their subfolders. Files you drop here ask which folder they go in.</span>
            <em className="mono">Or drop on a folder to put it inside</em>
          </div>
        </div>
      )}

      {selecting && (openId || trashOpen) ? (
        <SelectBar
          count={checked.size}
          total={trashOpen ? (trash?.length ?? 0) : files.length}
          onCancel={endSelect}
          onAll={() => {
            const all = trashOpen ? (trash ?? []).map((t) => t.id) : files.map((f) => f.id);
            setChecked(checked.size === all.length ? new Set() : new Set(all));
          }}
          actions={
            trashOpen
              ? [
                  { label: "Restore", icon: <RestoreIcon />, onClick: () => void restoreItems([...checked]) },
                  { label: "Delete", icon: <TrashIcon />, danger: true, onClick: () => deleteForever([...checked]) },
                ]
              : [
                  { label: "Move", icon: <MoveIcon />, onClick: () => moveFiles(files.filter((f) => checked.has(f.id))) },
                  {
                    label: "Download",
                    icon: <DownloadIcon />,
                    disabled: checked.size !== 1,
                    onClick: () => {
                      const f = files.find((x) => checked.has(x.id));
                      if (!f || !store) return;
                      const a = document.createElement("a");
                      a.href = store.fileUrl(f, true);
                      a.download = f.name;
                      a.click();
                    },
                  },
                  { label: "Trash", icon: <TrashIcon />, danger: true, onClick: () => void trashFiles([...checked]) },
                ]
          }
        />
      ) : (
      <>
      <div className="dockfade" aria-hidden />
      <nav className="dock glass" aria-label="App">
        <button type="button" aria-label="Home" aria-current={openId || trashOpen || sharesOpen || profileOpen || statsOpen ? undefined : "page"} onClick={() => go(null)}>
          <HomeIcon />
        </button>
        <button type="button" aria-label={trashCount ? `Trash, ${trashCount} items` : "Trash"} aria-current={trashOpen ? "page" : undefined} onClick={() => goTrash()}>
          <TrashIcon />
          {trashCount ? <span className="nbadge">{trashCount}</span> : null}
        </button>
        <button type="button" className="plus" aria-label="Add" aria-haspopup="dialog" aria-expanded={sheet} onClick={() => setSheet(true)}>
          <PlusIcon width={26} height={26} />
        </button>
        <button type="button" aria-label="Shares" aria-current={sharesOpen ? "page" : undefined} onClick={() => goShares()}>
          <LinkIcon />
        </button>
        <button type="button" aria-label="Profile" aria-current={profileOpen ? "page" : undefined} onClick={() => goProfile()}>
          <UserIcon />
        </button>
      </nav>
      </>
      )}

      <input
        ref={fileInput}
        type="file"
        multiple
        
        hidden
        onChange={(e) => {
          fromInput(Array.from(e.target.files ?? []), false, "pdf");
          e.target.value = "";
        }}
      />
      <input
        ref={photoInput}
        type="file"
        multiple
        accept="image/*"
        hidden
        onChange={(e) => {
          fromInput(Array.from(e.target.files ?? []), false, true);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          fromInput(Array.from(e.target.files ?? []), true, true);
          e.target.value = "";
        }}
      />
      <input
        ref={folderInput}
        type="file"
        multiple
        hidden
        {...{ webkitdirectory: "" }}
        onChange={(e) => {
          const picked = fromFolderInput(Array.from(e.target.files ?? []));
          e.target.value = "";
          void uploadFolder(pending.current.folderId, picked);
        }}
      />

      {menu && menuFolder && (
        <FolderMenu
          folder={menuFolder}
          x={menu.x}
          y={menu.y}
          nested={!!menuFolder.parentId}
          onAction={onMenuAction}
          onColor={(hex) => patch(menuFolder.id, { color: hex })}
          onShare={onShare}
          onDownload={() => {
            setMenu(null);
            void downloadZip(menuFolder.id);
          }}
          onClose={() => setMenu(null)}
        />
      )}

      <Peek store={store} file={peek} />

      {viewer !== null && store && files[viewer] && (
        <FileViewer
          store={store}
          files={files}
          index={viewer}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
          onMenu={(file, x, y) => setCtx({ x, y, label: `${file.name} actions`, items: fileItems(file, true) })}
          onProfile={(section) => goProfile(section)}
          onRead={async (file) => {
            try {
              const blob = await (await fetch(store.fileUrl(file))).blob();
              const f = new File([blob], file.name, { type: file.mime });
              if (isPdfFile(f)) setPdfRead({ key: Date.now(), pdf: f, saved: Promise.resolve(file) });
              else setSmart({ key: Date.now(), images: [f], saved: Promise.resolve(file) });
            } catch {
              say("Could not open this file");
            }
          }}
          say={say}
        />
      )}

      {askOpen && store && (
        <AskPanel
          store={store}
          status={askStatus}
          settings={askSettings}
          onClose={() => setAskOpen(false)}
          onSettings={() => setAskSheet(true)}
          onOpenSource={openSource}
          onReminder={(r) => setReminders((all) => [...all, r].sort((a, b) => a.date.localeCompare(b.date)))}
          say={say}
        />
      )}

      {letter && store && (
        <SortLetter
          store={store}
          home={list}
          ai={askSettings.on}
          showSent={askSettings.showSent}
          onFile={(c, file, scan) => addFiles(c.id, [file], scan, false, c)}
          onClose={closeLetter}
        />
      )}

      {pickerSheet && <PickerStyleSheet onClose={() => setPickerSheet(false)} />}

      {askSheet && (
        <AskSettingsSheet
          status={askStatus}
          settings={askSettings}
          onChange={(v) => {
            setAskSettings(v);
            saveAskSettings(v);
            if (!v.on) setAskOpen(false);
          }}
          onClose={() => setAskSheet(false)}
        />
      )}

      {qr && store && (
        <QrScanner
          key={qrStart ? qrStart.source : "scan"}
          store={store}
          start={qrStart ?? undefined}
          onClose={() => {
            setQr(false);
            setQrStart(null);
          }}
          onShares={() => {
            setQr(false);
            setQrStart(null);
            setPdfRead(null);
            goShares();
          }}
          say={say}
        />
      )}

      {pdfRead && store && (
        <PdfReader
          key={pdfRead.key}
          store={store}
          pdf={pdfRead.pdf}
          saved={pdfRead.saved}
          to={pdfRead.to}
          onClose={() => {
            setPdfRead(null);
            endReading();
          }}
          onReview={(lines, preview) => setSmart({ key: Date.now(), images: [], preread: { lines, preview, name: pdfRead.pdf.name }, saved: pdfRead.saved })}
          onQr={(start) => {
            setQrStart(start);
            setQr(true);
          }}
          say={say}
        />
      )}

      {smart && store && (
        <SmartScan
          key={smart.key}
          store={store}
          images={smart.images}
          pdf={smart.pdf}
          preread={smart.preread}
          saved={smart.saved}
          to={smart.to}
          onShow={
            smart.to
              ? () => {
                  const { folder, done } = smart.to!;
                  setSmart(null);
                  endReading(true);
                  void done.then((o) => showIn(folder.id, o.file?.id ?? null));
                }
              : undefined
          }
          onClose={(told) => {
            setSmart(null);
            // Opened from the PDF reader: that screen is still there and says it when it closes.
            if (!pdfRead) endReading(told);
          }}
          onAdded={(next, what) => {
            held.current = null;
            setItems(next);
            say(`Added to Profile: ${what}`);
          }}
          onTurnOff={() => {
            held.current = null;
            setSmartOn(false);
            localStorage.setItem(SMART_KEY, "0");
            say("Smart scan is off. Turn it on again under Account.");
          }}
        />
      )}

      {ctx && <Menu x={ctx.x} y={ctx.y} label={ctx.label} items={ctx.items} onClose={() => setCtx(null)} />}

      {shareSheet && store && (
        <ShareSheet
          key={shareSheet.existing?.id ?? `${shareSheet.target.kind}:${shareSheet.target.id}`}
          store={store}
          target={shareSheet.target}
          existing={shareSheet.existing}
          defaultOwner={user?.name ?? null}
          onClose={() => setShareSheet(null)}
          onChange={shareChanged}
          say={say}
        />
      )}

      {confirm && <ConfirmSheet title={confirm.title} body={confirm.body} confirm={confirm.action} onConfirm={confirm.run} onClose={() => setConfirm(null)} />}


      {sheet && <AddSheet target={openId ? (view?.folder.name ?? null) : null} onPick={add} onClose={() => setSheet(false)} />}

      {picker && store && (
        <FolderPicker
          title={picker.title}
          action={picker.action}
          store={store}
          home={list}
          current={picker.current}
          start={picker.start}
          onPick={picker.onPick}
          onClose={() => setPicker(null)}
        />
      )}

      {renaming && <RenameSheet file={renaming} onSave={(n) => renameFile(renaming, n)} onClose={() => setRenaming(null)} />}

      <div className="toast glass" role="status" aria-live="polite" data-on={!!toast}>
        <span>{toast?.msg}</span>
        {toast?.progress !== undefined && (
          <span className="bar" aria-hidden>
            <i style={{ width: `${Math.max(4, Math.round(toast.progress * 100))}%` }} />
          </span>
        )}
        {toast?.show && (
          <button
            type="button"
            onClick={() => {
              const s = toast.show;
              setToast(null);
              s?.();
            }}
          >
            Show
          </button>
        )}
        {toast?.undo && (
          <button
            type="button"
            onClick={() => {
              const u = toast.undo;
              setToast(null);
              u?.();
            }}
          >
            Undo
          </button>
        )}
      </div>
    </>
  );
}

/** Rename a file. The name is selected up to the extension, like Finder. */
function RenameSheet({ file, onSave, onClose }: { file: FileItem; onSave: (name: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const dot = file.name.lastIndexOf(".");
    el.setSelectionRange(0, dot > 0 ? dot : file.name.length);
  }, [file.name]);
  return (
    <Sheet label="Rename file" onClose={onClose} className="small">
      <form
        className="rename"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(ref.current?.value ?? "");
        }}
      >
        <h2>Rename</h2>
        <input ref={ref} defaultValue={file.name} maxLength={120} aria-label="File name" autoComplete="off" enterKeyHint="done" />
        <div className="row">
          <button type="button" className="pill" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="pill dark">
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function AccountPanel({
  mode,
  user,
  keepOriginal,
  onKeepOriginal,
  smartOn,
  onSmart,
  onAskSettings,
  onPicker,
  onClose,
}: {
  mode: "demo" | "drive";
  user?: DashboardUser;
  keepOriginal: boolean;
  onKeepOriginal: (v: boolean) => void;
  smartOn: boolean;
  onSmart: (v: boolean) => void;
  onAskSettings: () => void;
  onPicker: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current?.contains(t) && !t.closest(".av, .dock")) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);

  return (
    <div className="acct glass" ref={ref} role="dialog" aria-label="Account">
      {user ? (
        <div className="who">
          <b>{user.name}</b>
          <span>{user.email}</span>
        </div>
      ) : (
        <div className="who">
          <b>Demo mode</b>
          <span>Nothing leaves this browser</span>
        </div>
      )}
      <label className="switch">
        <span>
          <b>Keep original camera photos</b>
          <small>Off: scans become a sharp, small PDF</small>
        </span>
        <input type="checkbox" checked={keepOriginal} onChange={(e) => onKeepOriginal(e.target.checked)} />
        <i aria-hidden />
      </label>
      <label className="switch">
        <span>
          <b>Smart scan</b>
          <small>Reads photos on this device and offers what it finds for your Profile</small>
        </span>
        <input type="checkbox" checked={smartOn} onChange={(e) => onSmart(e.target.checked)} />
        <i aria-hidden />
      </label>
      <button type="button" className="acct-row" onClick={onAskSettings}>
        <span>
          <b>What the AI sees</b>
          <small>Ask Mappe: what is sent, what never is</small>
        </span>
        <ChevronRightIcon />
      </button>
      <button type="button" className="acct-row" onClick={onPicker}>
        <span>
          <b>Date picker</b>
          <small>Glass, Minimal, Bold, Paper, Neon or Wheel</small>
        </span>
        <ChevronRightIcon />
      </button>
      <div className="links">
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </div>
      {mode === "drive" ? (
        <form action="/api/auth/signout" method="post">
          <button className="pill" type="submit">Sign out</button>
        </form>
      ) : (
        <a className="pill" href="/signin">Sign in with Google</a>
      )}
    </div>
  );
}
