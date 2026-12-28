'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Labelled, Outcome, useAction } from '@/components/affiliate/ui';
import { storeFetch } from '@/lib/storeClient';

const TITLES = { login: 'Sign in', forgot: 'Email me a code', reset: 'Set password and sign in' };

export function LoginForm() {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [step, setStep] = useState<keyof typeof TITLES>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const submit = async () => {
    if (step === 'forgot') {
      if (await run(() => storeFetch('affiliate/forgot', { body: { email } }))) {
        setPassword('');
        setStep('reset');
      }
      return;
    }
    const body = step === 'login' ? { email, password } : { email, code, password };
    if (await run(() => storeFetch(`affiliate/${step}`, { body }))) router.push('/affiliate');
  };

  return (
    <form
      className="panel-card space-y-4 text-stone-900"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {step === 'reset' ? (
        <>
          <p className="text-sm text-stone-600">
            If <strong>{email}</strong> belongs to an affiliate, a 6-digit code is on its way.
          </p>
          <Labelled label="Code">
            <input
              className="panel-input text-center font-mono text-xl tracking-[0.4em]"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </Labelled>
        </>
      ) : (
        <Labelled label="Email">
          <input
            className="panel-input"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Labelled>
      )}
      {step !== 'forgot' && (
        <Labelled
          label={step === 'login' ? 'Password' : 'New password'}
          hint={step === 'reset' ? 'At least 8 characters' : undefined}
        >
          <input
            key={step}
            className="panel-input"
            type="password"
            required
            minLength={step === 'reset' ? 8 : undefined}
            autoComplete={step === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Labelled>
      )}
      <Outcome error={error} done={null} />
      <button type="submit" disabled={busy} className="btn-panel w-full">
        {busy ? 'Please wait…' : TITLES[step]}
      </button>
      <button
        type="button"
        className="w-full text-sm text-stone-600 underline"
        onClick={() => setStep(step === 'login' ? 'forgot' : 'login')}
      >
        {step === 'login' ? 'Forgot your password?' : 'Back to sign in'}
      </button>
    </form>
  );
}
