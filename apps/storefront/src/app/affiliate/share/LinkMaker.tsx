'use client';

import { useState } from 'react';
import { CopyButton, Labelled, WhatsAppButton } from '@/components/affiliate/ui';

/** Turns the address of any page of the shop into the affiliate's own link. */
export function LinkMaker({ home, code, brand }: { home: string; code: string; brand: string }) {
  const [page, setPage] = useState('');
  let link = home;
  let foreign = false;
  if (page.trim()) {
    try {
      const url = new URL(page.trim(), home);
      foreign = ![new URL(home).host, window.location.host].includes(url.host);
      const own = new URL(url.pathname + url.search, home);
      own.searchParams.set('ref', code);
      link = own.toString();
    } catch {
      foreign = true;
    }
  }
  return (
    <section className="panel-card min-w-0">
      <h2 className="font-display text-xl">Make a link</h2>
      <p className="mt-1 mb-4 text-sm text-stone-500">
        Open any page of {brand}, copy its address and paste it here. Leave it empty to link to the home page.
      </p>
      <Labelled label="Page address">
        <input
          className="panel-input"
          value={page}
          onChange={(e) => setPage(e.target.value)}
          placeholder={new URL('/shop', home).toString()}
        />
      </Labelled>
      {foreign ? (
        <p className="mt-4 text-sm text-red-700">That page is not on {brand}. Paste an address from the shop.</p>
      ) : (
        <>
          <p className="mt-4 mb-1.5 text-sm font-medium text-stone-700">Your link</p>
          <p className="rounded-lg bg-stone-50 px-4 py-3 font-mono text-sm break-all">{link}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <CopyButton text={link} label="Copy link" className="btn-panel" />
            <WhatsAppButton text={link} />
          </div>
        </>
      )}
    </section>
  );
}
