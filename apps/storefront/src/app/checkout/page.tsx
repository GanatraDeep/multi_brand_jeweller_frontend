import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PrivateGate } from '@/components/private/PrivateGate';
import { getCustomerApi, getStoreConfig, isLocked, isPrivate } from '@/lib/store';
import { CheckoutForm, type Prefill } from './CheckoutForm';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

export default async function CheckoutPage() {
  const config = await getStoreConfig();
  if (!config) return null;
  if (isLocked(config)) return <PrivateGate config={config} next="/checkout" />;
  if (!config.checkout.enabled) redirect('/shop');
  const { signedIn, api } = await getCustomerApi();
  let prefill: Prefill | null = null;
  if (isPrivate(config)) {
    const { customer } = await api.store.access();
    if (customer) {
      prefill = {
        name: customer.name,
        email: customer.email ?? '',
        phone: customer.phone ?? '',
        businessName: customer.businessName ?? '',
      };
    }
  } else if (signedIn) {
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
      <h1 className="mb-8 font-display text-4xl font-light">
        {isPrivate(config) ? 'Send your order request' : 'Checkout'}
      </h1>
      <CheckoutForm
        checkout={config.checkout}
        brand={config.name}
        color={config.theme.colors.primary}
        prefill={prefill}
        requestOnly={isPrivate(config)}
      />
    </div>
  );
}
