import "./App.css";
import zilogLogo from "./assets/logo.png";
import React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { useFinder } from "./hooks/useFinder";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Sidebar } from "./components/Sidebar";
import { Toolbar } from "./components/Toolbar";
import { FileList } from "./components/FileList";
import { ContextMenu } from "./components/ContextMenu";
import { Modals } from "./components/Modals";
import { SettingsPanel } from "./components/SettingsPanel";
import { ActivityPanel } from "./components/ActivityPanel";
import { Toast } from "./components/Toast";
import { AlertCircle, RefreshCw } from "lucide-react";
import type { FileEntry } from "./types";

function FinderApp() {
  const f = useFinder();
  // const w = getCurrentWindow();

  const dragWindow = async (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button,input,select,label,a,[data-no-drag]"))
      return;
    await getCurrentWindow().startDragging();
  };

  if (!f.config || !f.sc) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#1d1e22] text-zinc-400 text-xs rounded-2xl">
        {f.error ? (
          <div className="max-w-sm text-center space-y-3">
            <AlertCircle className="w-6 h-6 mx-auto text-amber-400" />
            <div className="break-words">{f.error}</div>
            <button
              onClick={f.init}
              className="px-3 py-1.5 rounded-lg bg-sky-500 text-white"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" /> Loading…
          </div>
        )}
      </div>
    );
  }
  if (!f.activeTab || !f.loc) return null;

  const title =
    f.panel === "settings"
      ? "Servers & Sync"
      : f.panel === "activity"
      ? "Activity"
      : f.loc.type === "local"
      ? f.loc.title
      : f.loc.type === "remote"
      ? f.loc.name
      : f.loc.type === "recents"
      ? "Recents"
      : "Shared";
  const lastCrumb = f.crumbs.length ? f.crumbs[f.crumbs.length - 1].label : title;

  const handleContextMenu = (e: React.MouseEvent, item: FileEntry | null) => {
    e.preventDefault();
    if (item && !f.selected.includes(item.path)) {
      // select item tanpa meta/shift
      f.selectItem(item, {
        ...e,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        nativeEvent: e.nativeEvent,
      } as unknown as React.MouseEvent);
    }
    f.setMenu({ x: e.clientX, y: e.clientY, item });
  };

  return (
    <div
      className="h-screen w-screen flex text-zinc-100 bg-[#1d1e22]/90 backdrop-blur-3xl border border-white/[0.12] rounded-2xl overflow-hidden select-none shadow-2xl"
      onContextMenu={(e) => e.preventDefault()}
    >
      <Sidebar
        loc={f.loc}
        panel={f.panel}
        sc={f.sc}
        servers={f.config.servers}
        profilesCount={f.config.profiles.length}
        logs={f.logs}
        status={f.status}
        busy={f.busy}
        dragTarget={f.dragTarget}
        onGo={f.go}
        onSetPanel={f.setPanel}
        onSideDragOver={f.sideDragOver}
        onSideDrop={f.sideDrop}
        onDragWindow={dragWindow}
        logoSrc={zilogLogo}
      />

      <div className="flex-1 flex flex-col min-w-0 relative bg-[#1b1c20]/60">
        <Toolbar
          loc={f.loc}
          panel={f.panel}
          title={title}
          lastCrumb={lastCrumb}
          canBack={f.canBack}
          canFwd={f.canFwd}
          viewMode={f.viewMode}
          showHidden={f.showHidden}
          showSearch={f.showSearch}
          query={f.query}
          loading={f.loading}
          syncing={f.status === "syncing"}
          tabs={f.tabs}
          activeId={f.activeId}
          sc={f.sc}
          onStep={f.step}
          onViewMode={f.setViewMode}
          onShowHiddenToggle={() => {
            const n = !f.showHidden;
            (f.hiddenRef as React.MutableRefObject<boolean>).current = n;
            f.setShowHidden(n);
            f.refresh();
          }}
          onSearchToggle={() => f.setShowSearch((s) => !s)}
          onQueryChange={f.setQuery}
          onSearchBlur={() => {
            if (!f.query) f.setShowSearch(false);
          }}
          onSyncAll={f.syncAll}
          onSwitchTab={f.switchTab}
          onCloseTab={f.closeTab}
          onNewTab={f.newTab}
          onDragWindow={dragWindow}
        />

        {f.externalDragOver && (
          <div className="absolute inset-0 top-12 bg-sky-500/20 backdrop-blur-md border-2 border-dashed border-sky-400 m-3 rounded-xl flex flex-col items-center justify-center z-40 pointer-events-none">
            {f.loc.type === "local" ? (
              <div className="text-4xl mb-2">📁</div>
            ) : (
              <div className="text-4xl mb-2">☁️</div>
            )}
            <div className="text-sm font-semibold">
              {f.loc.type === "local"
                ? `Drop to copy into ${lastCrumb}`
                : `Drop to upload to ${
                    f.loc.type === "remote"
                      ? `${f.loc.name}/${f.loc.path}`
                      : f.config.servers[0]?.name || "WebDAV"
                  }`}
            </div>
          </div>
        )}

        {f.panel === "files" && (
          <FileList
            onSetDragTarget={f.setDragTarget}
            onInternalDrop={f.internalDrop}
            treeTick={f.treeTick}
            onSelectMany={f.setSelected}
            loc={f.loc}
            loading={f.loading}
            error={f.error}
            rows={f.rows}
            visible={f.visible}
            selected={f.selected}
            viewMode={f.viewMode}
            query={f.query}
            tree={f.tree}
            showHidden={f.showHidden}
            dragTarget={f.dragTarget}
            onSelectItem={f.selectItem}
            onOpenItem={f.openItem}
            onDragStart={f.onRowDragStart}
            onDragEnd={f.onRowDragEnd}
            onRowDragOver={f.rowDragOver}
            onRowDrop={f.rowDrop}
            onListDragOver={f.listDragOver}
            onListDragLeave={() => f.setDragTarget(null)}
            onListDrop={f.listDrop}
            onToggle={f.toggle}
            onRefresh={f.refresh}
            onPickUpload={f.pickAndUpload}
            onShowHiddenToggle={() => {
              const n = !f.showHidden;
              (f.hiddenRef as React.MutableRefObject<boolean>).current = n;
              f.setShowHidden(n);
              f.refresh();
            }}
            onNewFolder={() => f.setModal({ kind: "folder" })}
            onSetError={f.setError}
            onSetPanel={f.setPanel}
            onContextMenu={handleContextMenu}
            onBreadcrumbClick={f.go}
            crumbs={f.crumbs}
            title={title}
            isSynced={f.isSynced}
            sortKey={f.sort.key}
            sortAsc={f.sort.asc}
            onSortChange={(key) =>
              f.setSort((s) => ({ key, asc: s.key === key ? !s.asc : true }))
            }
          />
        )}

        {f.panel === "settings" && (
          <SettingsPanel
            config={f.config}
            onAutoSyncChange={(v) =>
              f.setConfig({ ...f.config!, auto_sync: v })
            }
            onExcludeJunkChange={(v) =>
              f.setConfig({ ...f.config!, exclude_macos_junk: v })
            }
            onAddServer={f.addServer}
            onPatchServer={f.patchServer}
            onRemoveServer={(id) =>
              f.persist({
                ...f.config!,
                servers: f.config!.servers.filter((x) => x.id !== id),
              })
            }
            onAddProfile={f.addProfile}
            onPatchProfile={f.patchProfile}
            onRemoveProfile={(id) =>
              f.persist({
                ...f.config!,
                profiles: f.config!.profiles.filter((x) => x.id !== id),
              })
            }
            onSyncProfile={async (id) => {
              await f.saveConfig(f.config!);
              await invoke("trigger_sync", { profileId: id });
            }}
            onSave={() => f.persist(f.config!)}
          />
        )}

        {f.panel === "activity" && (
          <ActivityPanel logs={f.logs} onClear={() => f.setLogs([])} />
        )}

        <Toast message={f.toast} />
      </div>

      <ContextMenu
      onClose={() => f.setMenu(null)}
onCut={f.cutSelected}
onPaste={(targetItem, forceMove) => f.pasteToCurrent(targetItem, forceMove)}
        menu={f.menu}
        loc={f.loc}
        selectedItems={f.selectedItems}
        tree={f.tree}
        clipboard={f.clipboard}
        canUp={f.canUp}
        servers={f.config.servers}
        onToggle={f.toggle}
        onOpen={f.openItem}
        onCopy={f.copySelected}
        onCopyUrl={f.copyUrl}
        onSyncToWebdav={f.syncFolderToWebdav}
        onUploadOnce={(serverId) => {
          const items = f.selectedItems.length ? f.selectedItems : (f.menu?.item ? [f.menu.item] : []);
          if (items.length) f.upload(serverId, items.map((x) => x.path), "");
        }}
        onDelete={() => f.setModal({ kind: "delete" })}
        onNewFolder={() => f.setModal({ kind: "folder" })}
        onRefresh={f.refresh}
        onPickUpload={f.pickAndUpload}
        onGoUp={f.goUp}
      />

      <Modals
        modal={f.modal}
        folderName={f.folderName}
        selectedItems={f.selectedItems}
        locType={f.loc?.type ?? null}
        onFolderNameChange={f.setFolderName}
        onFolderKeyDown={(e) => {
          if (e.key === "Enter") f.createFolder();
          if (e.key === "Escape") f.setModal(null);
        }}
        onCreateFolder={f.createFolder}
        onDelete={f.deleteSelected}
        onClose={() => f.setModal(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinderApp />
    </ErrorBoundary>
  );
}