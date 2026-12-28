import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAffiliate, getStoreConfig } from '@/lib/store';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Affiliate sign in', robots: { index: false } };

export default async function AffiliateLoginPage() {
  const config = await getStoreConfig();
  if (!config) return null;
  if (await getAffiliate()) redirect('/affiliate');
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
      <h1 className="font-display text-4xl font-light">Affiliate sign in</h1>
      <p className="mt-2 mb-8 opacity-70">See your links, orders and earnings with {config.name}.</p>
      <LoginForm />
      {config.affiliates?.open && (
        <p className="mt-6 text-center text-sm opacity-80">
          New here?{' '}
          <Link href="/affiliates#join" className="underline">
            Join the program
          </Link>
        </p>
      )}
    </div>
  );
}
