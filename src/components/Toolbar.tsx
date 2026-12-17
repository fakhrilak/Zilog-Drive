import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  RefreshCw,
  Plus,
  Eye,
  EyeOff,
} from "lucide-react";
import type { Loc, Tab, LocalShortcuts, Panel } from "../types";

interface ToolbarProps {
  loc: Loc | null;
  panel: Panel;
  title: string;
  lastCrumb: string;
  canBack: boolean;
  canFwd: boolean;
  viewMode: "list" | "icons";
  showHidden: boolean;
  showSearch: boolean;
  query: string;
  loading: boolean;
  syncing: boolean;
  tabs: Tab[];
  activeId: string;
  sc: LocalShortcuts;
  onStep: (d: number) => void;
  onViewMode: (m: "list" | "icons") => void;
  onShowHiddenToggle: () => void;
  onSearchToggle: () => void;
  onQueryChange: (q: string) => void;
  onSearchBlur: () => void;
  onSyncAll: () => void;
  onSwitchTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: (l: Loc) => void;
  onDragWindow: (e: React.MouseEvent) => void;
}

const seg = (on: boolean) =>
  `p-1.5 transition ${
    on ? "bg-white/20 text-white" : "bg-white/5 hover:bg-white/10 text-zinc-300"
  }`;
const iconBtn =
  "p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition disabled:opacity-30";

const tabLabel = (t: Tab) => {
  const l = t.loc;
  if (l.type === "local") {
    const seg2 = l.path.split("/").filter(Boolean);
    return seg2[seg2.length - 1] || l.title;
  }
  if (l.type === "remote") return l.name;
  return l.type === "recents" ? "Recents" : "Shared";
};

export function Toolbar({
  panel,
  title,
  lastCrumb,
  canBack,
  canFwd,
  viewMode,
  showHidden,
  showSearch,
  query,
  syncing,
  tabs,
  activeId,
  sc,
  onStep,
  onViewMode,
  onShowHiddenToggle,
  onSearchToggle,
  onQueryChange,
  onSearchBlur,
  onSyncAll,
  onSwitchTab,
  onCloseTab,
  onNewTab,
  onDragWindow,
}: ToolbarProps) {
  return (
    <>
      <header
        data-tauri-drag-region
        onMouseDown={onDragWindow}
        className="h-12 px-3 flex items-center gap-2 border-b border-white/[0.08] bg-white/[0.02] shrink-0"
      >
        <div className="flex items-center rounded-lg border border-white/10 overflow-hidden shrink-0">
          <button
            onClick={() => onStep(-1)}
            disabled={!canBack}
            className="px-2 py-1.5 hover:bg-white/10 disabled:opacity-25"
            title="Back (⌘[)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-white/10" />
          <button
            onClick={() => onStep(1)}
            disabled={!canFwd}
            className="px-2 py-1.5 hover:bg-white/10 disabled:opacity-25"
            title="Forward (⌘])"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div
          data-tauri-drag-region
          className="flex-1 min-w-0 text-[13px] font-semibold text-white truncate pointer-events-none text-center"
        >
          {panel === "files" ? lastCrumb : title}
        </div>

        {panel === "files" && (
          <>
            <div className="flex rounded-lg border border-white/10 overflow-hidden shrink-0">
              <button
                onClick={() => onViewMode("icons")}
                className={seg(viewMode === "icons")}
                title="As Icons"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onViewMode("list")}
                className={seg(viewMode === "list")}
                title="As List"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              onClick={onShowHiddenToggle}
              className={`${iconBtn} ${showHidden ? "text-sky-300 border-sky-400/40 bg-sky-500/15" : "text-zinc-300"}`}
              title={showHidden ? "Hide hidden files" : "Show hidden files"}
            >
              {showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
            {showSearch ? (
              <div className="relative shrink-0">
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  onBlur={onSearchBlur}
                  placeholder="Search"
                  className="w-40 text-[11px] bg-black/30 border border-white/10 rounded-lg pl-2 pr-6 py-1 focus:outline-none focus:border-sky-400/60"
                />
                <button
                  onClick={() => {
                    onQueryChange("");
                    onSearchToggle();
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs"
                >
                  ×
                </button>
              </div>
            ) : (
              <button onClick={onSearchToggle} className={iconBtn} title="Search">
                <Search className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}
        <button
          onClick={onSyncAll}
          disabled={syncing}
          className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">Sync All</span>
        </button>
      </header>

      {panel === "files" && (
        <div
          data-no-drag
          className="mx-3 mt-2 flex items-center rounded-lg bg-white/[0.05] border border-white/[0.06] p-1 gap-1 overflow-x-auto shrink-0"
        >
          {tabs.map((t) => (
            <div
              key={t.id}
              onClick={() => onSwitchTab(t.id)}
              className={`relative flex items-center rounded-md px-3 py-1 text-xs cursor-pointer shrink-0 ${
                t.id === activeId
                  ? "bg-white/[0.14] text-white font-medium"
                  : "text-zinc-400 hover:bg-white/[0.06]"
              }`}
            >
              {tabLabel(t)}
              {tabs.length > 1 && t.id === activeId && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(t.id);
                  }}
                  className="ml-1.5 -mr-1 text-zinc-400 hover:text-white text-xs"
                >
                  ×
                </button>
              )}
            </div>
          ))}
          <button
            onClick={() =>
              onNewTab({
                type: "local",
                title: "Downloads",
                root: sc.downloads,
                path: sc.downloads,
              })
            }
            className="ml-auto shrink-0 px-2 py-1 text-zinc-400 hover:text-white"
            title="New tab"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}