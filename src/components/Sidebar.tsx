import React from "react";
import {
  Cloud,
  Trash2,
  HardDrive,
  Home,
  LayoutGrid,
  Laptop,
  FileSpreadsheet,
  Download,
  Activity,
  Server,
  Settings,
} from "lucide-react";
import type { Loc, WebDavServer, LocalShortcuts, Panel, ActivityEvent } from "../types";

interface SidebarProps {
  loc: Loc | null;
  panel: Panel;
  sc: LocalShortcuts;
  servers: WebDavServer[];
  profilesCount: number;
  logs: ActivityEvent[];
  status: string;
  busy: boolean;
  dragTarget: string | null;
  onGo: (l: Loc) => void;
  onSetPanel: (p: Panel) => void;
  onSideDragOver: (e: React.DragEvent, key: string) => void;
  onSideDrop: (e: React.DragEvent, target: Loc) => void;
  onDragWindow: (e: React.MouseEvent) => void;
  logoSrc: string;
}

const sideBtn = (active: boolean) =>
  `w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-md text-[13px] transition ${
    active ? "bg-white/[0.10] font-medium" : "text-zinc-300 hover:bg-white/[0.06]"
  }`;
const sideColor = (active: boolean) => (active ? { color: "#f2554a" } : undefined);

function SideFolderBtn({
  label,
  targetLoc,
  icon,
  active,
  dropKey,
  onGo,
  onDragOver,
  onDrop,
  onDragLeave,
  dragTarget,
}: {
  label: string;
  targetLoc: Loc;
  icon: React.ReactNode;
  active: boolean;
  dropKey: string;
  onGo: (l: Loc) => void;
  onDragOver: (e: React.DragEvent, key: string) => void;
  onDrop: (e: React.DragEvent, target: Loc) => void;
  onDragLeave: () => void;
  dragTarget: string | null;
}) {
  const hot = dragTarget === `side:${dropKey}`;
  return (
    <button
      onClick={() => onGo(targetLoc)}
      onDragOver={(e) => onDragOver(e, dropKey)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, targetLoc)}
      className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-md text-[13px] transition ${sideBtn(
        active
      )} ${hot ? "ring-1 ring-sky-400/60" : ""}`}
      style={active ? sideColor(active) : undefined}
    >
      <span style={sideColor(active)}>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

export function Sidebar({
  loc,
  panel,
  sc,
  servers,
  profilesCount,
  logs,
  status,
  busy,
  dragTarget,
  onGo,
  onSetPanel,
  onSideDragOver,
  onSideDrop,
  onDragWindow,
  logoSrc,
}: SidebarProps) {
  const userName = sc.home.split("/").filter(Boolean).pop() || "Home";
  const favs: { title: string; path: string; icon: React.ReactNode }[] = [
    { title: "Applications", path: "/Applications", icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { title: "Desktop", path: sc.desktop, icon: <Laptop className="w-3.5 h-3.5" /> },
    { title: "Documents", path: sc.documents, icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
    { title: "Downloads", path: sc.downloads, icon: <Download className="w-3.5 h-3.5" /> },
  ];

  return (
    <aside className="w-56 shrink-0 flex flex-col border-r border-white/[0.08] bg-[#232429]/70">
      <div
        data-tauri-drag-region
        onMouseDown={onDragWindow}
        className="h-11 shrink-0 flex items-center justify-end pr-3.5"
      >
        <div className="flex items-center gap-2 pointer-events-none">
          <img src={logoSrc} alt="" className="w-4 h-4 rounded-sm object-contain" />
          <span className="text-[11px] font-semibold tracking-widest text-zinc-300">
            ZILOG DRIVE
          </span>
        </div>
      </div>

      <nav className="px-2 flex-1 space-y-4 overflow-y-auto pb-2">
        <section className="space-y-px">
          <button
            onClick={() => onGo({ type: "recents" })}
            className={sideBtn(panel === "files" && loc?.type === "recents")}
          >
            <Activity
              className="w-3.5 h-3.5"
              style={sideColor(panel === "files" && loc?.type === "recents")}
            />
            <span>Recents</span>
          </button>
          <button
            onClick={() => onGo({ type: "shared" })}
            className={sideBtn(panel === "files" && loc?.type === "shared")}
          >
            <Server
              className="w-3.5 h-3.5"
              style={sideColor(panel === "files" && loc?.type === "shared")}
            />
            <span>Shared</span>
          </button>
        </section>

        <section>
          <div className="px-2.5 mb-1 text-[10px] font-semibold text-zinc-500">Favorites</div>
          <div className="space-y-px">
            {favs.map((f) => {
              const on =
                panel === "files" && loc?.type === "local" && loc.path === f.path;
              return (
                <SideFolderBtn
                  key={f.title}
                  label={f.title}
                  dropKey={`local:${f.path}`}
                  targetLoc={{ type: "local", title: f.title, root: f.path, path: f.path }}
                  icon={f.icon}
                  active={on}
                  onGo={onGo}
                  onDragOver={onSideDragOver}
                  onDrop={onSideDrop}
                  onDragLeave={() => {}}
                  dragTarget={dragTarget}
                />
              );
            })}
          </div>
        </section>

        <section>
          <div className="px-2.5 mb-1 text-[10px] font-semibold text-zinc-500">Locations</div>
          <div className="space-y-px">
            <SideFolderBtn
              label="iCloud Drive"
              dropKey={`local:${sc.icloud_drive}`}
              targetLoc={{
                type: "local",
                title: "iCloud Drive",
                root: sc.icloud_drive,
                path: sc.icloud_drive,
              }}
              icon={<Cloud className="w-3.5 h-3.5" />}
              active={panel === "files" && loc?.type === "local" && loc.path === sc.icloud_drive}
              onGo={onGo}
              onDragOver={onSideDragOver}
              onDrop={onSideDrop}
              onDragLeave={() => {}}
              dragTarget={dragTarget}
            />
            <SideFolderBtn
              label={userName}
              dropKey={`local:${sc.home}`}
              targetLoc={{ type: "local", title: userName, root: sc.home, path: sc.home }}
              icon={<Home className="w-3.5 h-3.5" />}
              active={panel === "files" && loc?.type === "local" && loc.path === sc.home}
              onGo={onGo}
              onDragOver={onSideDragOver}
              onDrop={onSideDrop}
              onDragLeave={() => {}}
              dragTarget={dragTarget}
            />
            {servers.map((s) => (
              <SideFolderBtn
                key={s.id}
                label={s.name}
                dropKey={`remote:${s.id}`}
                targetLoc={{ type: "remote", serverId: s.id, name: s.name, path: "" }}
                icon={<HardDrive className="w-3.5 h-3.5" />}
                active={panel === "files" && loc?.type === "remote" && loc.serverId === s.id}
                onGo={onGo}
                onDragOver={onSideDragOver}
                onDrop={onSideDrop}
                onDragLeave={() => {}}
                dragTarget={dragTarget}
              />
            ))}
            <SideFolderBtn
              label="Trash"
              dropKey={`local:${sc.home}/.Trash`}
              targetLoc={{
                type: "local",
                title: "Trash",
                root: `${sc.home}/.Trash`,
                path: `${sc.home}/.Trash`,
              }}
              icon={<Trash2 className="w-3.5 h-3.5" />}
              active={
                panel === "files" &&
                loc?.type === "local" &&
                loc.path === `${sc.home}/.Trash`
              }
              onGo={onGo}
              onDragOver={onSideDragOver}
              onDrop={onSideDrop}
              onDragLeave={() => {}}
              dragTarget={dragTarget}
            />
          </div>
        </section>

        <section>
          <div className="px-2.5 mb-1 text-[10px] font-semibold text-zinc-500">Tags</div>
          {[
            ["Red", "#ff5f57"],
            ["Orange", "#ff9f0a"],
            ["Green", "#30d158"],
            ["Blue", "#0a84ff"],
          ].map(([n, c]) => (
            <div
              key={n}
              className="flex items-center gap-2.5 px-2.5 py-[5px] text-[13px] text-zinc-300"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ background: c }}
              />
              <span>{n}</span>
            </div>
          ))}
        </section>

        <section>
          <div className="px-2.5 mb-1 text-[10px] font-semibold text-zinc-500">Zilog</div>
          <button
            onClick={() => onSetPanel("settings")}
            className={sideBtn(panel === "settings")}
          >
            <Settings className="w-3.5 h-3.5 text-zinc-400" />
            <span>Servers & Sync</span>
            <span className="ml-auto text-[10px] px-1.5 rounded-full bg-white/10">
              {profilesCount}
            </span>
          </button>
          <button
            onClick={() => onSetPanel("activity")}
            className={sideBtn(panel === "activity")}
          >
            <Activity className="w-3.5 h-3.5 text-zinc-400" />
            <span>Activity</span>
            {logs.length > 0 && (
              <span className="ml-auto text-[10px] px-1.5 rounded-full bg-white/10">
                {logs.length}
              </span>
            )}
          </button>
        </section>
      </nav>

      <div className="p-3 border-t border-white/[0.08] bg-black/20 flex items-center gap-2 text-[11px]">
        <span
          className={`w-2 h-2 rounded-full ${
            status === "syncing" || busy
              ? "bg-sky-400 animate-pulse"
              : status === "watching"
              ? "bg-emerald-400"
              : "bg-zinc-500"
          }`}
        />
        <span className="text-zinc-300 truncate">
          {busy
            ? "Uploading…"
            : status === "syncing"
            ? "Syncing…"
            : status === "watching"
            ? "Auto-sync on"
            : "Sync paused"}
        </span>
      </div>
    </aside>
  );
}