import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import {
  type AppConfig,
  type ActivityEvent,
  type ClipboardData,
  type DragData,
  type FileEntry,
  type Loc,
  type LocalShortcuts,
  type Menu,
  type Modal,
  type Panel,
  type SortKey,
  type Tab,
  type TreeNode,
} from "../types";
import { makeSortList, locKey, parentOf } from "../utils";

type ExtendedClipboard = ClipboardData & { mode?: "copy" | "cut" };

export function useFinder() {
  /* ---------- state ---------- */
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [sc, setSc] = useState<LocalShortcuts | null>(null);
  const [panel, setPanel] = useState<Panel>("files");
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeId, setActiveId] = useState("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [tree, setTree] = useState<Record<string, TreeNode>>({});
  const [treeTick, setTreeTick] = useState(0);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [recents, setRecents] = useState<(Loc & { _key: string })[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("zilog.recents") || "[]");
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "icons">("list");
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "name", asc: true });
  const [modal, setModal] = useState<Modal>(null);
  const [folderName, setFolderName] = useState("");
  const [menu, setMenu] = useState<Menu>(null);
  const [status, setStatus] = useState("idle");
  const [logs, setLogs] = useState<ActivityEvent[]>([]);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [externalDragOver, setExternalDragOver] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [clipboard, setClipboard] = useState<ExtendedClipboard | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);

  /* ---------- refs ---------- */
  const reqId = useRef(0);
  const anchor = useRef<string | null>(null);
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const recentsRef = useRef(recents);
  recentsRef.current = recents;
  const locRef = useRef<Loc | null>(null);
  const cfgRef = useRef(config);
  cfgRef.current = config;
  const hiddenRef = useRef(showHidden);
  hiddenRef.current = showHidden;
  const sortRef = useRef(sort);
  sortRef.current = sort;
  const expandedKeysRef = useRef(expandedKeys);
  expandedKeysRef.current = expandedKeys;
  const dragDataRef = useRef<DragData | null>(null);
  const isInternalDragRef = useRef(false);
  const clipboardRef = useRef<ExtendedClipboard | null>(null);
  clipboardRef.current = clipboard;
  const toastTimerRef = useRef<number | undefined>(undefined);

  const flash = useCallback((m: string) => {
    setToast(m);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2200);
  }, []);

  const activeTab = tabs.find((t) => t.id === activeId) ?? null;
  const loc = activeTab?.loc ?? null;
  locRef.current = loc;

  /* ---------- sorting ---------- */
  const sortList = useMemo(() => makeSortList(sort), [sort]);

  /* ---------- load ---------- */
  const load = useCallback(
    async (l: Loc, rid: number, preserveTree = false) => {
      setLoading(true);
      setError(null);
      if (!preserveTree) {
        setEntries([]);
        setTree({});
      }
      try {
        let list: FileEntry[];
        if (l.type === "local")
          list = await invoke<FileEntry[]>("list_local_dir", {
            dirPath: l.path,
            showHidden: hiddenRef.current,
          });
        else if (l.type === "remote")
          list = await invoke<FileEntry[]>("list_remote_dir", {
            serverId: l.serverId,
            relPath: l.path,
          });
        else if (l.type === "shared")
          list = (cfgRef.current?.servers ?? []).map((s) => ({
            name: s.name,
            path: s.id,
            is_dir: true,
            size: 0,
            modified: "",
            is_icloud_stub: false,
          }));
        else
          list = recentsRef.current.map((r) => ({
            name: r.type === "local" ? r.title : r.type === "remote" ? r.name : "—",
            path: JSON.stringify(r),
            is_dir: true,
            size: 0,
            modified: "",
            is_icloud_stub: false,
          }));
        if (rid === reqId.current) setEntries(list);
        if (preserveTree && expandedKeysRef.current.size > 0) {
          const keysToRefetch = Array.from(expandedKeysRef.current);
          const currentSortList = makeSortList(sortRef.current);
          for (const key of keysToRefetch) {
            try {
              let kids: FileEntry[];
              if (l.type === "local")
                kids = await invoke<FileEntry[]>("list_local_dir", {
                  dirPath: key,
                  showHidden: hiddenRef.current,
                });
              else if (l.type === "remote")
                kids = await invoke<FileEntry[]>("list_remote_dir", {
                  serverId: l.serverId,
                  relPath: key,
                });
              else continue;
              setTree((t) => ({ ...t, [key]: { entries: currentSortList(kids) } }));
            } catch {}
          }
        }
      } catch (e) {
        if (rid === reqId.current) {
          setEntries([]);
          setError(String(e));
        }
      } finally {
        if (rid === reqId.current) setLoading(false);
      }
    },
    []
  );

  /* ---------- navigation ---------- */
  const pushRecent = useCallback((l: Loc) => {
    const key = locKey(l);
    if (!key) return;
    setRecents((rs) => {
      const next = [
        { ...l, _key: key } as Loc & { _key: string },
        ...rs.filter((r) => r._key !== key),
      ].slice(0, 15);
      localStorage.setItem("zilog.recents", JSON.stringify(next));
      return next;
    });
  }, []);

  const go = useCallback(
    (l: Loc, record = true) => {
      const rid = ++reqId.current;
      setPanel("files");
      setSelected([]);
      setQuery("");
      const t = tabsRef.current.find((x) => x.id === activeIdRef.current);
      if (!t) return;
      let stack = t.stack,
        idx = t.idx;
      if (record) {
        stack = [...t.stack.slice(0, t.idx + 1), l];
        idx = stack.length - 1;
      }
      setTabs((ts) => ts.map((x) => (x.id === t.id ? { ...x, loc: l, stack, idx } : x)));
      if (record) pushRecent(l);
      load(l, rid);
    },
    [load, pushRecent]
  );

  const goLocal = useCallback(
    (title: string, path: string) => go({ type: "local", title, root: path, path }),
    [go]
  );
  const goRemote = useCallback(
    (s: { id: string; name: string }, path = "") =>
      go({ type: "remote", serverId: s.id, name: s.name, path }),
    [go]
  );
  const refresh = useCallback(() => {
    if (loc) {
      load(loc, ++reqId.current, true);
      setTreeTick((n) => n + 1);
    }
  }, [loc, load]);

  const step = useCallback(
    (d: number) => {
      const t = tabsRef.current.find((x) => x.id === activeIdRef.current);
      if (!t) return;
      const n = t.idx + d;
      if (n < 0 || n >= t.stack.length) return;
      const l = t.stack[n];
      setTabs((ts) => ts.map((x) => (x.id === t.id ? { ...x, loc: l, idx: n } : x)));
      setPanel("files");
      setSelected([]);
      setQuery("");
      load(l, ++reqId.current);
    },
    [load]
  );

  const canBack = (activeTab?.idx ?? 0) > 0;
  const canFwd = activeTab ? activeTab.idx < activeTab.stack.length - 1 : false;
  const canUp =
    loc?.type === "remote"
      ? loc.path !== ""
      : loc?.type === "local"
      ? loc.path !== loc.root && loc.path !== "/"
      : false;

  const goUp = useCallback(() => {
    if (!loc || !canUp) return;
    if (loc.type === "local") go({ ...loc, path: loc.path.split("/").slice(0, -1).join("/") || "/" });
    else if (loc.type === "remote")
      go({ ...loc, path: loc.path.split("/").filter(Boolean).slice(0, -1).join("/") });
  }, [loc, canUp, go]);

  /* ---------- toggle expand ---------- */
  const toggle = useCallback(
    async (it: FileEntry) => {
      if (!loc || (loc.type !== "local" && loc.type !== "remote")) return;
      const p = it.path;
      if (tree[p]) {
        setTree((t) => {
          const n = { ...t };
          delete n[p];
          return n;
        });
        setExpandedKeys((prev) => {
          const next = new Set(prev);
          next.delete(p);
          return next;
        });
        return;
      }
      setTree((t) => ({ ...t, [p]: { loading: true } }));
      try {
        const kids =
          loc.type === "remote"
            ? await invoke<FileEntry[]>("list_remote_dir", { serverId: loc.serverId, relPath: p })
            : await invoke<FileEntry[]>("list_local_dir", { dirPath: p, showHidden: hiddenRef.current });
        setTree((t) => ({ ...t, [p]: { entries: sortList(kids) } }));
        setExpandedKeys((prev) => new Set(prev).add(p));
      } catch {
        setTree((t) => ({ ...t, [p]: { entries: [] } }));
      }
    },
    [loc, tree, sortList]
  );

  /* ---------- open item ---------- */
  const openItem = useCallback(
    async (it: FileEntry) => {
      if (!loc) return;
      if (loc.type === "shared") {
        const s = config?.servers.find((x) => x.id === it.path);
        if (s) goRemote(s);
        return;
      }
      if (loc.type === "recents") {
        try {
          go(JSON.parse(it.path) as Loc);
        } catch {}
        return;
      }
      if (it.is_dir) {
        go({ ...loc, path: it.path } as Loc);
        return;
      }
      try {
        if (loc.type === "local") await invoke("open_local_path", { path: it.path });
        else {
          flash(`Downloading "${it.name}"…`);
          await invoke("open_remote_path", { serverId: loc.serverId, relPath: it.path });
        }
      } catch (e) {
        setError(`Gagal membuka "${it.name}": ${String(e)}`);
      }
    },
    [loc, config, go, goRemote, flash]
  );

  /* ---------- tabs ---------- */
  const newTab = useCallback(
    (l: Loc) => {
      const id = `tab-${Date.now()}`;
      setTabs((ts) => [...ts, { id, loc: l, stack: [l], idx: 0 }]);
      setActiveId(id);
      load(l, ++reqId.current);
    },
    [load]
  );
  const switchTab = useCallback(
    (id: string) => {
      const t = tabsRef.current.find((x) => x.id === id);
      if (!t) return;
      setActiveId(id);
      setPanel("files");
      setSelected([]);
      setQuery("");
      load(t.loc, ++reqId.current);
    },
    [load]
  );
  const closeTab = useCallback(
    (id: string) => {
      if (tabs.length <= 1) return;
      const i = tabs.findIndex((t) => t.id === id);
      const next = tabs.filter((t) => t.id !== id);
      setTabs(next);
      if (id === activeId) {
        const n = next[Math.min(i, next.length - 1)];
        setActiveId(n.id);
        load(n.loc, ++reqId.current);
      }
    },
    [tabs, activeId, load]
  );

  /* ---------- derived ---------- */
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = showHidden ? entries : entries.filter((e) => !e.name.startsWith("."));
    if (q) list = list.filter((e) => e.name.toLowerCase().includes(q));
    return sortList(list);
  }, [entries, query, showHidden, sortList]);

  const rows = useMemo(() => {
    const out: { it: FileEntry; depth: number }[] = [];
    const walk = (list: FileEntry[], depth: number) => {
      for (const it of list) {
        out.push({ it, depth });
        const node = tree[it.path];
        if (it.is_dir && node?.entries) {
          const kids = showHidden ? node.entries : node.entries.filter((e) => !e.name.startsWith("."));
          walk(sortList(kids), depth + 1);
        }
      }
    };
    walk(visible, 0);
    return out;
  }, [visible, tree, sortList, showHidden]);

  const crumbs = useMemo(() => {
    if (!loc) return [];
    if (loc.type === "remote")
      return loc.path
        .split("/")
        .filter(Boolean)
        .map((s, i, a) => ({ label: s, path: a.slice(0, i + 1).join("/") }));
    if (loc.type !== "local") return [];
    const rel = loc.path.startsWith(loc.root) ? loc.path.slice(loc.root.length) : loc.path;
    return rel
      .split("/")
      .filter(Boolean)
      .map((s, i, a) => ({ label: s, path: `${loc.root}/${a.slice(0, i + 1).join("/")}` }));
  }, [loc]);

  const isSynced = useCallback(
    (p: string) =>
      !!config?.profiles.some(
        (x) => x.enabled && x.local_dir && (p === x.local_dir || p.startsWith(x.local_dir + "/"))
      ),
    [config]
  );

  /* ---------- selection ---------- */
  const selectItem = useCallback(
    (it: FileEntry, e: React.MouseEvent) => {
      if (e.metaKey || e.ctrlKey) {
        setSelected((s) => (s.includes(it.path) ? s.filter((x) => x !== it.path) : [...s, it.path]));
        anchor.current = it.path;
      } else if (e.shiftKey && anchor.current) {
        const a = rows.findIndex((v) => v.it.path === anchor.current);
        const b = rows.findIndex((v) => v.it.path === it.path);
        if (a !== -1 && b !== -1) {
          setSelected(rows.slice(Math.min(a, b), Math.max(a, b) + 1).map((v) => v.it.path));
        } else {
          setSelected([it.path]);
        }
      } else {
        setSelected([it.path]);
        anchor.current = it.path;
      }
    },
    [rows]
  );

  const selectedItems = useMemo(() => {
    const byPath = new Map<string, FileEntry>();
    for (const e of entries) byPath.set(e.path, e);
    for (const node of Object.values(tree)) {
      for (const e of node.entries ?? []) byPath.set(e.path, e);
    }
    return selected.map(
      (p) =>
        byPath.get(p) ?? {
          name: p.split("/").filter(Boolean).pop() || p,
          path: p,
          is_dir: false,
          size: 0,
          modified: "",
          is_icloud_stub: false,
        }
    );
  }, [selected, entries, tree]);

  /* ---------- drag & drop ---------- */
  const onRowDragStart = useCallback(
    (e: React.DragEvent, it: FileEntry) => {
      if (!loc || (loc.type !== "local" && loc.type !== "remote")) return;
      const items = selected.includes(it.path) ? selectedItems : [it];
      const data: DragData = {
        paths: items.map((i) => i.path),
        sourceType: loc.type,
        sourceId: loc.type === "remote" ? loc.serverId : undefined,
      };
      dragDataRef.current = data;
      isInternalDragRef.current = true;
      const serialized = JSON.stringify(data);
      e.dataTransfer.setData("text/plain", serialized);
      e.dataTransfer.setData("application/json", serialized);
      e.dataTransfer.effectAllowed = "copyMove";
    },
    [loc, selected, selectedItems]
  );

  const onRowDragEnd = useCallback(() => {
    dragDataRef.current = null;
    isInternalDragRef.current = false;
    setDragTarget(null);
  }, []);

  const doDrop = useCallback(
    async (data: DragData, target: Loc, move: boolean, actionLabel?: string) => {
      const label = actionLabel ?? (move ? "Moved" : "Copied");
      if (!data.paths.length) {
        flash("Tidak ada item");
        return false;
      }
      try {
        if (data.sourceType === "local" && target.type === "local") {
          const outside = data.paths.filter(
            (p) =>
              parentOf(p) !== target.path &&
              p !== target.path &&
              !target.path.startsWith(p + "/")
          );
          if (outside.length === 0) {
            flash("Item sudah berada di folder ini atau target tidak valid");
            return false;
          }
          await invoke("copy_local_items", { srcPaths: outside, destDir: target.path });
          data = { ...data, paths: outside };
        } else if (data.sourceType === "local" && target.type === "remote") {
          await invoke<number>("upload_dropped_paths", {
            serverId: target.serverId,
            localPaths: data.paths,
            targetRemoteDir: target.path,
          });
        } else if (data.sourceType === "remote" && target.type === "local") {
          await invoke("download_remote_items", {
            serverId: data.sourceId!,
            remotePaths: data.paths,
            destLocalDir: target.path,
          });
        } else {
          flash("Copy/Move antar remote belum didukung — download dulu ke lokal.");
          return false;
        }
        if (move) {
          for (const p of data.paths) {
            if (data.sourceType === "local") await invoke("delete_local_item", { itemPath: p });
            else await invoke("delete_remote_item", { serverId: data.sourceId!, relPath: p });
          }
        }
        flash(`${label} ${data.paths.length} item${data.paths.length > 1 ? "s" : ""}`);
        setSelected([]);
        const l = locRef.current;
        if (l) load(l, ++reqId.current, true);
        setTreeTick((n) => n + 1);
        return true;
      } catch (e) {
        console.error("[doDrop] FAILED", e);
        setError(String(e));
        flash(`${label} gagal: ${String(e)}`);
        return false;
      }
    },
    [flash, load]
  );

  // Pointer-based internal drop (kebal dari bug HTML5 DnD di WKWebView Tauri v2)
  const internalDrop = useCallback(
    async (paths: string[], targetFolderPath: string, move: boolean) => {
      const currentLoc = locRef.current;
      if (!currentLoc || (currentLoc.type !== "local" && currentLoc.type !== "remote")) return;
      if (!paths.length) return;
      const targetLoc = { ...currentLoc, path: targetFolderPath } as Loc;
      await doDrop(
        {
          paths,
          sourceType: currentLoc.type,
          sourceId: currentLoc.type === "remote" ? currentLoc.serverId : undefined,
        },
        targetLoc,
        move
      );
    },
    [doDrop]
  );

  const shouldMove = (data: DragData, target: Loc, altKey: boolean) =>
    data.sourceType === "local" && target.type === "local" ? !altKey : altKey;

  const listDragOver = useCallback((e: React.DragEvent) => {
    if (!dragDataRef.current) return;
    e.preventDefault();
    const isLocalSame = dragDataRef.current.sourceType === "local" && locRef.current?.type === "local";
    e.dataTransfer.dropEffect = isLocalSame ? (e.altKey ? "copy" : "move") : (e.altKey ? "move" : "copy");
    setDragTarget("list");
  }, []);

  const listDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragTarget(null);
      if (dragDataRef.current && loc && (loc.type === "local" || loc.type === "remote")) {
        doDrop(dragDataRef.current, loc, shouldMove(dragDataRef.current, loc, e.altKey));
      }
    },
    [loc, doDrop]
  );

  const rowDragOver = useCallback((e: React.DragEvent, it: FileEntry) => {
    if (!dragDataRef.current || !it.is_dir) return;
    e.preventDefault();
    e.stopPropagation();
    const isLocalSame = dragDataRef.current.sourceType === "local" && locRef.current?.type === "local";
    e.dataTransfer.dropEffect = isLocalSame ? (e.altKey ? "copy" : "move") : (e.altKey ? "move" : "copy");
    setDragTarget(`row:${it.path}`);
  }, []);

  const rowDrop = useCallback(
    (e: React.DragEvent, it: FileEntry) => {
      if (!dragDataRef.current || !it.is_dir || !loc) return;
      e.preventDefault();
      e.stopPropagation();
      setDragTarget(null);
      const targetLoc = { ...loc, path: it.path } as Loc;
      doDrop(dragDataRef.current, targetLoc, shouldMove(dragDataRef.current, targetLoc, e.altKey));
    },
    [loc, doDrop]
  );

  const sideDragOver = useCallback((e: React.DragEvent, key: string) => {
    if (!dragDataRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    setDragTarget(`side:${key}`);
  }, []);

  const sideDrop = useCallback(
    (e: React.DragEvent, target: Loc) => {
      e.preventDefault();
      e.stopPropagation();
      setDragTarget(null);
      if (dragDataRef.current) {
        doDrop(dragDataRef.current, target, shouldMove(dragDataRef.current, target, e.altKey));
      }
    },
    [doDrop]
  );

  /* ---------- clipboard ---------- */
  const copySelected = useCallback(() => {
    if (!loc || selectedItems.length === 0) {
      flash("Tidak ada item yang dipilih");
      return;
    }
    setClipboard({ paths: selectedItems.map((i) => i.path), source: loc, mode: "copy" });
    flash(`${selectedItems.length} item${selectedItems.length > 1 ? "s" : ""} copied`);
  }, [loc, selectedItems, flash]);

  const cutSelected = useCallback(() => {
    if (!loc || selectedItems.length === 0) {
      flash("Tidak ada item yang dipilih");
      return;
    }
    setClipboard({ paths: selectedItems.map((i) => i.path), source: loc, mode: "cut" });
    flash(`${selectedItems.length} item${selectedItems.length > 1 ? "s" : ""} cut`);
  }, [loc, selectedItems, flash]);

  const pasteToCurrent = useCallback(
    async (targetItem?: FileEntry, forceMove?: boolean) => {
      const cb = clipboardRef.current;
      const currentLoc = locRef.current;
      if (!cb || cb.paths.length === 0) {
        flash("Clipboard kosong — copy/cut dulu");
        return;
      }
      if (!currentLoc || (currentLoc.type !== "local" && currentLoc.type !== "remote")) {
        flash("Tidak ada lokasi tujuan");
        return;
      }

      let targetLoc: Loc = currentLoc;
      if (targetItem) {
        const destPath = targetItem.is_dir ? targetItem.path : parentOf(targetItem.path);
        if (destPath) targetLoc = { ...currentLoc, path: destPath } as Loc;
      }

      const isMove = forceMove ?? cb.mode === "cut";
      const ok = await doDrop(
        {
          paths: cb.paths,
          sourceType: cb.source.type as "local" | "remote",
          sourceId: cb.source.type === "remote" ? (cb.source as any).serverId : undefined,
        },
        targetLoc,
        isMove,
        isMove ? "Moved" : "Pasted"
      );
      if (ok && isMove) setClipboard(null);
    },
    [doDrop, flash]
  );

  const copyUrl = useCallback(
    async (it: FileEntry) => {
      let text = it.path;
      if (loc?.type === "remote") {
        const srv = config?.servers.find((s) => s.id === loc.serverId);
        text = `${(srv?.url ?? "").replace(/\/+$/, "")}/${it.path.replace(/^\/+/, "")}`;
      }
      try {
        await navigator.clipboard.writeText(text);
        flash(loc?.type === "remote" ? "URL disalin" : "Path disalin");
      } catch {
        setError("Clipboard ditolak webview");
      }
    },
    [loc, config, flash]
  );

  /* ---------- actions ---------- */
  const saveConfig = useCallback(async (c: AppConfig) => {
    await invoke("save_config", { config: c });
  }, []);

  const upload = useCallback(
    async (serverId: string, paths: string[], targetDir: string) => {
      setBusy(true);
      try {
        await invoke<number>("upload_dropped_paths", {
          serverId,
          localPaths: paths,
          targetRemoteDir: targetDir,
        });
        flash(`${paths.length} item uploaded`);
        const l = locRef.current;
        if (l?.type === "remote" && l.serverId === serverId) {
          load(l, ++reqId.current, true);
          setTreeTick((n) => n + 1);
        }
      } catch (e) {
        setError(String(e));
      } finally {
        setBusy(false);
      }
    },
    [flash, load]
  );

  const syncFolderToWebdav = useCallback(
    async (it: FileEntry, serverId: string) => {
      if (!config) return;
      const prof = {
        id: `prof-${Date.now()}`,
        name: it.name,
        server_id: serverId,
        local_dir: it.path,
        remote_subpath: it.name,
        enabled: true,
        delete_remote: false,
      };
      const next = { ...config, profiles: [...config.profiles, prof] };
      setConfig(next);
      try {
        await saveConfig(next);
        await invoke("trigger_sync", { profileId: prof.id });
        flash(`"${it.name}" now syncs to WebDAV`);
      } catch (e) {
        setError(String(e));
      }
    },
    [config, saveConfig, flash]
  );

  const createFolder = useCallback(async () => {
    const clean = folderName.trim().replace(/^\/+|\/+$/g, "");
    if (!clean || !loc) return;
    try {
      if (loc.type === "local")
        await invoke("create_local_dir", { dirPath: `${loc.path}/${clean}` });
      else if (loc.type === "remote")
        await invoke("create_remote_dir", {
          serverId: loc.serverId,
          relPath: loc.path ? `${loc.path}/${clean}` : clean,
        });
      setFolderName("");
      setModal(null);
      refresh();
    } catch (e) {
      setError(String(e));
      setModal(null);
    }
  }, [folderName, loc, refresh]);

  const deleteSelected = useCallback(async () => {
    if (!loc) return;
    try {
      for (const it of selectedItems) {
        if (loc.type === "local")
          await invoke("delete_local_item", { itemPath: it.path });
        else if (loc.type === "remote")
          await invoke("delete_remote_item", {
            serverId: loc.serverId,
            relPath: it.path,
          });
      }
      setSelected([]);
    } catch (e) {
      setError(String(e));
    }
    setModal(null);
    refresh();
  }, [loc, selectedItems, refresh]);

  const pickAndUpload = useCallback(async () => {
    if (loc?.type !== "remote") return;
    const picked = await open({ multiple: true, directory: false });
    if (!picked) return;
    await upload(
      loc.serverId,
      Array.isArray(picked) ? picked : [picked],
      loc.path
    );
  }, [loc, upload]);

  const syncAll = useCallback(async () => {
    if (!config) return;
    await saveConfig(config);
    await invoke("trigger_sync", { profileId: null });
  }, [config, saveConfig]);

  /* ---------- settings helpers ---------- */
  const patchServer = useCallback(
  (id: string, p: Partial<AppConfig["servers"][0]>) => {
    if (!config) return;
    setConfig({
      ...config,
      servers: config.servers.map((s) => (s.id === id ? { ...s, ...p } : s)),
    });
  },
  [config]
);

  const patchProfile = useCallback(
  (id: string, p: Partial<AppConfig["profiles"][0]>) => {
    if (!config) return;
    setConfig({
      ...config,
      profiles: config.profiles.map((s) => (s.id === id ? { ...s, ...p } : s)),
    });
  },
  [config]
);

  const persist = useCallback(
    async (c: AppConfig) => {
      setConfig(c);
      await saveConfig(c);
      flash("Saved");
    },
    [saveConfig, flash]
  );

  const addServer = useCallback(() => {
    if (!config) return;
    persist({
      ...config,
      servers: [
        ...config.servers,
        {
          id: `srv-${Date.now()}`,
          name: `webdav-${config.servers.length + 1}`,
          url: "https://",
          username: "admin",
          password: "",
          allow_insecure_tls: false,
        },
      ],
    });
  }, [config, persist]);

  const addProfile = useCallback(async () => {
    if (!config) return;
    const p = await open({ directory: true, multiple: false });
    if (typeof p !== "string") return;
    const n = p.split("/").filter(Boolean).pop() || "Folder";
    persist({
      ...config,
      profiles: [
        ...config.profiles,
        {
          id: `prof-${Date.now()}`,
          name: n,
          server_id: config.servers[0]?.id || "",
          local_dir: p,
          remote_subpath: n,
          enabled: true,
          delete_remote: false,
        },
      ],
    });
  }, [config, persist]);

  /* ---------- init + events ---------- */
  const init = useCallback(() => {
    setLoading(true);
    Promise.all([
      invoke<AppConfig>("get_config").catch(
        () =>
          ({
            auto_sync: true,
            exclude_macos_junk: true,
            servers: [],
            profiles: [],
          }) as AppConfig
      ),
      invoke<LocalShortcuts>("get_local_shortcuts").catch(() => null),
    ]).then(([cfg, s]) => {
      setConfig(cfg);
      const shortcuts: LocalShortcuts =
        s ?? {
          home: "",
          icloud_drive: "",
          my_documents: "",
          desktop: "",
          documents: "",
          downloads: "",
        };
      setSc(shortcuts);
      if (!s) setError("Tidak bisa membaca shortcut folder lokal.");
      const start = shortcuts.documents || shortcuts.home;
      const first: Loc = { type: "local", title: "Documents", root: start, path: start };
      const id = `tab-${Date.now()}`;
      setTabs([{ id, loc: first, stack: [first], idx: 0 }]);
      setActiveId(id);
      load(first, ++reqId.current);
    });
  }, [load]);

  useEffect(() => {
    init();
    const a = listen<ActivityEvent>("sync-activity", (e) =>
      setLogs((p) => [e.payload, ...p].slice(0, 250))
    );
    const b = listen<string>("sync-status", (e) => setStatus(e.payload));

    const findDropFolderAt = (pos?: { x: number; y: number }) => {
      if (!pos) return null;
      const dpr = window.devicePixelRatio || 1;
      const el = document
        .elementFromPoint(pos.x / dpr, pos.y / dpr)
        ?.closest<HTMLElement>("[data-drop-folder]");
      return el?.dataset.dropFolder ?? null;
    };

    const c = getCurrentWindow().onDragDropEvent(async (ev) => {
      const payload = ev.payload as {
        type: string;
        paths?: string[];
        position?: { x: number; y: number };
      };
      if (isInternalDragRef.current) return;

      if (payload.type === "over" || payload.type === "enter") {
        setExternalDragOver(true);
        const folder = findDropFolderAt(payload.position);
        setDragTarget(folder ? `row:${folder}` : "list");
      } else if (payload.type === "leave") {
        setExternalDragOver(false);
        setDragTarget(null);
      } else if (payload.type === "drop") {
        setExternalDragOver(false);
        setDragTarget(null);
        const paths = payload.paths;
        const l = locRef.current;
        if (!paths?.length) return;

        const hoveredFolder = findDropFolderAt(payload.position);
        if (l?.type === "local") {
          const destDir = hoveredFolder || l.path;
          try {
            await invoke("copy_local_items", { srcPaths: paths, destDir });
            flash(`${paths.length} item copied`);
            load(l, ++reqId.current, true);
            setTreeTick((n) => n + 1);
          } catch (e) {
            setError(String(e));
          }
        } else {
          const sid =
            l?.type === "remote" ? l.serverId : cfgRef.current?.servers[0]?.id;
          if (!sid) return;
          await upload(sid, paths, hoveredFolder || (l?.type === "remote" ? l.path : ""));
          setTreeTick((n) => n + 1);
        }
      }
    });

    return () => {
      a.then((f) => f());
      b.then((f) => f());
      c.then((f) => f());
    };
  }, [init, flash, load, upload]);

  /* ---------- context menu auto-close ---------- */
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      const el = document.getElementById("zilog-context-menu");
      if (el && e.target instanceof Node && el.contains(e.target)) return;
      setMenu(null);
    };
    window.addEventListener("click", close, true);
    window.addEventListener("contextmenu", close, true);
    window.addEventListener("wheel", close, true);
    window.addEventListener("blur", close);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("click", close, true);
      window.removeEventListener("contextmenu", close, true);
      window.removeEventListener("wheel", close, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("keydown", esc);
    };
  }, [menu]);

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,select,textarea")) return;
      if (panel !== "files" || modal || !loc) return;
      const meta = e.metaKey || e.ctrlKey;
      const idx = rows.findIndex((v) => v.it.path === selected[selected.length - 1]);
      if (meta && e.key === "ArrowUp") {
        e.preventDefault();
        goUp();
      } else if (meta && e.key === "ArrowDown") {
        e.preventDefault();
        if (selectedItems[0]) openItem(selectedItems[0]);
      } else if (
        (e.key === "Enter" || (meta && e.key.toLowerCase() === "o")) &&
        selectedItems[0]
      ) {
        e.preventDefault();
        openItem(selectedItems[0]);
      } else if (
        e.key === "ArrowRight" &&
        selectedItems[0]?.is_dir &&
        !tree[selectedItems[0].path]
      )
        toggle(selectedItems[0]);
      else if (
        e.key === "ArrowLeft" &&
        selectedItems[0]?.is_dir &&
        tree[selectedItems[0].path]
      )
        toggle(selectedItems[0]);
      else if (meta && e.key === "[") step(-1);
      else if (meta && e.key === "]") step(1);
      else if (meta && e.key === "Backspace" && selected.length)
        setModal({ kind: "delete" });
      else if (meta && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setModal({ kind: "folder" });
      } else if (meta && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelected(rows.map((v) => v.it.path));
      } else if (meta && e.key.toLowerCase() === "c" && selectedItems.length > 0) {
        e.preventDefault();
        copySelected();
      } else if (meta && e.key.toLowerCase() === "x" && selectedItems.length > 0) {
        e.preventDefault();
        cutSelected();
      } else if (meta && e.key.toLowerCase() === "v" && clipboard) {
        e.preventDefault();
        pasteToCurrent(undefined, e.altKey ? true : undefined);
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = Math.max(
          0,
          Math.min(rows.length - 1, idx + (e.key === "ArrowDown" ? 1 : -1))
        );
        if (rows[n]) {
          setSelected([rows[n].it.path]);
          anchor.current = rows[n].it.path;
        }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  return {
    hiddenRef,
    saveConfig,
    config,
    setConfig,
    sc,
    panel,
    setPanel,
    tabs,
    activeId,
    entries,
    tree,
    treeTick,
    loading,
    error,
    setError,
    selected,
    setSelected,
    query,
    setQuery,
    showHidden,
    setShowHidden,
    viewMode,
    setViewMode,
    sort,
    setSort,
    modal,
    setModal,
    folderName,
    setFolderName,
    menu,
    setMenu,
    status,
    logs,
    setLogs,
    toast,
    busy,
    externalDragOver,
    showSearch,
    setShowSearch,
    clipboard,
    dragTarget,
    setDragTarget,
    loc,
    activeTab,
    visible,
    rows,
    crumbs,
    selectedItems,
    canBack,
    canFwd,
    canUp,
    isSynced,
    flash,
    go,
    goLocal,
    goRemote,
    refresh,
    step,
    goUp,
    toggle,
    openItem,
    newTab,
    switchTab,
    closeTab,
    selectItem,
    onRowDragStart,
    onRowDragEnd,
    listDragOver,
    listDrop,
    rowDragOver,
    rowDrop,
    sideDragOver,
    sideDrop,
    internalDrop,
    copySelected,
    cutSelected,
    pasteToCurrent,
    copyUrl,
    upload,
    syncFolderToWebdav,
    createFolder,
    deleteSelected,
    pickAndUpload,
    syncAll,
    patchServer,
    patchProfile,
    persist,
    addServer,
    addProfile,
    init,
    reqId,
  };
}