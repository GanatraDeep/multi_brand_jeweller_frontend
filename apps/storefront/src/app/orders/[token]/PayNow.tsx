'use client';

import type { StoreOrder } from '@jeweller/api';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { payWithRazorpay } from '@/lib/razorpay';
import { inr, storeFetch } from '@/lib/storeClient';

/** Pays an unpaid online order (e.g. after the payment window was closed). */
export function PayNow({ order, brand, color }: { order: StoreOrder; brand: string; color: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rzp = order.pay.razorpay;
  if (!rzp?.keyId || !rzp.orderId) return null;
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="btn-store h-14 w-full disabled:opacity-50"
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const r = await payWithRazorpay({
              keyId: rzp.keyId!,
              orderId: rzp.orderId!,
              name: brand,
              description: `Order ${order.number}`,
              color,
              prefill: {
                name: order.contact?.name,
                email: order.contact?.email ?? undefined,
                contact: order.contact?.phone ?? undefined,
              },
            });
            if (r) await storeFetch(`orders/${order.token}/razorpay`, { body: r });
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Opening payment…' : `Pay ${inr(order.payNow)} now`}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
