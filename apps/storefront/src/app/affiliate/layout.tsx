import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { type NavEntry, PanelNav } from '@/components/affiliate/PanelNav';
import { requireAffiliate } from '@/lib/affiliate';
import { getStoreConfig } from '@/lib/store';

export const metadata: Metadata = { title: 'Affiliate panel', robots: { index: false } };

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950">
      <p className="font-semibold">{title}</p>
      <p className="mt-0.5 text-sm">{children}</p>
    </div>
  );
}

export default async function AffiliatePanelLayout({ children }: { children: ReactNode }) {
  const config = await getStoreConfig();
  if (!config) return null;
  const { me } = await requireAffiliate();
  const { affiliate: a, program } = me;
  const { panel } = program;
  const waiting = a.status === 'PENDING' || a.status === 'REJECTED';

  const nav: NavEntry[] = [
    { href: '/affiliate', label: 'Dashboard', icon: 'home' },
    { href: '/affiliate/share', label: 'Share', icon: 'share' },
    ...(panel.showProducts ? [{ href: '/affiliate/products', label: 'Products', icon: 'products' } as const] : []),
    { href: '/affiliate/orders', label: 'Orders', icon: 'orders' },
    { href: '/affiliate/wallet', label: 'Wallet', icon: 'wallet' },
    ...(program.coupons.enabled ? [{ href: '/affiliate/coupons', label: 'Coupons', icon: 'coupons' } as const] : []),
    { href: '/affiliate/account', label: 'Account', icon: 'account' },
  ];
  const help = (panel.helpText || panel.helpLink) && (
    <div className="text-sm">
      <p className="font-semibold">Need help?</p>
      {panel.helpText && <p className="mt-1 whitespace-pre-line text-stone-600">{panel.helpText}</p>}
      {panel.helpLink && (
        <a href={panel.helpLink} target="_blank" rel="noreferrer" className="mt-1 inline-block text-brand underline">
          Contact us
        </a>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 lg:grid lg:grid-cols-[15.5rem_1fr]">
      <aside className="sticky top-0 z-30 border-b border-stone-200 bg-white lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 lg:block lg:border-b lg:border-stone-100 lg:pt-6 lg:pb-5">
          <Link href="/" className="block min-w-0" title="Go to the shop">
            {config.theme.logoUrl ? (
              <img src={config.theme.logoUrl} alt={config.name} className="h-8 max-w-44 object-contain object-left" />
            ) : (
              <span className="block truncate font-display text-xl">{config.name}</span>
            )}
          </Link>
          <p className="shrink-0 text-xs text-stone-500 lg:mt-1">Affiliate panel</p>
        </div>
        {!waiting && <PanelNav items={nav} />}
        <div className="mt-auto hidden space-y-5 px-6 py-6 lg:block">
          {help}
          <div className="border-t border-stone-100 pt-4 text-sm">
            <p className="truncate font-medium">{a.name}</p>
            <p className="truncate text-stone-500">{a.email}</p>
            <form action="/api/affiliate/sign-out" method="post" className="mt-2">
              <button type="submit" className="text-stone-600 underline hover:text-stone-950">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0 px-4 py-6 sm:px-8 sm:py-9">
        <div className="mx-auto max-w-5xl">
          {waiting ? (
            <div className="panel-card mx-auto mt-10 max-w-lg text-center">
              <h1 className="font-display text-3xl">
                {a.status === 'PENDING' ? `Thank you, ${a.name}` : 'Your application was not accepted'}
              </h1>
              <p className="mt-3 text-stone-600">
                {a.status === 'PENDING'
                  ? `${config.name} is checking your application. We will email ${a.email} when it is approved, and your links and earnings will show up here.`
                  : `${config.name} could not take you on as an affiliate this time.`}
              </p>
            </div>
          ) : (
            <>
              {a.status === 'SUSPENDED' && (
                <Notice title="Your account is suspended">
                  New orders do not earn commission and you cannot withdraw. Contact {config.name} to sort it out.
                </Notice>
              )}
              {a.status === 'ACTIVE' && !program.enabled && (
                <Notice title="The affiliate program is paused">
                  New orders do not earn commission for now. What you have earned stays in your wallet.
                </Notice>
              )}
              {children}
            </>
          )}
          <div className="mt-10 flex flex-wrap items-end justify-between gap-4 border-t border-stone-200 pt-5 lg:hidden">
            {help || <span />}
            <form action="/api/affiliate/sign-out" method="post">
              <button type="submit" className="text-sm text-stone-600 underline">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
