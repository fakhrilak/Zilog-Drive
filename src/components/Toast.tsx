interface ToastProps {
  message: string;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div className="absolute bottom-10 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-zinc-800 border border-white/15 text-xs shadow-xl z-50">
      {message}
    </div>
  );
}