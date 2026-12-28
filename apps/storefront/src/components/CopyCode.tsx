'use client';

import { useState } from 'react';

/** A coupon code that copies itself when tapped. */
export function CopyCode({ code, light }: { code: string; light?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(code).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className={`inline-flex items-center gap-2 rounded-full border border-dashed px-3 py-1 font-mono text-sm font-semibold tracking-wider transition ${
        light ? 'border-white/60 text-white hover:bg-white/10' : 'border-brand text-brand hover:bg-brand-soft'
      }`}
      aria-label={`Copy code ${code}`}
    >
      {code}
      <span className="font-sans text-[11px] font-medium tracking-normal opacity-70">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}
