'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** The shop's header, footer and chat button: shown everywhere except in the affiliate panel, which has its own. */
export function OutsidePanel({ children }: { children: ReactNode }) {
  return /^\/affiliate(\/|$)/.test(usePathname()) ? null : children;
}
