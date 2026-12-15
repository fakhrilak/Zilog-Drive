import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Folder, CloudOff, CheckCircle2, ChevronRight, Eye, EyeOff, FolderPlus,
  UploadCloud, RefreshCw, AlertCircle, Terminal, FileText, FileCode, FileArchive,
  FileImage, FileVideo, FileAudio, FileJson, FileType2, File,
} from "lucide-react";
import type { FileEntry, Loc, TreeNode } from "../types";
import { formatBytes, fmtDate, kindOf, getFileIconName, FILE_ICON_COLORS, parentOf } from "../utils";
import { RED } from "../constants";

interface FileListProps {
  loc: Loc | null;
  loading: boolean;
  error: string | null;
  rows: { it: FileEntry; depth: number }[];
  visible: FileEntry[];
  selected: string[];
  viewMode: "list" | "icons";
  query: string;
  tree: Record<string, TreeNode>;
  treeTick: number;
  showHidden: boolean;
  dragTarget: string | null;
  onSelectItem: (it: FileEntry, e: React.MouseEvent) => void;
  onSelectMany: (paths: string[]) => void;
  onSetDragTarget: (target: string | null) => void;
  onInternalDrop: (paths: string[], targetFolderPath: string, move: boolean) => void;
  onOpenItem: (it: FileEntry) => void;
  onDragStart: (e: React.DragEvent, it: FileEntry) => void;
  onDragEnd: () => void;
  onRowDragOver: (e: React.DragEvent, it: FileEntry) => void;
  onRowDrop: (e: React.DragEvent, it: FileEntry) => void;
  onListDragOver: (e: React.DragEvent) => void;
  onListDragLeave: () => void;
  onListDrop: (e: React.DragEvent) => void;
  onToggle: (it: FileEntry) => void;
  onRefresh: () => void;
  onPickUpload: () => void;
  onShowHiddenToggle: () => void;
  onNewFolder: () => void;
  onSetError: (e: string | null) => void;
  onSetPanel: (p: "files" | "settings" | "activity") => void;
  onContextMenu: (e: React.MouseEvent, item: FileEntry | null) => void;
  onBreadcrumbClick: (l: Loc) => void;
  crumbs: { label: string; path: string }[];
  title: string;
  isSynced: (p: string) => boolean;
  sortKey: string;
  sortAsc: boolean;
  onSortChange: (key: "name" | "modified" | "size" | "kind") => void;
}

const SortHead = ({ k, label, cls, sortKey, sortAsc, onSortChange }: {
  k: "name" | "modified" | "size" | "kind"; label: string; cls: string;
  sortKey: string; sortAsc: boolean;
  onSortChange: (key: "name" | "modified" | "size" | "kind") => void;
}) => (
  <button data-no-drag onClick={() => onSortChange(k)}
    className={`${cls} flex items-center gap-1 hover:text-white ${k === "size" ? "justify-end" : ""}`}>
    {label}
    {sortKey === k && (sortAsc ? <ChevronRight className="w-2.5 h-2.5 -rotate-90" /> : <ChevronRight className="w-2.5 h-2.5 rotate-90" />)}
  </button>
);

const FileIcon = ({ it, big }: { it: FileEntry; big?: boolean }) => {
  if (it.is_dir) {
    const c = big ? "w-12 h-12" : "w-4 h-4";
    return <Folder className={`${c} shrink-0 text-[#f0704e] fill-[#f0704e]/45`} strokeWidth={1.4} />;
  }
  const iconName = getFileIconName(it.name, false);
  const color = FILE_ICON_COLORS[iconName];
  const c = big ? "w-10 h-10" : "w-4 h-4";
  const sw = big ? 1.4 : 1.8;
  switch (iconName) {
    case "shell": return <Terminal className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "pdf": return <FileText className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "python": case "rust": case "javascript": case "typescript": case "java":
    case "go": case "c": case "html": case "css":
      return <FileCode className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "archive": return <FileArchive className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "image": return <FileImage className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "video": return <FileVideo className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "audio": return <FileAudio className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "json": return <FileJson className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    case "markdown": case "text": return <FileType2 className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
    default: return <File className={`${c} shrink-0`} style={{ color }} strokeWidth={sw} />;
  }
};

