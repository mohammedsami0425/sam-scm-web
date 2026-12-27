import { Component, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/** Last-resort guard: a render crash in any module shows a recoverable
 *  fallback instead of a white screen during a live demo. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[orbit] render error caught by boundary:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-6 py-16">
        <div className="w-full max-w-md rounded-3xl border border-sand bg-white p-8 text-center shadow-cozy">
          <AlertTriangle size={36} className="mx-auto text-clay" />
          <h2 className="mt-4 font-display text-2xl font-bold text-teal">This module hit a snag</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/60">
            Something failed while rendering. Your other modules and saved chat
            history are untouched — reload to recover.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-aurora px-5 py-3 text-sm font-extrabold text-white shadow-glow transition hover:opacity-90"
          >
            <RotateCcw size={15} /> Reload ORBIT SCM
          </button>
        </div>
      </div>
    );
  }
}
