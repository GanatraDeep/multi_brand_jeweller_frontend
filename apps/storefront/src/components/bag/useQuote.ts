'use client';

import type { CartQuote, PayMethod } from '@jeweller/api';
import { useEffect, useState } from 'react';
import { storeFetch } from '@/lib/storeClient';
import type { BagItem } from './BagProvider';

/** Prices the bag on the server whenever it, the code or the payment method changes. */
export function useQuote(
  items: BagItem[],
  code: string | null,
  paymentMethod?: PayMethod,
  ready = true,
  email?: string,
) {
  const [quote, setQuote] = useState<CartQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify({ i: items.map((i) => [i.sku, i.quantity]), code, paymentMethod, email });

  useEffect(() => {
    if (!ready) return;
    const body = JSON.parse(key) as {
      i: [string, number][];
      code: string | null;
      paymentMethod?: PayMethod;
      email?: string;
    };
    if (!body.i.length) {
      setQuote(null);
      return;
    }
    let live = true;
    setLoading(true);
    const t = setTimeout(() => {
      storeFetch<CartQuote>('cart/quote', {
        body: {
          items: body.i.map(([sku, quantity]) => ({ sku, quantity })),
          code: body.code,
          paymentMethod: body.paymentMethod,
          email: body.email,
        },
      })
        .then((q) => {
          if (!live) return;
          setQuote(q);
          setError(null);
        })
        .catch((e: Error) => live && setError(e.message))
        .finally(() => live && setLoading(false));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [key, ready]);

  return { quote, loading, error };
}
