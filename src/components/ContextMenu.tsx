import React from "react";
import type { FileEntry, Loc, Menu, TreeNode } from "../types";

interface ContextMenuProps {
  menu: Menu;
  loc: Loc | null;
  selectedItems: FileEntry[];
  tree: Record<string, TreeNode>;
  clipboard: { paths: string[]; source: Loc; mode?: "copy" | "cut" } | null;
  canUp: boolean;
  servers: { id: string; name: string }[];
  onClose: () => void;
  onToggle: (it: FileEntry) => void;
  onOpen: (it: FileEntry) => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: (targetItem?: FileEntry, forceMove?: boolean) => void;
  onCopyUrl: (it: FileEntry) => void;
  onSyncToWebdav: (it: FileEntry, serverId: string) => void;
  onUploadOnce: (serverId: string) => void;
  onDelete: () => void;
  onNewFolder: () => void;
  onRefresh: () => void;
  onPickUpload: () => void;
  onGoUp: () => void;
}

export function ContextMenu({
  menu,
  loc,
  selectedItems,
  tree,
  clipboard,
  canUp,
  servers,
  onClose,
  onToggle,
  onOpen,
  onCopy,
  onCut,
  onPaste,
  onCopyUrl,
  onSyncToWebdav,
  onUploadOnce,
  onDelete,
  onNewFolder,
  onRefresh,
  onPickUpload,
  onGoUp,
}: ContextMenuProps) {
  if (!menu) return null;

  const Item = ({
    label,
    onClick,
    danger,
    disabled,
  }: {
    label: string;
    onClick: () => void;
    danger?: boolean;
    disabled?: boolean;
  }) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        onClose();
        onClick();
      }}
      disabled={disabled}
      className={`w-full text-left px-3 py-1.5 hover:bg-[#e0453a] hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-inherit ${
        danger ? "text-rose-300" : ""
      }`}
    >
      {label}
    </button>
  );

  const Sep = () => <div className="my-1 h-px bg-white/10" />;
  const it = menu.item;
  const clipCount = clipboard?.paths.length ?? 0;
  const clipSuffix = `(${clipCount} item${clipCount > 1 ? "s" : ""})`;
  const isCut = clipboard?.mode === "cut";

  return (
    <div
      id="zilog-context-menu"
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-[60] min-w-[210px] py-1 rounded-lg bg-zinc-800/95 backdrop-blur border border-white/15 shadow-2xl text-xs"
      style={{
        left: Math.min(menu.x, window.innerWidth - 230),
        top: Math.min(menu.y, window.innerHeight - 280),
      }}
    >
      {!it ? (
        <>
          {(loc?.type === "local" || loc?.type === "remote") && (
            <Item label="New Folder" onClick={onNewFolder} />
          )}
          <Item label="Refresh" onClick={onRefresh} />
          {loc?.type === "remote" && <Item label="Upload files…" onClick={onPickUpload} />}
          {canUp && <Item label="Enclosing Folder" onClick={onGoUp} />}
          {clipboard && <Sep />}
          {clipboard && (
            <>
              <Item
                label={`${isCut ? "Move Here" : "Paste"} ${clipSuffix}`}
                onClick={() => onPaste(undefined, isCut)}
              />
              {!isCut && (
                <Item
                  label={`Move Here ${clipSuffix}`}
                  onClick={() => onPaste(undefined, true)}
                />
              )}
            </>
          )}
        </>
      ) : (
        <>
          {it.is_dir && (loc?.type === "local" || loc?.type === "remote") && (
            <Item
              label={tree[it.path] ? "Collapse" : "Expand"}
              onClick={() => onToggle(it)}
            />
          )}
          <Item label="Open" onClick={() => onOpen(it)} />
          <Sep />
          <Item
            label={
              selectedItems.length > 1
                ? `Copy ${selectedItems.length} items`
                : "Copy"
            }
            onClick={onCopy}
          />
          <Item
            label={
              selectedItems.length > 1
                ? `Cut ${selectedItems.length} items`
                : "Cut"
            }
            onClick={onCut}
          />
          {clipboard && (
            <>
              <Item
                label={`${isCut ? "Move Here" : "Paste"} ${clipSuffix}`}
                onClick={() => onPaste(it, isCut)}
              />
              {!isCut && (
                <Item
                  label={`Move Here ${clipSuffix}`}
                  onClick={() => onPaste(it, true)}
                />
              )}
            </>
          )}
          <Item
            label={loc?.type === "remote" ? "Copy URL" : "Copy Path"}
            onClick={() => onCopyUrl(it)}
          />
          {loc?.type === "local" && servers.length > 0 && (
            <>
              <Sep />
              {it.is_dir &&
                servers.map((s) => (
                  <Item
                    key={`sync-${s.id}`}
                    label={`Sync folder to ${s.name}`}
                    onClick={() => onSyncToWebdav(it, s.id)}
                  />
                ))}
              {servers.map((s) => (
                <Item
                  key={`up-${s.id}`}
                  label={`Upload once to ${s.name}`}
                  onClick={() => onUploadOnce(s.id)}
                />
              ))}
            </>
          )}
          <Sep />
          <Item
            label={
              selectedItems.length > 1
                ? `Delete ${selectedItems.length} items`
                : "Delete"
            }
            danger
            onClick={onDelete}
          />
        </>
      )}
    </div>
  );
}