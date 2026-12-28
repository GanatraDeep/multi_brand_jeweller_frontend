import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCustomerApi, getStoreConfig } from '@/lib/store';
import { CheckoutForm, type Prefill } from './CheckoutForm';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

export default async function CheckoutPage() {
  const config = await getStoreConfig();
  if (!config) return null;
  if (!config.checkout.enabled) redirect('/shop');
  const { signedIn, api } = await getCustomerApi();
  let prefill: Prefill | null = null;
  if (signedIn) {
    const account = await api.store.account().catch(() => null);
    if (account) {
      prefill = {
        name: account.customer.name,
        email: account.customer.email ?? '',
        phone: account.customer.phone ?? '',
      };
    }
  }
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="mb-8 font-display text-4xl font-light">Checkout</h1>
      <CheckoutForm
        checkout={config.checkout}
        brand={config.name}
        color={config.theme.colors.primary}
        prefill={prefill}
      />
    </div>
  );
}
