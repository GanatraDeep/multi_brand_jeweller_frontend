import Link from 'next/link';
import type { ReactNode } from 'react';
import { isExternal } from '@/lib/theme';

/** A link the owner typed in the studio: internal paths use client navigation, others open normally. */
export function SmartLink({
  href,
  newTab,
  className,
  children,
}: {
  href: string;
  newTab?: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (isExternal(href) || newTab) {
    return (
      <a
        href={href}
        className={className}
        target={newTab ? '_blank' : undefined}
        rel={newTab ? 'noreferrer' : undefined}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href || '/'} className={className}>
      {children}
    </Link>
  );
}
