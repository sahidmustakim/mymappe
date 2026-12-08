"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  filesLabel,
  nameTaken,
  nextColor,
  visibleFolders,
  type Folder,
  type FolderFilter,
  type FolderSort,
} from "@/lib/folders";
import { createDemoStore } from "@/lib/storage/demo-store";
import { createDriveStore } from "@/lib/storage/drive-store";
import type { FolderStore } from "@/lib/storage/types";
import { formatBytes } from "@/lib/uploads";
import { CameraIcon, HomeIcon, LinkIcon, PlusIcon, SearchIcon, SortIcon, UserIcon } from "@/components/icons";
import FolderIcon from "@/components/folders/FolderIcon";
import FolderTile from "@/components/folders/FolderTile";
import FolderMenu, { type MenuAction, type ShareWindow } from "@/components/folders/FolderMenu";
import NameField from "@/components/folders/NameField";
import PinnedShelf from "@/components/folders/PinnedShelf";

type Toast = { id: number; msg: string; undo?: () => void };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type DashboardUser = { name: string; email: string; picture: string | null };

const KEEP_KEY = "mappe:keep-original";

export default function Dashboard({ mode = "demo", user }: { mode?: "demo" | "drive"; user?: DashboardUser }) {
  const store = useMemo<FolderStore | null>(
    () => (typeof window === "undefined" ? null : mode === "drive" ? createDriveStore() : createDemoStore()),
    [mode],
  );
  const [account, setAccount] = useState(false);
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [filter, setFilter] = useState<FolderFilter>("all");
  const [sort, setSort] = useState<FolderSort>("az");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [draftColor, setDraftColor] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [dropping, setDropping] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [greeting, setGreeting] = useState("Hello");

  const grid = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const arriving = useRef<string | null>(null);
  const lastTap = useRef<{ id: string | null; t: number }>({ id: null, t: 0 });

  useEffect(() => {
    store
      ?.list()
      .then((loaded) => {
        setFolders(loaded);
        const h = new Date().getHours();
        const first = user?.name.split(" ")[0];
        const g = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
        setGreeting(first ? `${g}, ${first}` : g);
        setKeepOriginal(localStorage.getItem(KEEP_KEY) === "1");
      })
      .catch(() => {
        setFolders([]);
        setToast({ id: Date.now(), msg: "Could not load your folders. Try reloading the page." });
      });
    if (mode === "drive") {
      fetch("/api/drive/quota", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((q: { used: number; limit: number } | null) => q && setUsage(q))
        .catch(() => {});
    }
    if ("chrome" in window) document.documentElement.classList.add("lgx");
  }, [store, mode, user]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undo ? 5000 : 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const say = useCallback((msg: string, undo?: () => void) => setToast({ id: Date.now(), msg, undo }), []);

  /** Saves in the background; if the server refuses, show why and reload the true state. */
  const persist = useCallback(
    (work: Promise<unknown> | undefined) => {
      work?.catch((e: unknown) => {
        say(e instanceof Error && e.message !== "Signed out" ? e.message : "Could not save. Reloading your folders.");
        store?.list().then(setFolders).catch(() => {});
      });
    },
    [say, store],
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

  const list = useMemo(() => folders ?? [], [folders]);
  const shown = useMemo(() => visibleFolders(list, filter, query, sort), [list, filter, query, sort]);
  const byId = useCallback((id: string) => list.find((f) => f.id === id), [list]);
  const totalFiles = list.reduce((a, f) => a + f.files, 0);
  const counts = { all: list.length, starred: list.filter((f) => f.starred).length, important: list.filter((f) => f.important).length };

  const patch = useCallback(
    (id: string, p: Partial<Folder>, flip = false) => {
      const f = byId(id);
      if (!f) return;
      const next = { ...f, ...p };
      if (flip) capture();
      setFolders((cur) => cur?.map((x) => (x.id === id ? next : x)) ?? cur);
      persist(store?.upsert(next));
    },
    [byId, capture, persist, store],
  );

  const startDraft = () => {
    setMenu(null);
    if (draftColor) return;
    setEditing(null);
    setFilter("all");
    setQuery("");
    capture();
    setDraftColor(nextColor(list.length));
    trayRef.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  };

  const commitDraft = (name: string, fromBlur: boolean) => {
    if (!draftColor) return true;
    if (!name) {
      capture();
      setDraftColor(null);
      return true;
    }
    if (nameTaken(list, name)) {
      if (fromBlur) {
        capture();
        setDraftColor(null);
        say("A folder with that name already exists");
        return true;
      }
      return false;
    }
    const f: Folder = { id: crypto.randomUUID(), name, color: draftColor, files: 0, starred: false, important: false, pinned: false, createdAt: Date.now() };
    capture(f.id);
    setFolders((cur) => [...(cur ?? []), f]);
    setDraftColor(null);
    setSelected(f.id);
    persist(store?.upsert(f));
    say(`“${name}” created and sorted into place`);
    return true;
  };

  const commitRename = (id: string, name: string, fromBlur: boolean) => {
    const f = byId(id);
    if (!f) return true;
    if (!name || name === f.name) {
      setEditing(null);
      return true;
    }
    if (nameTaken(list, name, id)) {
      if (fromBlur) {
        setEditing(null);
        say("A folder with that name already exists");
        return true;
      }
      return false;
    }
    setEditing(null);
    patch(id, { name }, true);
    say("Renamed");
    return true;
  };

  const remove = (id: string) => {
    const i = list.findIndex((f) => f.id === id);
    const f = list[i];
    if (!f) return;
    capture();
    setFolders((cur) => cur?.filter((x) => x.id !== id) ?? cur);
    if (selected === id) setSelected(null);
    persist(store?.remove(id));
    say(`“${f.name}” deleted`, () => {
      capture(f.id);
      setFolders((cur) => {
        const next = [...(cur ?? [])];
        next.splice(Math.min(i, next.length), 0, f);
        return next;
      });
      persist(store?.upsert(f));
      say("Folder restored");
    });
  };

  const addFiles = useCallback(
    async (id: string, files: File[], scan = false) => {
      const f = byId(id);
      if (!f || !files.length || !store) return;
      const live = store.kind === "google-drive";
      if (live) say(scan && !keepOriginal ? "Preparing scan…" : files.length === 1 ? `Uploading ${files[0].name}…` : `Uploading ${files.length} files…`);
      let result;
      try {
        result = await store.addFiles(id, files, {
          scan,
          keepOriginal,
          onProgress: (done, total) => live && total > 1 && done < total && say(`Uploading ${done + 1} of ${total} to ${f.name}…`),
        });
      } catch {
        return;
      }
      if (result.saved) {
        setFolders((cur) => cur?.map((x) => (x.id === id ? { ...x, files: result.files } : x)) ?? cur);
        const el = grid.current?.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`);
        if (el && !reducedMotion()) el.animate([{ transform: "scale(1)" }, { transform: "scale(1.045)" }, { transform: "scale(1)" }], { duration: 460 });
      }
      const what = result.saved === 1 ? (files.length === 1 ? files[0].name : "1 file") : `${result.saved} files`;
      say(
        !result.saved
          ? "Upload failed. Only PDFs and images up to 100 MB can be added."
          : `Added ${what} to ${f.name}${result.note ? ` (${result.note})` : ""}${result.failed ? `, ${result.failed} failed` : ""}`,
      );
    },
    [byId, keepOriginal, say, store],
  );

  const tap = (id: string) => {
    const now = performance.now();
    if (lastTap.current.id === id && now - lastTap.current.t < 340) {
      lastTap.current = { id: null, t: 0 };
      setSelected(id);
      if (!draftColor) setEditing(id);
      return;
    }
    lastTap.current = { id, t: now };
    setSelected(id);
  };

  const openMenu = (id: string, x: number, y: number) => {
    setSelected(id);
    setMenu({ id, x, y });
  };

  const onMenuAction = (a: MenuAction) => {
    if (!menu) return;
    const f = byId(menu.id);
    setMenu(null);
    if (!f) return;
    if (a === "rename") setEditing(f.id);
    if (a === "star") patch(f.id, { starred: !f.starred }, filter === "starred");
    if (a === "pin") {
      patch(f.id, { pinned: !f.pinned });
      say(f.pinned ? "Removed from shelf" : "Pinned to shelf");
    }
    if (a === "important") patch(f.id, { important: !f.important }, filter === "important");
    if (a === "delete") remove(f.id);
  };

  const onShare = (w: ShareWindow) => {
    const f = menu && byId(menu.id);
    setMenu(null);
    if (!f) return;
    // Real expiring links are created on the server in build step 3. This is a preview of the flow.
    const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    const link = `${window.location.origin}/s/${token}`;
    navigator.clipboard
      ?.writeText(link)
      .then(() => say(`Preview link for ${f.name} copied · would expire in ${w.label}`))
      .catch(() => say(`Preview link: ${link}`));
  };

  /* Keyboard shortcuts on the selected folder. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [role=menu]")) return;
      if (e.key === "Escape") return setSelected(null);
      if (!selected || editing || draftColor) return;
      if (e.key === "Enter") {
        e.preventDefault();
        setEditing(selected);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove(selected);
      } else if (e.key.toLowerCase() === "s" && !e.metaKey && !e.ctrlKey) {
        const f = byId(selected);
        if (f) patch(f.id, { starred: !f.starred }, filter === "starred");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* Paste files (for example a PDF copied in Finder) into the selected folder. Stop stray drops from opening the file. */
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea")) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (!files.length) return;
      e.preventDefault();
      if (!selected) return say("Select a folder first, then paste");
      void addFiles(selected, files);
    };
    const stop = (e: DragEvent) => {
      if (Array.from(e.dataTransfer?.types ?? []).includes("Files")) e.preventDefault();
    };
    const lost = (e: DragEvent) => {
      stop(e);
      setDropping(null);
      if (e.type === "drop" && Array.from(e.dataTransfer?.types ?? []).includes("Files")) say("Drop files onto a folder");
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", lost);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", lost);
    };
  }, [addFiles, say, selected]);

  const pickUpload = (camera = false) => {
    if (!selected) return say("Select a folder first, then upload");
    (camera ? cameraInput : fileInput).current?.click();
  };

  const openPinned = (id: string) => {
    if (filter !== "all" || query) {
      setFilter("all");
      setQuery("");
    }
    setSelected(id);
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector(`[data-tile="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" }),
    );
  };

  const menuFolder = menu ? byId(menu.id) : undefined;

  return (
    <>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter id="lg" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.01" numOctaves={2} seed={4} result="n" />
          <feGaussianBlur in="n" stdDeviation="2" result="nb" />
          <feDisplacementMap in="SourceGraphic" in2="nb" scale={26} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <header className="top glass">
        <div className="logo">
          <FolderIcon />
          Mappe
        </div>
        <nav className="nav" aria-label="Main">
          <a href="/app" aria-current="page">Home</a>
          <span title="Arrives in build step 3">Shares</span>
          <span title="Arrives in build step 2">Profile</span>
        </nav>
        <label className="search">
          <SearchIcon />
          <span className="sr">Search folders</span>
          <input type="search" placeholder="Search folders" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className="pill dark" type="button" onClick={() => pickUpload()}>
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
          onClose={() => setAccount(false)}
        />
      )}

      <main className="wrap">
        <section className="hello">
          <div>
            <h1>{greeting}</h1>
            <p className="mono">
              {filesLabel(totalFiles)} · {list.length} folders · {counts.important} important
            </p>
          </div>
          {mode === "drive" ? (
            <div className="store glass">
              <b>Google Drive</b>
              <div className="bar">
                <i style={{ width: usage?.limit ? `${Math.max(2, Math.min(100, (usage.used / usage.limit) * 100))}%` : "2%" }} />
              </div>
              <span className="mono">{usage ? `${formatBytes(usage.used)} of ${usage.limit ? formatBytes(usage.limit) : "unlimited"} used` : "Connected"}</span>
            </div>
          ) : (
            <div className="store glass">
              <b>Demo mode</b>
              <div className="bar"><i /></div>
              <span className="mono">Saved in this browser only</span>
            </div>
          )}
        </section>

        <div className="sh">
          <h2>Pinned</h2>
          <span className="mono">{list.filter((f) => f.pinned).length} folders</span>
        </div>
        <PinnedShelf folders={list} dropping={dropping} onOpen={openPinned} onDragState={setDropping} onDropFiles={addFiles} />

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
                onClick={() => {
                  capture();
                  setSort((s) => (s === "az" ? "newest" : "az"));
                }}
              >
                <SortIcon />
                {sort === "az" ? "A to Z" : "Newest"}
              </button>
              <button className="pill dark" type="button" onClick={startDraft}>
                <PlusIcon />
                New folder
              </button>
            </div>
          </div>
          <p className="tips">
            <span><b>Double-tap</b> a folder to rename</span>
            <span><b>Right-click</b> or <b>long-press</b> for colour and share links</span>
            <span><b>Drop or paste</b> files onto a folder</span>
          </p>

          <div className="tiles" ref={grid}>
            {draftColor && (
              <article className="tile" data-tile="draft" data-selected="true" style={{ "--c": draftColor } as CSSProperties}>
                <FolderIcon color={draftColor} />
                <NameField label="New folder name" onCommit={commitDraft} onCancel={() => { capture(); setDraftColor(null); }} />
                <p className="mono">0 files</p>
              </article>
            )}
            {folders === null ? (
              <div className="none">Loading folders…</div>
            ) : shown.length ? (
              shown.map((f) => (
                <FolderTile
                  key={f.id}
                  folder={f}
                  selected={selected === f.id}
                  editing={editing === f.id}
                  dropping={dropping === f.id}
                  onTap={tap}
                  onToggleStar={(id) => {
                    const x = byId(id);
                    if (x) patch(id, { starred: !x.starred }, filter === "starred");
                  }}
                  onOpenMenu={openMenu}
                  onRename={commitRename}
                  onCancelRename={() => setEditing(null)}
                  onDragState={setDropping}
                  onDropFiles={addFiles}
                />
              ))
            ) : (
              !draftColor && (
                <div className="none">
                  {query
                    ? `No folder matches “${query}”.`
                    : filter === "starred"
                      ? "Star a folder and it shows up here."
                      : filter === "important"
                        ? "Nothing marked important yet."
                        : "No folders yet. Create your first one."}
                </div>
              )
            )}
          </div>
        </section>
        {mode === "demo" && (
          <p className="note">Demo mode: folders are saved in this browser only. Dropped files are counted, not stored.</p>
        )}
      </main>

      <nav className="dock glass" aria-label="App">
        <button type="button" aria-label="Home" aria-current="page">
          <HomeIcon />
        </button>
        <button type="button" aria-label="Shares" onClick={() => say("Shares arrive in build step 3")}>
          <LinkIcon />
        </button>
        <button type="button" className="plus" aria-label="New folder" onClick={startDraft}>
          <PlusIcon width={24} height={24} />
        </button>
        <button type="button" aria-label="Scan or upload" onClick={() => pickUpload(true)}>
          <CameraIcon />
        </button>
        <button type="button" aria-label="Account" onClick={() => setAccount((a) => !a)}>
          <UserIcon />
        </button>
      </nav>

      <input
        ref={fileInput}
        type="file"
        multiple
        accept="image/*,application/pdf"
        hidden
        onChange={(e) => {
          if (selected) void addFiles(selected, Array.from(e.target.files ?? []));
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
          if (selected) void addFiles(selected, Array.from(e.target.files ?? []), true);
          e.target.value = "";
        }}
      />

      {menu && menuFolder && (
        <FolderMenu
          folder={menuFolder}
          x={menu.x}
          y={menu.y}
          onAction={onMenuAction}
          onColor={(hex) => patch(menuFolder.id, { color: hex })}
          onShare={onShare}
          onClose={() => setMenu(null)}
        />
      )}

      <div className="toast glass" role="status" aria-live="polite" data-on={!!toast}>
        <span>{toast?.msg}</span>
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

function AccountPanel({
  mode,
  user,
  keepOriginal,
  onKeepOriginal,
  onClose,
}: {
  mode: "demo" | "drive";
  user?: DashboardUser;
  keepOriginal: boolean;
  onKeepOriginal: (v: boolean) => void;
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