const ExtBadge = ({ name, isDir }: { name: string; isDir: boolean }) => {
  if (isDir) return null;
  const ext = name.includes(".") ? name.split(".").pop()!.toUpperCase() : "";
  if (!ext || ext.length > 4) return null;
  return <span className="absolute -bottom-1 -right-1 text-[7px] font-bold px-1 rounded bg-zinc-800/90 text-zinc-300 border border-white/10 leading-tight">{ext}</span>;
};

const Badges = ({ it, isSynced, locType }: { it: FileEntry; isSynced: (p: string) => boolean; locType: Loc["type"] }) => (
  <>
    {it.is_icloud_stub && <CloudOff className="w-3 h-3 text-sky-300 shrink-0" />}
    {locType === "local" && it.is_dir && isSynced(it.path) && (
      <span title="Synced to WebDAV"><CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" /></span>
    )}
  </>
);

export function FileList({
  loc, loading, error, visible, selected, viewMode, query, treeTick, showHidden, dragTarget,
  onSelectItem, onSelectMany, onSetDragTarget, onInternalDrop, onOpenItem,
  onRefresh, onPickUpload, onShowHiddenToggle, onNewFolder, onSetPanel,
  onContextMenu, onBreadcrumbClick, crumbs, title, isSynced, sortKey, sortAsc, onSortChange,
}: FileListProps) {
  const isDraggable = loc?.type === "local" || loc?.type === "remote";
  const listRef = useRef<HTMLDivElement>(null);
  const suppressClickRef = useRef(false);
  const lastClickedRef = useRef<string | null>(null);

  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    x: number;
    y: number;
    count: number;
    isCopy: boolean;
  } | null>(null);

  /* ===== STATE EXPAND LOKAL ===== */
  const [localTree, setLocalTree] = useState<Record<string, TreeNode>>({});

  const folderKey =
    loc?.type === "local" ? `L:${loc.path}` :
    loc?.type === "remote" ? `R:${loc.serverId}:${loc.path}` : "X";
  useEffect(() => { setLocalTree({}); }, [folderKey, showHidden]);

  const sortKids = (list: FileEntry[]) => {
    const out = [...list];
    out.sort((a, b) => {
      if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
    });
    return out;
  };

  useEffect(() => {
    if (treeTick === 0 || !loc || (loc.type !== "local" && loc.type !== "remote")) return;
    const openPaths = Object.keys(localTree);
    if (openPaths.length === 0) return;

    (async () => {
      for (const p of openPaths) {
        try {
          const kids: FileEntry[] =
            loc.type === "remote"
              ? await invoke<FileEntry[]>("list_remote_dir", { serverId: loc.serverId, relPath: p })
              : await invoke<FileEntry[]>("list_local_dir", { dirPath: p, showHidden });
          setLocalTree((t) => (t[p] ? { ...t, [p]: { entries: sortKids(kids) } } : t));
        } catch {}
      }
    })();
  }, [treeTick]);

  const handleToggle = async (it: FileEntry) => {
    const p = it.path;
    if (localTree[p]) {
      setLocalTree((t) => { const n = { ...t }; delete n[p]; return n; });
      return;
    }
    setLocalTree((t) => ({ ...t, [p]: { loading: true } }));
    try {
      const kids: FileEntry[] =
        loc?.type === "remote"
          ? await invoke<FileEntry[]>("list_remote_dir", { serverId: (loc as any).serverId, relPath: p })
          : await invoke<FileEntry[]>("list_local_dir", { dirPath: p, showHidden });
      setLocalTree((t) => ({ ...t, [p]: { entries: sortKids(kids) } }));
    } catch (e) {
      console.error("[toggle] fail", e);
      setLocalTree((t) => ({ ...t, [p]: { entries: [] } }));
    }
  };

  const treeRows = useMemo(() => {
    const out: { it: FileEntry; depth: number }[] = [];
    const walk = (list: FileEntry[], depth: number) => {
      for (const it of list) {
        out.push({ it, depth });
        const node = localTree[it.path];
        if (it.is_dir && node?.entries) walk(node.entries, depth + 1);
      }
    };
    walk(visible, 0);
    return out;
  }, [visible, localTree]);

  /* ===== CLICK / SHIFT+CLICK / CMD+CLICK ===== */
  const handleRowClick = (it: FileEntry, e: React.MouseEvent) => {
    if (suppressClickRef.current) return;
    if ((e.target as HTMLElement).closest("[data-toggle-btn]")) return;
    e.stopPropagation();

    if (e.shiftKey && lastClickedRef.current) {
      const list = viewMode === "list" ? treeRows.map((r) => r.it.path) : visible.map((v) => v.path);
      const a = list.indexOf(lastClickedRef.current);
      const b = list.indexOf(it.path);
      if (a !== -1 && b !== -1) {
        onSelectMany(list.slice(Math.min(a, b), Math.max(a, b) + 1));
        return;
      }
    }

    lastClickedRef.current = it.path;
    onSelectItem(it, e);
  };

  /* ===== UNIFIED POINTER: DRAG-AND-DROP + MARQUEE BLOCK SELECT ===== */
  const onListMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest("[data-toggle-btn], button")) return;
    const container = listRef.current;
    if (!container) return;

    const dragHandle = targetEl.closest<HTMLElement>("[data-drag-handle]");
    const startX = e.clientX;
    const startY = e.clientY;

    // 1) Mulai dari ikon/nama item -> INTERNAL DRAG-AND-DROP (Move / Option+Copy)
    if (dragHandle && isDraggable) {
      const dragPath = dragHandle.dataset.dragHandle!;
      const dragPaths = selected.includes(dragPath) ? [...selected] : [dragPath];
      let started = false;
      let hoveredDest: string | null = null;

      const onMove = (ev: MouseEvent) => {
        if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
        if (!started) {
          started = true;
          if (!selected.includes(dragPath)) onSelectMany([dragPath]);
        }

        const isCopy = loc?.type === "local" ? ev.altKey : !ev.altKey;
        setDragGhost({ x: ev.clientX, y: ev.clientY, count: dragPaths.length, isCopy });

        const under = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        const folderEl = under?.closest<HTMLElement>("[data-drop-folder]");
        const folderPath = folderEl?.dataset.dropFolder ?? null;

        if (
          folderPath &&
          !dragPaths.includes(folderPath) &&
          !dragPaths.some((p) => folderPath.startsWith(p + "/"))
        ) {
          hoveredDest = folderPath;
          onSetDragTarget(`row:${folderPath}`);
        } else if (
          loc &&
          (loc.type === "local" || loc.type === "remote") &&
          container.contains(under) &&
          dragPaths.some((p) => parentOf(p) !== loc.path)
        ) {
          hoveredDest = loc.path;
          onSetDragTarget("list");
        } else {
          hoveredDest = null;
          onSetDragTarget(null);
        }
      };

      const onUp = (ev: MouseEvent) => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        setDragGhost(null);
        onSetDragTarget(null);

        if (started) {
          suppressClickRef.current = true;
          setTimeout(() => { suppressClickRef.current = false; }, 0);
          if (hoveredDest) {
            const move = loc?.type === "local" ? !ev.altKey : ev.altKey;
            onInternalDrop(dragPaths, hoveredDest, move);
          }
        }
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      return;
    }

    // 2) Mulai dari area kosong / kolom kanan (Date/Size/Kind) -> BLOCK / MARQUEE SELECT
    const clickedRow = targetEl.closest<HTMLElement>("[data-row-path]");
    const base = e.metaKey || e.ctrlKey ? selected : [];
    let didMarquee = false;

    const onMove = (ev: MouseEvent) => {
      const x1 = Math.min(startX, ev.clientX);
      const y1 = Math.min(startY, ev.clientY);
      const x2 = Math.max(startX, ev.clientX);
      const y2 = Math.max(startY, ev.clientY);
      if (!didMarquee && x2 - x1 < 4 && y2 - y1 < 4) return;
      didMarquee = true;

      const rect = container.getBoundingClientRect();
      setBox({
        x: x1 - rect.left + container.scrollLeft,
        y: y1 - rect.top + container.scrollTop,
        w: x2 - x1,
        h: y2 - y1,
      });

      const hits = new Set(base);
      const nodes = container.querySelectorAll<HTMLElement>("[data-row-path]");
      nodes.forEach((node) => {
        const r = node.getBoundingClientRect();
        const overlap = !(r.right < x1 || r.left > x2 || r.bottom < y1 || r.top > y2);
        if (overlap && node.dataset.rowPath) hits.add(node.dataset.rowPath);
      });
      onSelectMany(Array.from(hits));
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      setBox(null);

      if (didMarquee) {
        suppressClickRef.current = true;
        setTimeout(() => { suppressClickRef.current = false; }, 0);
      } else if (!clickedRow && !e.metaKey && !e.ctrlKey) {
        onSelectMany([]);
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {error && (
        <div className="mx-3 mt-2.5 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="break-words">{error}</div>
            {loc?.type === "local" && (
              <div className="text-amber-200/70 mt-0.5">System Settings → Privacy & Security → Full Disk Access → aktifkan untuk app ini.</div>
            )}
          </div>
          {loc?.type === "remote" && <button onClick={() => onSetPanel("settings")} className="underline shrink-0">Check credentials</button>}
        </div>
      )}

      {viewMode === "list" && (
        <div className="grid grid-cols-12 px-4 py-1.5 text-[11px] font-medium text-zinc-400 border-b border-white/[0.08] shrink-0 mt-2">
          <SortHead k="name" label="Name" cls="col-span-6" sortKey={sortKey} sortAsc={sortAsc} onSortChange={onSortChange} />
          <SortHead k="modified" label="Date Modified" cls="col-span-3" sortKey={sortKey} sortAsc={sortAsc} onSortChange={onSortChange} />
          <SortHead k="size" label="Size" cls="col-span-1" sortKey={sortKey} sortAsc={sortAsc} onSortChange={onSortChange} />
          <SortHead k="kind" label="Kind" cls="col-span-2" sortKey={sortKey} sortAsc={sortAsc} onSortChange={onSortChange} />
        </div>
      )}

      <div
        ref={listRef}
        data-no-drag
        tabIndex={0}
        onMouseDown={onListMouseDown}
        onContextMenu={(e) => onContextMenu(e, null)}
        className={`relative flex-1 overflow-y-auto outline-none select-none ${dragTarget === "list" ? "bg-sky-500/10" : ""}`}
      >
        {box && (
          <div
            className="pointer-events-none absolute z-30 border border-sky-400/80 bg-sky-400/20 rounded-[2px]"
            style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
          />
        )}

        {dragGhost && (
          <div
            className="pointer-events-none fixed z-[80] px-2.5 py-1 rounded-md bg-zinc-900/95 border border-white/20 shadow-2xl text-[11px] text-white flex items-center gap-1.5"
            style={{ left: dragGhost.x + 14, top: dragGhost.y + 14 }}
          >
            {dragGhost.isCopy && (
              <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center">+</span>
            )}
            <span>
              {dragGhost.isCopy ? "Copy" : "Move"} {dragGhost.count} item{dragGhost.count > 1 ? "s" : ""}
            </span>
          </div>
        )}

        {loading ? (
          <div className="h-full flex items-center justify-center text-xs text-zinc-400">Loading…</div>
        ) : treeRows.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-xs text-zinc-500 gap-1.5">
            <Folder className="w-6 h-6 text-zinc-600" />
            <span>{query ? "No matching items." : "This folder is empty."}</span>
          </div>
        ) : viewMode === "list" ? (
          treeRows.map(({ it, depth }) => {
            const on = selected.includes(it.path);
            const exp = it.is_dir && localTree[it.path];
            const expandable = it.is_dir && (loc?.type === "local" || loc?.type === "remote");
            const hot = dragTarget === `row:${it.path}`;
            return (
              <div
                key={it.path}
                data-row-path={it.path}
                data-drop-folder={it.is_dir ? it.path : undefined}
                onClick={(e) => handleRowClick(it, e)}
                onDoubleClick={(e) => { if ((e.target as HTMLElement).closest("[data-toggle-btn]")) return; onOpenItem(it); }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!selected.includes(it.path)) onSelectMany([it.path]);
                  onContextMenu(e, it);
                }}
                className={`grid grid-cols-12 items-center px-4 py-[5px] text-xs cursor-default ${on ? "text-white" : "hover:bg-white/[0.05]"} ${hot ? "ring-1 ring-inset ring-sky-400/80 bg-sky-500/20" : ""}`}
                style={on && !hot ? { background: RED } : undefined}>
                <div className="col-span-6 flex items-center min-w-0 pr-2" style={{ paddingLeft: depth * 16 }}>
                  {expandable ? (
                    <button data-no-drag data-toggle-btn type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleToggle(it); }}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="w-4 h-4 flex items-center justify-center text-zinc-400 shrink-0 -ml-1 hover:text-white cursor-pointer focus:outline-none">
                      <ChevronRight className={`w-3 h-3 transition-transform duration-150 ${exp ? "rotate-90" : ""}`} />
                    </button>
                  ) : (<span className="w-4 shrink-0 -ml-1" />)}
                  <span
                    data-drag-handle={it.path}
                    className="inline-flex items-center min-w-0 max-w-full cursor-grab active:cursor-grabbing"
                  >
                    <FileIcon it={it} />
                    <span className="truncate ml-1.5">{it.name}</span>
                  </span>
                  <Badges it={it} isSynced={isSynced} locType={loc?.type ?? "local"} />
                  {exp && exp.loading && <span className="ml-2 text-[10px] opacity-60">loading…</span>}
                </div>
                <div className={`col-span-3 text-[11px] truncate ${on ? "" : "text-zinc-400"}`}>{fmtDate(it.modified)}</div>
                <div className={`col-span-1 text-right pr-2 font-mono text-[11px] ${on ? "" : "text-zinc-400"}`}>{it.is_dir ? "--" : formatBytes(it.size)}</div>
                <div className={`col-span-2 text-[11px] truncate ${on ? "" : "text-zinc-400"}`}>{kindOf(it)}</div>
              </div>
            );
          })
        ) : (
          <div className="p-3 grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1">
            {visible.map((it) => {
              const on = selected.includes(it.path);
              const hot = dragTarget === `row:${it.path}`;
              return (
                <div
                  key={it.path}
                  data-row-path={it.path}
                  data-drop-folder={it.is_dir ? it.path : undefined}
                  onClick={(e) => handleRowClick(it, e)}
                  onDoubleClick={() => onOpenItem(it)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!selected.includes(it.path)) onSelectMany([it.path]);
                    onContextMenu(e, it);
                  }}
                  className="flex flex-col items-center gap-1 p-2 rounded-lg cursor-default">
                  <div
                    data-drag-handle={it.path}
                    className={`relative p-1.5 rounded-lg cursor-grab active:cursor-grabbing ${on ? "bg-white/15" : ""} ${hot ? "ring-1 ring-sky-400/80 bg-sky-500/20" : ""}`}
                  >
                    <FileIcon it={it} big />
                    <ExtBadge name={it.name} isDir={it.is_dir} />
                    <div className="absolute -right-0.5 -bottom-0.5 flex"><Badges it={it} isSynced={isSynced} locType={loc?.type ?? "local"} /></div>
                  </div>
                  <span
                    data-drag-handle={it.path}
                    className={`text-[11px] text-center leading-tight line-clamp-2 break-all px-1.5 py-0.5 rounded cursor-grab active:cursor-grabbing ${on ? "text-white" : "text-zinc-200"}`}
                    style={on ? { background: RED } : undefined}
                  >
                    {it.name}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="h-7 px-3 border-t border-white/[0.08] bg-black/20 flex items-center justify-between text-[11px] text-zinc-400 shrink-0">
        <div className="flex items-center gap-1 min-w-0 overflow-hidden">
          <button onClick={() => loc?.type === "local" ? onBreadcrumbClick({ ...loc, path: loc.root }) : loc?.type === "remote" ? onBreadcrumbClick({ ...loc, path: "" }) : undefined} className="hover:text-white shrink-0">
            {loc?.type === "local" ? loc.title : loc?.type === "remote" ? loc.name : title}
          </button>
          {crumbs.map((c) => (
            <span key={c.path} className="flex items-center gap-1 min-w-0">
              <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" />
              <button onClick={() => onBreadcrumbClick({ ...(loc as Loc), path: c.path } as Loc)} className="hover:text-white truncate max-w-[140px]">{c.label}</button>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-3">
          <button onClick={onNewFolder} className="hover:text-white" title="New Folder (⇧⌘N)"><FolderPlus className="w-3.5 h-3.5" /></button>
          {loc?.type === "local" && (
            <button onClick={onShowHiddenToggle} className={`${showHidden ? "text-sky-300" : "hover:text-white"}`} title="Show hidden files">
              {showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          )}
          {loc?.type === "remote" && <button onClick={onPickUpload} className="hover:text-white" title="Upload files"><UploadCloud className="w-3.5 h-3.5" /></button>}
          <button onClick={onRefresh} className="hover:text-white" title="Refresh"><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /></button>
          <span>{selected.length ? `${selected.length} of ${treeRows.length} selected` : `${visible.length} items`}</span>
        </div>
      </div>
    </div>
  );
}