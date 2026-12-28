'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';

/** Small pieces shared by the pages of the affiliate panel. */

export function PageTitle({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl">{title}</h1>
        {note && <p className="mt-1 text-sm text-stone-500">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function Labelled({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-stone-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

const TONES = {
  good: 'bg-emerald-50 text-emerald-800',
  warn: 'bg-amber-50 text-amber-800',
  bad: 'bg-red-50 text-red-700',
  neutral: 'bg-stone-100 text-stone-700',
};
export function Pill({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">{children}</p>
    </div>
  );
}

/** Runs one change at a time, keeps its error, and reloads the page's data when it worked. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, message?: string) => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await fn();
      setDone(message ?? null);
      router.refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, done, run };
}

export function Outcome({ error, done }: { error: string | null; done: string | null }) {
  return (
    <div aria-live="polite">
      {error && <p className="text-sm text-red-700">{error}</p>}
      {done && <p className="text-sm text-emerald-700">{done}</p>}
    </div>
  );
}

export function CopyButton({
  text,
  label = 'Copy',
  className = 'btn-panel-quiet',
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        const settle = (s: 'copied' | 'failed') => {
          setState(s);
          setTimeout(() => setState('idle'), 1800);
        };
        if (!navigator.clipboard) return settle('failed');
        navigator.clipboard.writeText(text).then(
          () => settle('copied'),
          () => settle('failed'),
        );
      }}
    >
      {state === 'copied' ? 'Copied' : state === 'failed' ? 'Could not copy' : label}
    </button>
  );
}

export function WhatsAppButton({ text, className = 'btn-panel-quiet' }: { text: string; className?: string }) {
  return (
    <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={className}>
      WhatsApp
    </a>
  );
}
