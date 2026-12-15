import React from "react";
import { UploadCloud, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import type { ActivityEvent } from "../types";

interface ActivityPanelProps {
  logs: ActivityEvent[];
  onClear: () => void;
}

export function ActivityPanel({ logs, onClear }: ActivityPanelProps) {
  return (
    <div data-no-drag className="flex-1 flex flex-col overflow-hidden p-4">
      <div className="flex justify-end mb-2">
        <button onClick={onClear} className="text-xs text-zinc-400 hover:text-zinc-200">
          Clear
        </button>
      </div>
      <div className="flex-1 overflow-y-auto space-y-1.5">
        {logs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-zinc-500">
            Belum ada aktivitas.
          </div>
        ) : (
          logs.map((l, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 text-xs p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06]"
            >
              {l.kind === "upload" && (
                <UploadCloud className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              {l.kind === "delete" && (
                <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              {l.kind === "info" && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              {l.kind === "error" && (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="break-all">{l.message}</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">{l.time}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}