'use client';

import Link from 'next/link';
import { useBag } from './BagProvider';
import { inr } from '@/lib/storeClient';

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-5" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-5" aria-hidden="true">
      <path d="M5 8h14l-1 12H6L5 8Z" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" />
    </svg>
  );
}

/** Account and bag in the header, with a short "Added to bag" note. */
export function HeaderActions({ shop }: { shop: boolean }) {
  const bag = useBag();
  const added = bag.justAdded;
  return (
    <div className="relative flex items-center gap-1">
      <Link
        href="/account"
        aria-label="Your account"
        className="flex size-10 items-center justify-center rounded-full hover:bg-stone-100"
      >
        <UserIcon />
      </Link>
      {shop && (
        <Link
          href="/bag"
          aria-label={`Bag, ${bag.count} items`}
          className="relative flex size-10 items-center justify-center rounded-full hover:bg-stone-100"
        >
          <BagIcon />
          {bag.count > 0 && (
            <span className="absolute top-1 right-0.5 flex min-w-4.5 items-center justify-center rounded-full bg-brand px-1 text-[10px] leading-4.5 font-semibold text-white">
              {bag.count}
            </span>
          )}
        </Link>
      )}
      {added && (
        <div
          role="status"
          className="absolute top-12 right-0 z-50 w-72 animate-[fadein_.2s_ease-out] rounded-2xl border border-stone-200 bg-white p-4 text-sm shadow-xl"
        >
          <div className="flex gap-3">
            {added.imageUrl && <img src={added.imageUrl} alt="" className="size-14 rounded-lg object-cover" />}
            <div className="min-w-0">
              <p className="font-medium text-stone-900">Added to bag</p>
              <p className="truncate text-stone-500">
                {added.quantity} × {added.name}
              </p>
              <p className="text-stone-500">{inr(added.price)}</p>
            </div>
          </div>
          <Link href="/bag" className="btn-store mt-3 flex h-10 w-full items-center justify-center text-sm">
            {bag.requestOnly ? 'View bag' : 'View bag and check out'}
          </Link>
        </div>
      )}
    </div>
  );
}
