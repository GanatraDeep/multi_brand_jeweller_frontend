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

  return (
    <html lang="en" style={style}>
      <body className="min-h-screen bg-stone-50 text-stone-900">
        {isB2B(config) && (
          <div className="bg-brand px-4 py-1.5 text-center text-xs tracking-wide text-white">
            Wholesale prices · Minimum order {config.defaultMoq} pieces per design
          </div>
        )}
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
            <Link href="/" className="text-2xl font-semibold text-brand">
              {config.theme.logoUrl ? (
                <img src={config.theme.logoUrl} alt={config.name} className="h-10" />
              ) : (
                config.name
              )}
            </Link>
            <nav className="flex gap-5 text-sm">
              {categories.map((c) => (
                <Link key={c.id} href={`/?category=${c.slug}`} className="hover:text-brand">
                  {c.name}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="border-t border-stone-200 py-8 text-center text-sm text-stone-500">
          © {new Date().getFullYear()} {config.name}
        </footer>
      </body>
    </html>
  );
}
