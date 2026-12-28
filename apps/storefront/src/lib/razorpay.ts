'use client';

/** Loads Razorpay Checkout and opens it; resolves with the signed result or null when closed. */
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function load() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
    document.body.appendChild(s);
  });
}

export interface RazorpayResult {
  orderId: string;
  paymentId: string;
  signature: string;
}

export async function payWithRazorpay(opts: {
  keyId: string;
  orderId: string;
  amount?: number;
  name: string;
  description: string;
  color: string;
  prefill?: { name?: string; email?: string; contact?: string };
}): Promise<RazorpayResult | null> {
  await load();
  return new Promise((resolve) => {
    const rzp = new window.Razorpay!({
      key: opts.keyId,
      order_id: opts.orderId,
      amount: opts.amount,
      currency: 'INR',
      name: opts.name,
      description: opts.description,
      prefill: opts.prefill,
      theme: { color: opts.color },
      handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
        resolve({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    });
    rzp.open();
  });
}
