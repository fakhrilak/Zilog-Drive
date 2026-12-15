import React from "react";
import type { FileEntry, Modal } from "../types";

interface ModalsProps {
  modal: Modal;
  folderName: string;
  selectedItems: FileEntry[];
  locType: "local" | "remote" | "recents" | "shared" | null;
  onFolderNameChange: (v: string) => void;
  onFolderKeyDown: (e: React.KeyboardEvent) => void;
  onCreateFolder: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function Modals({
  modal,
  folderName,
  selectedItems,
  locType,
  onFolderNameChange,
  onFolderKeyDown,
  onCreateFolder,
  onDelete,
  onClose,
}: ModalsProps) {
  if (!modal) return null;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-2xl bg-zinc-900/95 border border-white/15 p-5 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {modal.kind === "folder" ? (
          <>
            <div className="text-sm font-semibold">New folder</div>
            <input
              autoFocus
              value={folderName}
              onChange={(e) => onFolderNameChange(e.target.value)}
              onKeyDown={onFolderKeyDown}
              placeholder="untitled folder"
              className="w-full text-xs bg-black/40 border border-white/15 rounded-lg px-3 py-2 focus:outline-none focus:border-sky-400"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={onClose}
                className="text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15"
              >
                Cancel
              </button>
              <button
                onClick={onCreateFolder}
                className="text-xs px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 font-medium"
              >
                Create
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-sm font-semibold">
              Delete{" "}
              {selectedItems.length === 1
                ? `"${selectedItems[0].name}"`
                : `${selectedItems.length} items`}
              ?
            </div>
            <div className="text-xs text-zinc-400">
              {locType === "remote"
                ? "Item akan dihapus permanen dari server WebDAV."
                : "Item akan dihapus dari folder lokal."}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={onClose}
                className="text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15"
              >
                Cancel
              </button>
              <button
                onClick={onDelete}
                className="text-xs px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 font-medium"
              >
                Delete
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}