'use client';

import type { AffiliatePayout, AffiliatePayoutMethod } from '@jeweller/api';
import { type ReactNode, useState } from 'react';
import { Labelled, Outcome, useAction } from '@/components/affiliate/ui';
import { storeFetch } from '@/lib/storeClient';

function Form({
  id,
  title,
  note,
  button = 'Save',
  message,
  send,
  children,
}: {
  id?: string;
  title: string;
  note?: string;
  button?: string;
  message: string;
  send: () => Promise<unknown>;
  children: ReactNode;
}) {
  const { busy, error, done, run } = useAction();
  return (
    <form
      id={id}
      className="panel-card scroll-mt-32 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(send, message);
      }}
    >
      <div>
        <h2 className="font-display text-xl">{title}</h2>
        {note && <p className="mt-1 text-sm text-stone-500">{note}</p>}
      </div>
      {children}
      <Outcome error={error} done={done} />
      <button type="submit" className="btn-panel" disabled={busy}>
        {busy ? 'Please wait…' : button}
      </button>
    </form>
  );
}

export function PayoutForm({ payout, methods }: { payout: AffiliatePayout; methods: AffiliatePayoutMethod[] }) {
  const [p, setP] = useState(payout);
  const input = (k: keyof AffiliatePayout, label: string, hint?: string) => (
    <Labelled label={label} hint={hint}>
      <input
        className="panel-input"
        value={p[k]}
        autoComplete="off"
        onChange={(e) => setP({ ...p, [k]: e.target.value })}
      />
    </Labelled>
  );
  return (
    <Form
      id="payout"
      title="How you get paid"
      note="Used for your next withdrawal. Requests already sent keep the details they had."
      message="Payout details saved."
      send={() => storeFetch('affiliate/payout', { method: 'PUT', body: p })}
    >
      {methods.includes('UPI') && input('upiId', 'UPI id', 'Like name@okhdfcbank')}
      {methods.includes('BANK') && (
        <>
          {input('accountName', 'Name on the bank account')}
          {input('accountNumber', 'Account number')}
          <div className="grid gap-4 sm:grid-cols-2">
            {input('ifsc', 'IFSC')}
            {input('bankName', 'Bank')}
          </div>
        </>
      )}
    </Form>
  );
}

export function ProfileForm(initial: { name: string; phone: string; channel: string }) {
  const [f, setF] = useState({ name: initial.name, phone: initial.phone, channel: initial.channel });
  return (
    <Form
      title="Your details"
      message="Saved."
      send={() =>
        storeFetch('affiliate/me', {
          method: 'PATCH',
          body: { name: f.name, channel: f.channel, ...(f.phone ? { phone: f.phone } : {}) },
        })
      }
    >
      <Labelled label="Name">
        <input
          className="panel-input"
          required
          minLength={2}
          maxLength={80}
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
      </Labelled>
      <Labelled label="Phone">
        <input
          className="panel-input"
          type="tel"
          value={f.phone}
          onChange={(e) => setF({ ...f, phone: e.target.value })}
        />
      </Labelled>
      <Labelled label="Where you share">
        <input
          className="panel-input"
          maxLength={200}
          value={f.channel}
          onChange={(e) => setF({ ...f, channel: e.target.value })}
        />
      </Labelled>
    </Form>
  );
}

export function PasswordForm({ email }: { email: string }) {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNext] = useState('');
  return (
    <Form
      title="Change password"
      button="Change password"
      message="Password changed. Other devices are signed out."
      send={async () => {
        await storeFetch('affiliate/password', { method: 'PUT', body: { currentPassword, newPassword } });
        setCurrent('');
        setNext('');
      }}
    >
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <Labelled label="Current password">
        <input
          className="panel-input"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </Labelled>
      <Labelled label="New password" hint="At least 8 characters">
        <input
          className="panel-input"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNext(e.target.value)}
        />
      </Labelled>
    </Form>
  );
}
