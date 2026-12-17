import { KINDS } from "./constants";
import type { FileEntry, Loc, SortKey } from "./types";

export const formatBytes = (b: number): string => {
  if (!b) return "--";
  const u = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return `${(b / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
};

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

export const parseModifiedDate = (s: string): Date | null => {
  if (!s || s === "-") return null;
  const localMatch = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (localMatch) {
    const [, day, mon, year, hour, min] = localMatch;
    const m = MONTHS[mon.toLowerCase()];
    if (m !== undefined) {
      return new Date(Number(year), m, Number(day), Number(hour), Number(min));
    }
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

export const fmtDate = (s: string): string => {
  if (!s || s === "-") return s === "-" ? "--" : "";
  const d = parseModifiedDate(s);
  if (!d) return s;
  const now = new Date();
  const time = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return `Today at ${time}`;
  if (d.toDateString() === yest.toDateString()) return `Yesterday at ${time}`;
  return `${d.getDate()} ${d.toLocaleString("en-US", { month: "short" })} ${d.getFullYear()} at ${time}`;
};

export const kindOf = (e: FileEntry): string => {
  if (e.is_dir) return "Folder";
  if (/\.(tar\.gz|tgz)$/i.test(e.name)) return "gzip compressed archive";
  const ext = e.name.includes(".") ? e.name.split(".").pop()!.toLowerCase() : "";
  return KINDS[ext] ?? (ext ? `${ext.toUpperCase()} file` : "Document");
};

export const parentOf = (p: string): string => p.split("/").slice(0, -1).join("/") || "/";

export const makeSortList = (sort: { key: SortKey; asc: boolean }) => (list: FileEntry[]) => {
  const dir = sort.asc ? 1 : -1;
  const out = [...list];
  out.sort((a, b) => {
    if (sort.key !== "modified" && a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
    let r = 0;
    if (sort.key === "size") r = a.size - b.size;
    else if (sort.key === "modified") {
      const ta = parseModifiedDate(a.modified)?.getTime() ?? 0;
      const tb = parseModifiedDate(b.modified)?.getTime() ?? 0;
      r = ta - tb;
    }
    else if (sort.key === "kind") r = kindOf(a).localeCompare(kindOf(b));
    if (r === 0) r = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
    return r * dir;
  });
  return out;
};

export const locKey = (l: Loc): string | null => {
  if (l.type === "local") return `local:${l.path}`;
  if (l.type === "remote") return `remote:${l.serverId}:${l.path}`;
  return null;
};

/* ---------- file icon mapping ---------- */
export type FileIconName =
  | "shell" | "pdf" | "python" | "rust" | "javascript" | "typescript"
  | "java" | "archive" | "image" | "video" | "audio" | "json"
  | "markdown" | "html" | "css" | "go" | "c" | "other" | "text";

export const getFileIconName = (name: string, isDir: boolean): FileIconName => {
  if (isDir) return "other";
  const lower = name.toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";

  if (/^(sh|bash|zsh|fish|csh|ksh)$/.test(ext)) return "shell";
  if (ext === "pdf") return "pdf";
  if (ext === "py" || ext === "pyw" || ext === "ipynb") return "python";
  if (ext === "rs") return "rust";
  if (/^(js|mjs|cjs|jsx)$/.test(ext)) return "javascript";
  if (/^(ts|tsx|mts|cts)$/.test(ext)) return "typescript";
  if (/^(java|jar|war|class|kt|kts|scala)$/.test(ext)) return "java";
  if (/^(tar|gz|tgz|zip|rar|7z|bz2|xz|zst|dmg|iso|pkg|deb|rpm|apk)$/.test(ext) || /\.(tar\.gz|tar\.bz2|tar\.xz|tar\.zst)$/i.test(lower)) return "archive";
  if (/^(png|jpg|jpeg|gif|svg|webp|bmp|ico|tiff|heic|avif)$/.test(ext)) return "image";
  if (/^(mp4|mov|avi|mkv|wmv|flv|webm|m4v|mpg|mpeg)$/.test(ext)) return "video";
  if (/^(mp3|wav|flac|aac|ogg|wma|m4a|opus|aiff)$/.test(ext)) return "audio";
  if (/^(json|yaml|yml|toml|xml|plist|env|ini|conf)$/.test(ext)) return "json";
  if (/^(md|markdown|rst)$/.test(ext)) return "markdown";
  if (/^(txt|log|csv|tsv|sql)$/.test(ext)) return "text";
  if (/^(html|htm|shtml|xhtml)$/.test(ext)) return "html";
  if (/^(css|scss|sass|less|styl)$/.test(ext)) return "css";
  if (ext === "go") return "go";
  if (/^(c|cpp|cc|cxx|h|hpp|hxx|mm)$/.test(ext)) return "c";
  if (/^(rb|php|pl|pm|lua|r|swift|dart|cs|fs|ex|exs|erl|hrl|hs|lhs|ml|mli|nim|zig|v|sv|svh|clj|cljs|cljc|edn|lisp|el|scm|ss)$/.test(ext)) return "text";
  return "other";
};

export const FILE_ICON_COLORS: Record<FileIconName, string> = {
  shell: "#4ade80",       // green
  pdf: "#f87171",         // red
  python: "#60a5fa",      // blue
  rust: "#fb923c",        // orange
  javascript: "#facc15",  // yellow
  typescript: "#38bdf8",  // sky
  java: "#f97316",        // orange
  archive: "#a78bfa",     // purple
  image: "#f472b6",       // pink
  video: "#c084fc",       // violet
  audio: "#34d399",       // emerald
  json: "#fbbf24",        // amber
  markdown: "#94a3b8",    // slate
  html: "#fb7185",        // rose
  css: "#60a5fa",         // blue
  go: "#38bdf8",          // sky
  c: "#9ca3af",           // gray
  text: "#cbd5e1",        // light slate
  other: "#9ca3af",       // gray
};