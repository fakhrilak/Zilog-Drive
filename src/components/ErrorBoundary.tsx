import React from "react";

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { err: Error | null }
> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  render() {
    if (this.state.err)
      return (
        <div className="h-screen w-screen p-6 text-xs text-rose-300 bg-[#1d1e22] rounded-2xl overflow-auto whitespace-pre-wrap font-mono">
          {`Render error:\n${String(this.state.err)}\n\n${
            this.state.err.stack ?? ""
          }`}
        </div>
      );
    return this.props.children;
  }
}