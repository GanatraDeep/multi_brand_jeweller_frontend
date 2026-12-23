'use client';

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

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
  count: number;
  add: (item: BagItem) => void;
  setQuantity: (sku: string, quantity: number) => void;
  remove: (sku: string) => void;
  setCode: (code: string | null) => void;
  clear: () => void;
  /** Set briefly after adding, for the "Added to bag" note. */
  justAdded: BagItem | null;
}

const BagContext = createContext<Bag | null>(null);

/** The shopper's bag, kept in this browser per brand. */
export function BagProvider({ brand, children }: { brand: string; children: ReactNode }) {
  const key = `bag:${brand}`;
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<BagItem[]>([]);
  const [code, setCodeState] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState<BagItem | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as { items?: BagItem[]; code?: string | null };
      setItems(Array.isArray(saved.items) ? saved.items : []);
      setCodeState(saved.code ?? null);
    } catch {
      /* a broken saved bag starts empty */
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (ready) localStorage.setItem(key, JSON.stringify({ items, code }));
  }, [ready, key, items, code]);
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
  }, []);

  const value = useMemo<Bag>(
    () => ({
      ready,
      items,
      code,
      count: items.reduce((s, i) => s + i.quantity, 0),
      add,
      setQuantity,
      remove,
      setCode: setCodeState,
      clear,
      justAdded,
    }),
    [ready, items, code, add, setQuantity, remove, clear, justAdded],
  );
  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export function useBag() {
  const bag = useContext(BagContext);
  if (!bag) throw new Error('useBag must be used inside BagProvider');
  return bag;
}
