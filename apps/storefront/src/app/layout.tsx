import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { getStoreApi, getStoreConfig, isB2B } from '@/lib/store';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStoreConfig();
  return {
    title: config ? { default: config.name, template: `%s · ${config.name}` } : 'Store not found',
    description: config?.theme.tagline,
  };
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" />
    </svg>
  );
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const config = await getStoreConfig();

  if (!config) {
    return (
      <html lang="en">
        <body className="flex min-h-screen items-center justify-center bg-stone-50 text-stone-700">
          <p>No store is set up for this address.</p>
        </body>
      </html>
    );
  }

  const categories = await (await getStoreApi()).store.categories();
  const style = { '--brand-primary': config.theme.colors?.primary ?? '#44403c' } as CSSProperties;
  const year = new Date().getFullYear();

  const logo = config.theme.logoUrl ? (
    <img src={config.theme.logoUrl} alt={config.name} className="h-9 sm:h-10" />
  ) : (
    <span className="font-display text-2xl tracking-tight text-stone-900 sm:text-[1.7rem]">{config.name}</span>
  );

  return (
    <html lang="en" style={style}>
      <body className="min-h-screen">
        <div className="bg-brand-deep px-4 py-2 text-center text-[11px] font-medium tracking-[0.18em] text-white/90 uppercase">
          {isB2B(config)
            ? `Wholesale prices · Minimum ${config.defaultMoq} pieces per design`
            : 'Free shipping on prepaid orders · Easy returns'}
        </div>
        <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-[#faf8f5]/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6">
            <details className="group relative md:hidden">
              <summary
                className="-ml-2 flex size-10 cursor-pointer items-center justify-center rounded-full text-stone-700 hover:bg-stone-100"
                aria-label="Menu"
              >
                <MenuIcon />
              </summary>
              <nav className="absolute top-12 left-0 w-64 rounded-2xl border border-stone-200 bg-white p-2 shadow-xl">
                <Link href="/" className="block rounded-xl px-4 py-3 text-sm hover:bg-stone-50">
                  All designs
                </Link>
                {categories.map((c) => (
                  <Link
                    key={c.id}
                    href={`/?category=${c.slug}#collection`}
                    className="block rounded-xl px-4 py-3 text-sm hover:bg-stone-50"
                  >
                    {c.name}
                  </Link>
                ))}
              </nav>
            </details>
            <Link href="/" className="md:mr-auto">
              {logo}
            </Link>
            <nav className="hidden items-center gap-8 text-[13px] font-medium tracking-wide text-stone-600 uppercase md:flex">
              <Link href="/#collection" className="transition hover:text-brand">
                Shop all
              </Link>
              {categories.slice(0, 6).map((c) => (
                <Link key={c.id} href={`/?category=${c.slug}#collection`} className="transition hover:text-brand">
                  {c.name}
                </Link>
              ))}
            </nav>
            <span className="size-10 md:hidden" />
          </div>
        </header>
        <main>{children}</main>
        <footer className="mt-24 bg-stone-950 text-stone-400">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
            <div>
              <p className="font-display text-2xl text-white">{config.name}</p>
              {config.theme.tagline && <p className="mt-3 max-w-sm text-sm leading-relaxed">{config.theme.tagline}</p>}
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-white uppercase">Shop</p>
              <ul className="mt-4 space-y-2 text-sm">
                {categories.map((c) => (
                  <li key={c.id}>
                    <Link href={`/?category=${c.slug}#collection`} className="hover:text-white">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-white uppercase">
                {isB2B(config) ? 'Trade' : 'Care'}
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {isB2B(config) ? (
                  <>
                    <li>Bulk and repeat orders</li>
                    <li>GST invoices</li>
                    <li>Pan-India dispatch</li>
                  </>
                ) : (
                  <>
                    <li>Anti-tarnish finish</li>
                    <li>Store away from water and perfume</li>
                    <li>7-day easy returns</li>
                  </>
                )}
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 py-6 text-center text-xs">
            © {year} {config.name}. All rights reserved.
          </div>
        </footer>
      </body>
    </html>
  );
}
