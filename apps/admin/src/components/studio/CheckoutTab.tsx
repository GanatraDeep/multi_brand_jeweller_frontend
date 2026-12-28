import type { CheckoutSettings, CodAdvanceType, CheckoutSettingsInput, Storefront } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CreditCard, Landmark, Save, Smartphone, Truck } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { API_BASE, api } from '../../lib/api';
import { Card, ErrorText, Field, PasswordInput, Skeleton, Spinner } from '../ui';
import { Area, NumberField, Switch, Text } from './fields';

function Method({
  icon,
  title,
  note,
  on,
  onToggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  note: string;
  on: boolean;
  onToggle: (v: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-start gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-700">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-medium text-ink-900">{title}</h3>
              <p className="text-sm text-ink-500">{note}</p>
            </div>
            <Switch label={on ? 'On' : 'Off'} checked={on} onChange={onToggle} />
          </div>
          {on && children && <div className="mt-5 space-y-4">{children}</div>}
        </div>
      </div>
    </Card>
  );
}

/** How this brand's website takes orders: delivery charges and payment methods. */
export function CheckoutTab({ storefront, canEdit }: { storefront: Storefront; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['studio-checkout', storefront.id],
    queryFn: () => api.storefronts.checkout(storefront.id),
  });
  const [d, setD] = useState<CheckoutSettings | null>(null);
  const [secrets, setSecrets] = useState({ keySecret: '', webhookSecret: '' });
  useEffect(() => {
    if (q.data) setD(structuredClone(q.data));
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => {
      const { keySecretSet: _a, webhookSecretSet: _b, ...rzp } = d!.razorpay;
      const body: CheckoutSettingsInput = {
        ...d!,
        razorpay: {
          ...rzp,
          ...(secrets.keySecret && { keySecret: secrets.keySecret }),
          ...(secrets.webhookSecret && { webhookSecret: secrets.webhookSecret }),
        },
      };
      return api.storefronts.saveCheckout(storefront.id, body);
    },
    onSuccess: (saved) => {
      qc.setQueryData(['studio-checkout', storefront.id], saved);
      void qc.invalidateQueries({ queryKey: ['storefronts'] });
      setSecrets({ keySecret: '', webhookSecret: '' });
      toast.success('Checkout settings saved. They are live now.');
    },
  });

  if (!d) return <Skeleton className="h-96 w-full" />;
  const dirty = JSON.stringify(d) !== JSON.stringify(q.data) || !!secrets.keySecret || !!secrets.webhookSecret;
  const set = (patch: Partial<CheckoutSettings>) => setD({ ...d, ...patch });
  const none = !d.cod.enabled && !d.upi.enabled && !d.bank.enabled && !d.razorpay.enabled;
  const webhook = `${API_BASE}/store/razorpay/webhook/${storefront.slug}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-ink-500">
          Orders placed on the website land in Orders like any other sale, take stock out and email the customer.
        </p>
        {canEdit && (
          <button type="button" className="btn-gold" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Spinner /> : <Save className="size-4" />} {dirty ? 'Save checkout' : 'Saved'}
          </button>
        )}
      </div>
      <ErrorText error={q.error ?? save.error} />

      <Card title="Online orders">
        <div className="space-y-4">
          <Switch
            label="Take orders on the website"
            hint="Turn off to show products with a WhatsApp enquiry button only"
            checked={d.enabled}
            onChange={(enabled) => set({ enabled })}
          />
          {d.enabled && none && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Turn on at least one payment method below.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              label="Minimum order (₹)"
              hint="Optional"
              min={0}
              value={d.minOrder ?? undefined}
              onChange={(v) => set({ minOrder: v ?? null })}
            />
          </div>
          <Area
            label="Note on the order page"
            hint="e.g. We confirm every order on WhatsApp before dispatch."
            rows={2}
            max={400}
            value={d.orderNote}
            onChange={(orderNote) => set({ orderNote: orderNote ?? '' })}
          />
        </div>
      </Card>

      <Card title="Cancellations">
        <div className="space-y-4">
          <Switch
            label="Shoppers can cancel their own order"
            hint="A Cancel order button on the order page, with a reason. The stock goes back and you see the reason on the order."
            checked={d.selfCancel.enabled}
            onChange={(enabled) => set({ selfCancel: { ...d.selfCancel, enabled } })}
          />
          {d.selfCancel.enabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Allowed until the order is">
                <select
                  className="input"
                  value={d.selfCancel.until}
                  onChange={(e) =>
                    set({
                      selfCancel: { ...d.selfCancel, until: e.target.value as CheckoutSettings['selfCancel']['until'] },
                    })
                  }
                >
                  <option value="CREATED">Placed (before you start processing)</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="VERIFIED">Verified (before packing)</option>
                </select>
              </Field>
              <div className="pt-6">
                <Switch
                  label="Also paid orders"
                  hint="You refund the payment by hand"
                  checked={d.selfCancel.paid}
                  onChange={(paid) => set({ selfCancel: { ...d.selfCancel, paid } })}
                />
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card title="Delivery">
        <div className="flex items-start gap-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-700">
            <Truck className="size-4" />
          </span>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <NumberField
              label="Delivery charge (₹)"
              min={0}
              value={d.shipping.flatFee}
              onChange={(flatFee) => set({ shipping: { ...d.shipping, flatFee: flatFee ?? 0 } })}
            />
            <NumberField
              label="Free delivery above (₹)"
              hint="Optional"
              min={0}
              value={d.shipping.freeAbove ?? undefined}
              onChange={(v) => set({ shipping: { ...d.shipping, freeAbove: v ?? null } })}
            />
            <Text
              className="sm:col-span-2"
              label="Delivery note"
              placeholder="Delivered in 3 to 6 working days across India"
              value={d.shipping.note}
              onChange={(note) => set({ shipping: { ...d.shipping, note: note ?? '' } })}
            />
          </div>
        </div>
      </Card>

      <h2 className="pt-2 font-display text-xl text-ink-900">Payment methods</h2>

      <Method
        icon={<CreditCard className="size-4" />}
        title="Razorpay (UPI apps, cards, net banking)"
        note="Customers pay online and the order is marked paid by itself."
        on={d.razorpay.enabled}
        onToggle={(enabled) => set({ razorpay: { ...d.razorpay, enabled } })}
      >
        <p className="text-sm text-ink-500">
          Find the keys in the Razorpay Dashboard under Account &amp; Settings → API Keys. Use test keys first, then
          live keys.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text
            label="Key id"
            placeholder="rzp_live_…"
            value={d.razorpay.keyId}
            onChange={(keyId) => set({ razorpay: { ...d.razorpay, keyId: keyId ?? '' } })}
            max={60}
          />
          <Field label="Key secret" hint={d.razorpay.keySecretSet ? 'Saved. Leave empty to keep it.' : 'Required'}>
            <PasswordInput
              className="input"
              autoComplete="off"
              value={secrets.keySecret}
              placeholder={d.razorpay.keySecretSet ? '••••••••' : ''}
              onChange={(e) => setSecrets({ ...secrets, keySecret: e.target.value })}
            />
          </Field>
        </div>
        <div className="rounded-xl bg-ink-50 p-3 text-sm">
          <p className="font-medium text-ink-800">Webhook (recommended)</p>
          <p className="mt-1 text-ink-500">
            In Razorpay, add a webhook for <strong>payment.captured</strong> with this address and a secret of your
            choice. It marks orders paid even if the customer closes the page too early.
          </p>
          <p className="mt-2 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs text-ink-700 ring-1 ring-ink-200">
            {webhook}
          </p>
          <Field
            className="mt-3"
            label="Webhook secret"
            hint={
              d.razorpay.webhookSecretSet ? 'Saved. Leave empty to keep it.' : 'The same secret you typed in Razorpay'
            }
          >
            <PasswordInput
              className="input"
              autoComplete="off"
              value={secrets.webhookSecret}
              placeholder={d.razorpay.webhookSecretSet ? '••••••••' : ''}
              onChange={(e) => setSecrets({ ...secrets, webhookSecret: e.target.value })}
            />
          </Field>
        </div>
      </Method>

      <Method
        icon={<Smartphone className="size-4" />}
        title="UPI transfer"
        note="The order page shows a QR code and your UPI id. You mark the order paid when the money arrives."
        on={d.upi.enabled}
        onToggle={(enabled) => set({ upi: { ...d.upi, enabled } })}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Text
            label="UPI id"
            placeholder="shop@okhdfcbank"
            value={d.upi.vpa}
            onChange={(vpa) => set({ upi: { ...d.upi, vpa: vpa ?? '' } })}
            max={100}
          />
          <Text
            label="Name shown in the UPI app"
            value={d.upi.payeeName}
            placeholder={storefront.name}
            onChange={(payeeName) => set({ upi: { ...d.upi, payeeName: payeeName ?? '' } })}
            max={80}
          />
        </div>
      </Method>

      <Method
        icon={<Landmark className="size-4" />}
        title="Bank transfer"
        note="Your account details are shown after the order is placed."
        on={d.bank.enabled}
        onToggle={(enabled) => set({ bank: { ...d.bank, enabled } })}
      >
        <Area
          label="Account details"
          rows={4}
          max={600}
          value={d.bank.details}
          hint="Account name, number, IFSC and bank"
          onChange={(details) => set({ bank: { ...d.bank, details: details ?? '' } })}
        />
      </Method>

      <Method
        icon={<Banknote className="size-4" />}
        title="Cash on delivery"
        note="The customer pays the courier. Record the payment when it reaches you."
        on={d.cod.enabled}
        onToggle={(enabled) => set({ cod: { ...d.cod, enabled } })}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Extra charge for COD (₹)"
            min={0}
            value={d.cod.fee}
            onChange={(fee) => set({ cod: { ...d.cod, fee: fee ?? 0 } })}
          />
          <NumberField
            label="Only for orders up to (₹)"
            hint="Optional"
            min={0}
            value={d.cod.maxOrder ?? undefined}
            onChange={(v) => set({ cod: { ...d.cod, maxOrder: v ?? null } })}
          />
          <Field label="Advance before dispatch (partial COD)" hint="The rest is collected on delivery">
            <select
              className="input"
              value={d.cod.advanceType}
              onChange={(e) =>
                set({
                  cod: {
                    ...d.cod,
                    advanceType: e.target.value as CodAdvanceType,
                    advanceValue: e.target.value === 'PERCENT' ? 20 : e.target.value === 'FIXED' ? 100 : 0,
                  },
                })
              }
            >
              <option value="NONE">No advance, full amount on delivery</option>
              <option value="PERCENT">A percentage of the order</option>
              <option value="FIXED">A fixed amount</option>
            </select>
          </Field>
          {d.cod.advanceType !== 'NONE' && (
            <NumberField
              label={d.cod.advanceType === 'PERCENT' ? 'Advance (%)' : 'Advance (₹)'}
              min={1}
              value={d.cod.advanceValue}
              onChange={(v) => set({ cod: { ...d.cod, advanceValue: v ?? 0 } })}
            />
          )}
        </div>
        {d.cod.advanceType !== 'NONE' && !d.razorpay.enabled && !d.upi.enabled && !d.bank.enabled && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Turn on Razorpay, UPI or bank transfer too, so buyers can pay the advance. Until then cash on delivery is
            not offered.
          </p>
        )}
      </Method>
    </div>
  );
}
