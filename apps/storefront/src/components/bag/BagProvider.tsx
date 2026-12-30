'use client';

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { storeFetch } from '@/lib/storeClient';

export interface BagItem {
  /** Variant SKU (what is ordered). */
  sku: string;
  productSku: string;
  name: string;
  imageUrl: string | null;
  /** Shown until the bag is priced by the server. */
  price: number;
  /** e.g. "Gold / 7" */
  variant: string;
  quantity: number;
  moq: number;
}

interface Bag {
  ready: boolean;
  items: BagItem[];
  code: string | null;
  /** The saved cart on the server, sent with the order so it is kept as history. */
  token: string | null;
  count: number;
  add: (item: BagItem) => void;
  setQuantity: (sku: string, quantity: number) => void;
  remove: (sku: string) => void;
  setCode: (code: string | null) => void;
  clear: () => void;
  /** A private store: the bag is sent as a request, not paid for. */
  requestOnly: boolean;
  /** Set briefly after adding, for the "Added to bag" note. */
  justAdded: BagItem | null;
}

const BagContext = createContext<Bag | null>(null);

/** Fired after signing in, so the bag picks up the customer's cart saved on another device. */
export const SIGNED_IN_EVENT = 'store:signed-in';

/** Same SKU in both: the larger quantity wins. */
function union(a: BagItem[], b: BagItem[]) {
  const out = [...a];
  for (const item of b) {
    const i = out.findIndex((x) => x.sku === item.sku);
    if (i < 0) out.push(item);
    else if (item.quantity > out[i].quantity) out[i] = { ...out[i], quantity: item.quantity };
  }
  return out;
}

/**
 * The shopper's bag per brand: kept in this browser and saved on the server, so it follows a signed-in
 * customer to other devices and the shop can see carts left behind.
 */
export function BagProvider({
  brand,
  requestOnly = false,
  closed = false,
  children,
}: {
  brand: string;
  requestOnly?: boolean;
  /** A private store this visitor may not see yet: the bag stays in this browser. */
  closed?: boolean;
  children: ReactNode;
}) {
  const key = `bag:${brand}`;
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<BagItem[]>([]);
  const [code, setCodeState] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState<BagItem | null>(null);
  /** Skips saving the bag we just loaded from the server back to it. */
  const loaded = useRef<string | null>(null);

  // Loads the server's copy and joins it with this browser's.
  const pull = useCallback(async (localToken: string | null) => {
    try {
      const r = await storeFetch<{ token: string | null; code: string | null; items: BagItem[] }>(
        `cart${localToken ? `?token=${encodeURIComponent(localToken)}` : ''}`,
      );
      // Joined with the bag as it is now: something may have been added while this was loading.
      setItems((now) => union(now, r.items));
      setToken(r.token ?? localToken);
      if (r.code) setCodeState((c) => c ?? r.code);
      // What the server holds; anything only this browser had is saved back next.
      loaded.current = JSON.stringify(r.items.map((i) => [i.sku, i.quantity]));
    } catch {
      /* offline or no server copy: keep this browser's bag */
    }
  }, []);

  useEffect(() => {
    let local: BagItem[] = [];
    let localToken: string | null = null;
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as {
        items?: BagItem[];
        code?: string | null;
        token?: string | null;
      };
      local = Array.isArray(saved.items) ? saved.items : [];
      localToken = saved.token ?? null;
      setItems(local);
      setCodeState(saved.code ?? null);
      setToken(localToken);
    } catch {
      /* a broken saved bag starts empty */
    }
    setReady(true);
    if (!closed) void pull(localToken);
  }, [key, pull, closed]);
  useEffect(() => {
    if (ready) localStorage.setItem(key, JSON.stringify({ items, code, token }));
  }, [ready, key, items, code, token]);

  // Save to the server a moment after the bag changes.
  const tokenRef = useRef(token);
  tokenRef.current = token;
  useEffect(() => {
    if (!ready || closed) return;
    const sig = JSON.stringify(items.map((i) => [i.sku, i.quantity]));
    if (sig === loaded.current) return;
    const t = setTimeout(() => {
      loaded.current = sig;
      storeFetch<{ token: string | null }>('cart', {
        body: {
          token: tokenRef.current ?? undefined,
          items: items.map((i) => ({ sku: i.sku, quantity: i.quantity })),
          code,
        },
      })
        .then((r) => setToken(r.token))
        .catch(() => undefined);
    }, 800);
    return () => clearTimeout(t);
  }, [ready, closed, items, code]);

  useEffect(() => {
    const onSignIn = () => void pull(tokenRef.current);
    window.addEventListener(SIGNED_IN_EVENT, onSignIn);
    return () => window.removeEventListener(SIGNED_IN_EVENT, onSignIn);
  }, [pull]);
  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(null), 3500);
    return () => clearTimeout(t);
  }, [justAdded]);

  const add = useCallback((item: BagItem) => {
    setItems((list) => {
      const found = list.find((i) => i.sku === item.sku);
      return found
        ? list.map((i) => (i.sku === item.sku ? { ...i, quantity: i.quantity + item.quantity } : i))
        : [...list, item];
    });
    setJustAdded(item);
  }, []);
  const setQuantity = useCallback(
    (sku: string, quantity: number) =>
      setItems((list) =>
        list.map((i) => (i.sku === sku ? { ...i, quantity: Math.max(i.moq, Math.min(999, quantity)) } : i)),
      ),
    [],
  );
  const remove = useCallback((sku: string) => setItems((list) => list.filter((i) => i.sku !== sku)), []);
  const clear = useCallback(() => {
    setItems([]);
    setCodeState(null);
    // The cart became an order; the next bag starts a new one.
    setToken(null);
    loaded.current = '[]';
  }, []);

  const value = useMemo<Bag>(
    () => ({
      ready,
      items,
      code,
      token,
      count: items.reduce((s, i) => s + i.quantity, 0),
      add,
      setQuantity,
      remove,
      setCode: setCodeState,
      clear,
      requestOnly,
      justAdded,
    }),
    [ready, items, code, token, add, setQuantity, remove, clear, requestOnly, justAdded],
  );
  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export function useBag() {
  const bag = useContext(BagContext);
  if (!bag) throw new Error('useBag must be used inside BagProvider');
  return bag;
}
