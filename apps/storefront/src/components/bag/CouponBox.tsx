'use client';

import type { CartQuote } from '@jeweller/api';
import { useState } from 'react';

/** Enter or remove a coupon code; shows why a code does not apply. */
export function CouponBox({
  code,
  onChange,
  quote,
}: {
  code: string | null;
  onChange: (code: string | null) => void;
  quote: CartQuote | null;
}) {
  const [text, setText] = useState('');
  const status = quote?.coupon;
  if (code) {
    const ok = status?.status === 'applied';
    return (
      <div
        className={`rounded-xl border px-3 py-2.5 text-sm ${ok ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono font-semibold">{code}</span>
          <button type="button" className="text-xs underline opacity-70" onClick={() => onChange(null)}>
            Remove
          </button>
        </div>
        {status && <p className={`mt-1 text-xs ${ok ? 'text-emerald-800' : 'text-amber-800'}`}>{status.message}</p>}
      </div>
    );
  }
  const apply = () => {
    if (text.trim()) onChange(text.trim().toUpperCase());
    setText('');
  };
  // Not a form of its own: at checkout it sits inside the order form, and browsers don't nest forms.
  return (
    <div className="flex gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          apply();
        }}
        placeholder="Coupon code"
        aria-label="Coupon code"
        className="h-11 min-w-0 flex-1 rounded-full border border-stone-300 bg-white px-4 font-mono text-sm uppercase outline-none focus:border-brand"
      />
      <button
        type="button"
        onClick={apply}
        className="h-11 rounded-full border border-stone-900 px-5 text-sm font-medium hover:bg-stone-900 hover:text-white"
      >
        Apply
      </button>
    </div>
  );
}
