'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SIGNED_IN_EVENT } from '@/components/bag/BagProvider';
import { storeFetch } from '@/lib/storeClient';

const field =
  'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[15px] outline-none focus:border-brand';

/** Sign in with a code sent by email. New customers get an account the same way. */
export function SignIn({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (step === 'email')
          void run(async () => {
            await storeFetch('account/code', { body: { email } });
            setStep('code');
          });
        else
          void run(async () => {
            await storeFetch('account/verify', { body: { email, code } });
            window.dispatchEvent(new Event(SIGNED_IN_EVENT));
            router.push(next);
            router.refresh();
          });
      }}
    >
      {step === 'email' ? (
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold tracking-wide opacity-70">Email</span>
          <input
            required
            type="email"
            autoComplete="email"
            className={field}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
      ) : (
        <>
          <p className="text-sm opacity-75">
            We sent a 6-digit code to <strong>{email}</strong>. It works for 10 minutes.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold tracking-wide opacity-70">Code</span>
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              className={`${field} text-center font-mono text-2xl tracking-[0.5em]`}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </label>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="btn-store h-12 w-full disabled:opacity-50">
        {busy ? 'Please wait…' : step === 'email' ? 'Email me a code' : 'Sign in'}
      </button>
      {step === 'code' && (
        <button type="button" className="w-full text-sm underline opacity-70" onClick={() => setStep('email')}>
          Use a different email
        </button>
      )}
    </form>
  );
}
