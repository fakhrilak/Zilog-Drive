import React from "react";
import { Server, RefreshCw, Plus, Play, Trash2 } from "lucide-react";
import type { AppConfig } from "../types";

interface SettingsPanelProps {
  config: AppConfig;
  onAutoSyncChange: (v: boolean) => void;
  onExcludeJunkChange: (v: boolean) => void;
  onAddServer: () => void;
  onPatchServer: (id: string, p: Partial<AppConfig["servers"][0]>) => void;
  onRemoveServer: (id: string) => void;
  onAddProfile: () => void;
  onPatchProfile: (id: string, p: Partial<AppConfig["profiles"][0]>) => void;
  onRemoveProfile: (id: string) => void;
  onSyncProfile: (id: string) => void;
  onSave: () => void;
}

const inputCls =
  "w-full text-xs bg-black/35 border border-white/10 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-sky-400/60";

export function SettingsPanel({
  config,
  onAutoSyncChange,
  onExcludeJunkChange,
  onAddServer,
  onPatchServer,
  onRemoveServer,
  onAddProfile,
  onPatchProfile,
  onRemoveProfile,
  onSyncProfile,
  onSave,
}: SettingsPanelProps) {
  return (
    <div data-no-drag className="flex-1 overflow-y-auto p-4 space-y-5">
      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs">
        <label className="flex items-center gap-2 cursor-pointer font-medium">
          <input
            type="checkbox"
            checked={config.auto_sync}
            onChange={(e) => onAutoSyncChange(e.target.checked)}
            className="accent-sky-400"
          />
          Real-time background auto-sync
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-zinc-400">
          <input
            type="checkbox"
            checked={config.exclude_macos_junk}
            onChange={(e) => onExcludeJunkChange(e.target.checked)}
            className="accent-sky-400"
          />
          Ignore macOS metadata (.DS_Store, ._*, .icloud)
        </label>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-zinc-300">
            <Server className="w-3.5 h-3.5 text-indigo-400" />
            WebDAV servers ({config.servers.length})
          </div>
          <button
            onClick={onAddServer}
            className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-400/30"
          >
            <Plus className="w-3.5 h-3.5" />
            Add server
          </button>
        </div>
        {config.servers.map((s) => (
          <div
            key={s.id}
            className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2"
          >
            <div className="flex items-center justify-between">
              <input
                value={s.name}
                onChange={(e) => onPatchServer(s.id, { name: e.target.value })}
                className="text-xs font-semibold text-indigo-300 bg-transparent border-b border-transparent focus:border-indigo-400 focus:outline-none"
              />
              <button
                onClick={() => onRemoveServer(s.id)}
                className="p-1 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300"
                title="Remove"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-12 gap-2">
              <input
                className={`${inputCls} col-span-6`}
                value={s.url}
                placeholder="https://host/dav"
                onChange={(e) => onPatchServer(s.id, { url: e.target.value })}
              />
              <input
                className={`${inputCls} col-span-3`}
                value={s.username}
                placeholder="Username"
                onChange={(e) => onPatchServer(s.id, { username: e.target.value })}
              />
              <input
                className={`${inputCls} col-span-3`}
                type="password"
                value={s.password}
                placeholder="Password"
                onChange={(e) => onPatchServer(s.id, { password: e.target.value })}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-zinc-300">
            <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
            Sync profiles ({config.profiles.length})
          </div>
          <button
            onClick={onAddProfile}
            className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-400/30"
          >
            <Plus className="w-3.5 h-3.5" />
            Add sync folder
          </button>
        </div>
        {config.profiles.length === 0 && (
          <div className="p-6 rounded-xl border border-dashed border-white/15 text-center text-xs text-zinc-500">
            Belum ada folder yang disinkronkan. Klik kanan folder lokal → "Sync
            to WebDAV", atau pakai Add sync folder.
          </div>
        )}
        {config.profiles.map((p) => (
          <div
            key={p.id}
            className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={p.enabled}
                  onChange={(e) => onPatchProfile(p.id, { enabled: e.target.checked })}
                  className="accent-emerald-400"
                />
                <input
                  value={p.name}
                  onChange={(e) => onPatchProfile(p.id, { name: e.target.value })}
                  className="text-xs font-semibold bg-transparent border-b border-transparent focus:border-sky-400 focus:outline-none truncate"
                />
              </div>
              <select
                value={p.server_id}
                onChange={(e) => onPatchProfile(p.id, { server_id: e.target.value })}
                className="text-[11px] bg-black/40 border border-white/10 rounded-lg px-2 py-1"
              >
                {config.servers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => onSyncProfile(p.id)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-sky-500/20 text-sky-300"
                title="Sync now"
              >
                <Play className="w-3 h-3" />
              </button>
              <button
                onClick={() => onRemoveProfile(p.id)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300"
                title="Remove"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-12 gap-2">
              <input
                className={`${inputCls} col-span-7`}
                value={p.local_dir}
                onChange={(e) => onPatchProfile(p.id, { local_dir: e.target.value })}
              />
              <input
                className={`${inputCls} col-span-5`}
                value={p.remote_subpath}
                placeholder="Remote subpath"
                onChange={(e) =>
                  onPatchProfile(p.id, { remote_subpath: e.target.value })
                }
              />
            </div>
            <label className="flex items-center gap-2 text-[11px] text-rose-300/90 cursor-pointer">
              <input
                type="checkbox"
                checked={p.delete_remote}
                onChange={(e) =>
                  onPatchProfile(p.id, { delete_remote: e.target.checked })
                }
                className="accent-rose-500"
              />
              Mirror delete (hapus di WebDAV saat file lokal dihapus)
            </label>
          </div>
        ))}
      </div>

      <div className="flex justify-end pb-2">
        <button
          onClick={onSave}
          className="text-xs font-medium px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400"
        >
          Save changes
        </button>
      </div>
    </div>
  );
}