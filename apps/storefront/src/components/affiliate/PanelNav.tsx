'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

const ICONS = {
  home: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z',
  share: 'M9.5 14.5l5-5M11 7l1.6-1.6a3.9 3.9 0 0 1 5.5 5.5L16.5 12.5M13 17l-1.6 1.6a3.9 3.9 0 0 1-5.5-5.5L7.5 11.5',
  products: 'M7 4h10l4 5-9 11L3 9zM3 9h18M9 9l3 11 3-11-3-5z',
  orders: 'M6 8h12l1 12H5zM9 8V7a3 3 0 0 1 6 0v1',
  wallet: 'M4 7h14a2 2 0 0 1 2 2v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 7l11-3v3M16 13.5h.01',
  coupons:
    'M4 8a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2.5a1.5 1.5 0 0 0 0 3V16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2.5a1.5 1.5 0 0 0 0-3zM14 7v10',
  account: 'M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.6-3.5 3.5-5 7-5s6.4 1.5 7 5',
};

export interface NavEntry {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
}

/** The panel's menu: a list at the side, or a scrolling row on phones. */
export function PanelNav({ items }: { items: NavEntry[] }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the row scrolls: keep the current page's tab in view.
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>(`a[href="${path}"]`);
    if (on && nav.current) nav.current.scrollLeft = on.offsetLeft - (nav.current.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  return (
    <nav
      ref={nav}
      aria-label="Affiliate panel"
      className="no-scrollbar flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:px-3 lg:py-4"
    >
      {items.map((n) => {
        const on = path === n.href;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              on ? 'bg-brand-soft text-stone-950' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className={`hidden size-5 lg:block ${on ? 'text-brand' : 'text-stone-400'}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={ICONS[n.icon]} />
            </svg>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
