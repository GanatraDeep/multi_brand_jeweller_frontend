'use client';

import { useEffect } from 'react';
import { useBag } from '@/components/bag/BagProvider';

/** Empties the bag once an order is placed (also when the payment window was used). */
export function ClearBag() {
  const { ready, clear } = useBag();
  useEffect(() => {
    if (ready) clear();
  }, [ready, clear]);
  return null;
}
