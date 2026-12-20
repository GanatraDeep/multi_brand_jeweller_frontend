import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ReactNode } from 'react';

/** Shows what went wrong instead of a blank screen, with a way back. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('Screen crashed', error);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="card mx-auto mt-10 max-w-lg p-6 text-center">
        <AlertTriangle className="mx-auto size-8 text-amber-600" />
        <h2 className="hd mt-3 text-lg font-semibold text-ink-900">This screen hit a problem</h2>
        <p className="mt-1 text-sm text-ink-500">Your saved data is safe. Reload to carry on.</p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-ink-50 p-3 text-left text-xs whitespace-pre-wrap text-ink-700">
          {error.message}
        </pre>
        <button type="button" className="btn-gold mt-4" onClick={() => window.location.reload()}>
          <RotateCcw className="size-4" /> Reload
        </button>
      </div>
    );
  }
}
