'use client';

import { useEffect } from 'react';
import { storeFetch } from '@/lib/storeClient';

/** Notices when a shopper arrives through an affiliate's link (?ref=CODE), and counts it once per visit. */
export function RefCapture() {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('ref')?.trim();
    if (!code || !/^[\w-]{3,20}$/.test(code)) return;
    const key = `ref:${code.toUpperCase()}`;
    let count = true;
    try {
      count = !sessionStorage.getItem(key);
      sessionStorage.setItem(key, '1');
    } catch {
      // Storage is blocked; the click is still worth counting.
    }
    storeFetch('affiliate/click', { body: { code, count } }).catch(() => undefined);
  }, []);
  return null;
}
