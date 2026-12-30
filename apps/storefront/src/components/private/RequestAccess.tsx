'use client';

import type { AccessRequestInput, StoreAccessState } from '@jeweller/api';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { storeFetch } from '@/lib/storeClient';

const field =
  'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[15px] outline-none focus:border-brand';

function Input({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-xs font-semibold tracking-wide opacity-70">{label}</span>
      {children}
    </label>
  );
}

/** Asks the brand to let this signed-in customer see its products. */
export function RequestAccess({
  customer,
  again,
}: {
  customer: NonNullable<StoreAccessState['customer']>;
  again: boolean;
}) {
  const router = useRouter();
  const [d, setD] = useState({
    // A new account is named after its email address; let them write their own.
    name: customer.email?.split('@')[0]?.toLowerCase() === customer.name.toLowerCase() ? '' : customer.name,
    phone: customer.phone ?? '',
    businessName: customer.businessName ?? '',
    city: customer.city ?? '',
    gstin: customer.gstin ?? '',
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await storeFetch('access/request', { body: d satisfies AccessRequestInput });
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <Input label="Your name">
        <input
          required
          minLength={2}
          maxLength={80}
          autoComplete="name"
          className={field}
          value={d.name}
          onChange={set('name')}
        />
      </Input>
      <Input label="Mobile number">
        <input
          required
          type="tel"
          autoComplete="tel"
          pattern="\+?[0-9 ]{9,16}"
          className={field}
          value={d.phone}
          onChange={set('phone')}
        />
      </Input>
      <Input label="Business name (optional)">
        <input
          maxLength={120}
          autoComplete="organization"
          className={field}
          value={d.businessName}
          onChange={set('businessName')}
        />
      </Input>
      <Input label="City (optional)">
        <input maxLength={80} autoComplete="address-level2" className={field} value={d.city} onChange={set('city')} />
      </Input>
      <Input label="GSTIN (optional)" wide>
        <input maxLength={20} className={field} value={d.gstin} onChange={set('gstin')} />
      </Input>
      <Input label="Message (optional)" wide>
        <textarea
          rows={3}
          maxLength={500}
          className={`${field} h-auto py-3`}
          value={d.message}
          onChange={set('message')}
        />
      </Input>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <button type="submit" disabled={busy} className="btn-store h-12 w-full disabled:opacity-50 sm:col-span-2">
        {busy ? 'Sending…' : again ? 'Ask again' : 'Ask for access'}
      </button>
    </form>
  );
}
