export interface WebDavServer {
  id: string;
  name: string;
  url: string;
  username: string;
  password: string;
  allow_insecure_tls: boolean;
}

export interface SyncProfile {
  id: string;
  name: string;
  server_id: string;
  local_dir: string;
  remote_subpath: string;
  enabled: boolean;
  delete_remote: boolean;
}

export interface AppConfig {
  auto_sync: boolean;
  exclude_macos_junk: boolean;
  servers: WebDavServer[];
  profiles: SyncProfile[];
}

export interface LocalShortcuts {
  home: string;
  icloud_drive: string;
  my_documents: string;
  desktop: string;
  documents: string;
  downloads: string;
}

export interface ActivityEvent {
  time: string;
  kind: "upload" | "delete" | "info" | "error";
  message: string;
}

export interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  modified: string;
  is_icloud_stub: boolean;
}

export type Loc =
  | { type: "local"; title: string; root: string; path: string }
  | { type: "remote"; serverId: string; name: string; path: string }
  | { type: "recents" }
  | { type: "shared" };

export type Panel = "files" | "settings" | "activity";
export type SortKey = "name" | "modified" | "size" | "kind";
export type Modal = null | { kind: "folder" } | { kind: "delete" };
export type Menu = null | { x: number; y: number; item: FileEntry | null };

export interface Tab {
  id: string;
  loc: Loc;
  stack: Loc[];
  idx: number;
}

export interface TreeNode {
  loading?: boolean;
  entries?: FileEntry[];
}

export interface ClipboardData {
  paths: string[];
  source: Loc;
}

export interface DragData {
  paths: string[];
  sourceType: "local" | "remote";
  sourceId?: string;
}