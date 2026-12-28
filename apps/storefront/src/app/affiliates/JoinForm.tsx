'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Labelled, Outcome, useAction } from '@/components/affiliate/ui';
import { storeFetch } from '@/lib/storeClient';

export function JoinForm({ autoApprove, brand, hasTerms }: { autoApprove: boolean; brand: string; hasTerms: boolean }) {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [f, setF] = useState({ name: '', email: '', phone: '', channel: '', password: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <form
      className="panel-card space-y-4 text-stone-900"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => storeFetch('affiliate/register', { body: { ...f, acceptTerms: true } })))
          router.push('/affiliate');
      }}
    >
      <div>
        <h2 className="font-display text-2xl">Join the program</h2>
        <p className="mt-1 text-sm text-stone-500">
          {autoApprove ? 'You can start sharing right away.' : `${brand} checks each application before you start.`}
        </p>
      </div>
      <Labelled label="Your name">
        <input
          className="panel-input"
          required
          minLength={2}
          maxLength={80}
          autoComplete="name"
          value={f.name}
          onChange={set('name')}
        />
      </Labelled>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Email">
          <input
            className="panel-input"
            type="email"
            required
            autoComplete="email"
            value={f.email}
            onChange={set('email')}
          />
        </Labelled>
        <Labelled label="Phone">
          <input
            className="panel-input"
            type="tel"
            required
            autoComplete="tel"
            value={f.phone}
            onChange={set('phone')}
          />
        </Labelled>
      </div>
      <Labelled label="Where will you share? (optional)" hint="Your Instagram, YouTube, website or WhatsApp group">
        <input className="panel-input" maxLength={200} value={f.channel} onChange={set('channel')} />
      </Labelled>
      <Labelled label="Password" hint="At least 8 characters">
        <input
          className="panel-input"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={f.password}
          onChange={set('password')}
        />
      </Labelled>
      <label className="flex gap-3 text-sm">
        <input type="checkbox" required className="mt-0.5 size-4 accent-(--brand-primary)" />
        <span>
          I accept the{' '}
          {hasTerms ? (
            <a href="#terms" className="underline">
              terms
            </a>
          ) : (
            'terms'
          )}{' '}
          of the affiliate program
        </span>
      </label>
      <Outcome error={error} done={null} />
      <button type="submit" disabled={busy} className="btn-panel w-full">
        {busy ? 'Please wait…' : autoApprove ? 'Join' : 'Send application'}
      </button>
      <p className="text-center text-sm text-stone-500">
        Already an affiliate?{' '}
        <Link href="/affiliates/login" className="text-stone-900 underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
