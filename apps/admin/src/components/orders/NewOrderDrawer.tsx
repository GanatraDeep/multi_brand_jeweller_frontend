import { formatInr, type PaymentMethod, type SaleInput, type SourceGroup } from '@jeweller/api';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { PAYMENT_METHODS, SOURCES, titleCase } from '../../lib/format';
import { blankLine, type OrderLine, readyLines, toItems } from '../../lib/orderLines';
import { useSession } from '../../lib/session';
import { CataloguePanel } from '../CataloguePanel';
import { cx, Drawer, ErrorText, Field, Segmented, Spinner, Toggle } from '../ui';
import { AddressForm, cleanAddress, emptyAddress } from './AddressForm';
import { OrderLines } from './OrderLines';

const DIRECT = '';

/** Waits for typing to pause before asking the server again. */
function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-ink-200 pt-5">
      <h3 className="mb-3 text-sm font-semibold text-ink-900">{title}</h3>
      {children}
    </section>
  );
}

interface Draft {
  storefrontId: string;
  companyId: string;
  source: SourceGroup;
  customerName: string;
  customerPhone: string;
  lines: OrderLine[];
  discountType: 'PERCENT' | 'FIXED';
  discountValue: string;
  discountReason: string;
  couponCode: string;
  applyOffers: boolean;
  deliver: boolean;
  address: ReturnType<typeof emptyAddress>;
  shippingCharge: string;
  isCod: boolean;
  advance: string;
  advanceReceived: boolean;
  amountPaid: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

const emptyDraft = (): Draft => ({
  storefrontId: DIRECT,
  companyId: '',
  source: 'OFFLINE',
  customerName: '',
  customerPhone: '',
  lines: [blankLine()],
  discountType: 'PERCENT',
  discountValue: '',
  discountReason: '',
  couponCode: '',
  applyOffers: false,
  deliver: false,
  address: emptyAddress(),
  shippingCharge: '',
  isCod: false,
  advance: '',
  advanceReceived: true,
  amountPaid: '',
  paymentMethod: 'CASH',
  notes: '',
});

/** An order staff take: any source, line and order discounts, coupons, delivery and partial cash on delivery. */
export function NewOrderDrawer({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (s: { id: string }) => void;
}) {
  const qc = useQueryClient();
  const { companies, storefronts, scopedCompany } = useSession();
  const brandOptions = scopedCompany ? storefronts.filter((s) => s.companyId === scopedCompany.id) : storefronts;
  const [d, setD] = useState(emptyDraft);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));

  const storefront = storefronts.find((s) => s.id === d.storefrontId);
  const companyId = storefront?.companyId ?? scopedCompany?.id ?? d.companyId;
  const pricing = {
    companyId,
    storefrontId: d.storefrontId || undefined,
    orderDiscount:
      Number(d.discountValue) > 0
        ? { type: d.discountType, value: Number(d.discountValue), reason: d.discountReason.trim() || undefined }
        : undefined,
    couponCode: storefront ? d.couponCode.trim() || undefined : undefined,
    applyOffers: !!storefront && d.applyOffers,
    shippingCharge: d.deliver ? Number(d.shippingCharge || 0) : 0,
  };

  const ready = readyLines(d.lines);
  const request = useMemo(
    () => JSON.stringify({ ...pricing, customerPhone: d.customerPhone || undefined, items: toItems(ready) }),
    [d, companyId],
  );
  const keys = useMemo(() => ready.map((l) => l.key), [d.lines]);
  const asked = useDebounced(
    useMemo(() => ({ request, keys }), [request, keys]),
    300,
  );
  const quote = useQuery({
    queryKey: ['order-quote', asked.request],
    queryFn: async () => ({ keys: asked.keys, ...(await api.sales.quote(JSON.parse(asked.request))) }),
    enabled: open && !!companyId && asked.keys.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const q = ready.length ? quote.data : undefined;
  const info = useMemo(() => new Map(q?.lines.map((l, i) => [q.keys[i]!, l])), [q]);
  // The totals on screen belong to exactly what is typed.
  const settled = !!q && !quote.isFetching && asked.request === request && !quote.error;

  const total = q?.total ?? 0;
  const cod = d.deliver && d.isCod;
  const advance = cod ? Number(d.advance || 0) : 0;
  const paid = cod ? (d.advanceReceived ? advance : 0) : Number(d.amountPaid || 0);
  const couponBad = !!pricing.couponCode && !!q?.coupon && !['applied', 'not_better'].includes(q.coupon.status);
  const blocked = !settled || q.lines.some((l) => l.issue) || couponBad || Math.max(paid, advance) > total;

  const create = useMutation({
    mutationFn: () => {
      const body: SaleInput = {
        ...pricing,
        source: d.source,
        customer: d.customerName ? { name: d.customerName, phone: d.customerPhone || undefined } : undefined,
        items: toItems(ready),
        shippingAddress: d.deliver
          ? cleanAddress({ ...d.address, name: d.customerName, phone: d.customerPhone })
          : undefined,
        isCod: cod,
        advanceAmount: advance,
        amountPaid: paid,
        paymentMethod: d.paymentMethod,
        notes: d.notes || undefined,
      };
      return api.sales.create(body);
    },
    onSuccess: (s) => {
      toast.success(`Order ${s.number} created`);
      for (const key of ['sales', 'dashboard', 'stock', 'products', 'sale-summary', 'stickers'])
        void qc.invalidateQueries({ queryKey: [key] });
      setD({ ...emptyDraft(), storefrontId: d.storefrontId, companyId: d.companyId, source: d.source });
      onClose();
      onCreated(s);
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!blocked) create.mutate();
  };

  const method = (
    <Field label="Payment method">
      <select
        className="input"
        value={d.paymentMethod}
        onChange={(e) => set({ paymentMethod: e.target.value as PaymentMethod })}
      >
        {PAYMENT_METHODS.map((m) => (
          <option key={m} value={m}>
            {titleCase(m)}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      wide
      title="New order"
      subtitle="Stock is reserved the moment the order is saved."
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-500">
            Total{' '}
            <span className={cx('ml-1 font-display text-xl text-ink-950 transition', !settled && 'opacity-50')}>
              {formatInr(total)}
            </span>
            {cod && total > 0 && (
              <span className="block text-xs">{formatInr(Math.max(0, total - paid))} to collect on delivery</span>
            )}
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary max-sm:hidden" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              form="new-order"
              className="btn-gold"
              disabled={create.isPending || !companyId || blocked}
            >
              {create.isPending ? <Spinner /> : 'Create order'}
            </button>
          </div>
        </div>
      }
    >
      <form id="new-order" onSubmit={submit} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand price list" hint="Prices fill in from the brand's list; type a price to override.">
            <select className="input" value={d.storefrontId} onChange={(e) => set({ storefrontId: e.target.value })}>
              <option value={DIRECT}>Direct sale (enter prices)</option>
              {brandOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Where the order came from">
            <select className="input" value={d.source} onChange={(e) => set({ source: e.target.value as SourceGroup })}>
              {SOURCES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          {!storefront && !scopedCompany && (
            <Field label="Company" className="sm:col-span-2">
              <select
                className="input"
                required
                value={d.companyId}
                onChange={(e) => set({ companyId: e.target.value })}
              >
                <option value="">Select company…</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Customer name">
            <input
              className="input"
              placeholder={d.deliver ? '' : 'Walk-in if empty'}
              required={d.deliver}
              maxLength={80}
              value={d.customerName}
              onChange={(e) => set({ customerName: e.target.value })}
            />
          </Field>
          <Field label="Phone">
            <input
              className="input"
              inputMode="tel"
              required={d.deliver}
              maxLength={20}
              value={d.customerPhone}
              onChange={(e) => set({ customerPhone: e.target.value })}
            />
          </Field>
        </div>

        <Block title="Items">
          {!companyId && (
            <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Choose a brand or company to see prices and stock.
            </p>
          )}
          <OrderLines lines={d.lines} onChange={(lines) => set({ lines })} info={info} />
          <div className="mt-4">
            <CataloguePanel
              companyId={companyId}
              storefrontId={d.storefrontId || undefined}
              itemCount={ready.length}
              draft={() => ({
                customerName: d.customerName || undefined,
                customerPhone: d.customerPhone || undefined,
                items: ready.map((l) => ({
                  sku: l.sku,
                  quantity: Number(l.quantity),
                  price: l.price ? Number(l.price) : undefined,
                })),
              })}
            />
          </div>
        </Block>

        <Block title="Discount">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="On the whole order">
              <div className="flex gap-2">
                <input
                  className="input"
                  type="number"
                  min="0"
                  max={d.discountType === 'PERCENT' ? 100 : undefined}
                  step="0.01"
                  placeholder="0"
                  value={d.discountValue}
                  onChange={(e) => set({ discountValue: e.target.value })}
                />
                <Segmented
                  value={d.discountType}
                  onChange={(discountType) => set({ discountType })}
                  options={[
                    { value: 'PERCENT', label: '%' },
                    { value: 'FIXED', label: '₹' },
                  ]}
                />
              </div>
            </Field>
            <Field label="Reason (optional)">
              <input
                className="input"
                maxLength={120}
                placeholder="e.g. Regular buyer"
                value={d.discountReason}
                onChange={(e) => set({ discountReason: e.target.value })}
              />
            </Field>
            {storefront && (
              <>
                <Field label={`${storefront.name} coupon (optional)`}>
                  <input
                    className="input font-mono uppercase"
                    maxLength={30}
                    value={d.couponCode}
                    onChange={(e) => set({ couponCode: e.target.value })}
                  />
                  {pricing.couponCode && q?.coupon && (
                    <span className={cx('mt-1 block text-xs', couponBad ? 'text-red-600' : 'text-emerald-700')}>
                      {q.coupon.message}
                    </span>
                  )}
                </Field>
                <div className="sm:pt-7">
                  <Toggle
                    label="Apply the brand's running offers"
                    checked={d.applyOffers}
                    onChange={(applyOffers) => set({ applyOffers })}
                  />
                </div>
              </>
            )}
          </div>
        </Block>

        <Block title="Delivery and payment">
          <div className="space-y-4">
            <Toggle
              label="Send this order to the customer"
              hint="Adds an address, so its shipping sticker fills in by itself"
              checked={d.deliver}
              onChange={(deliver) => set({ deliver })}
            />
            {d.deliver && (
              <>
                <AddressForm value={d.address} onChange={(address) => set({ address })} />
                <div className="grid items-start gap-4 sm:grid-cols-2">
                  <Field label="Delivery charge (₹)">
                    <input
                      className="input"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0"
                      value={d.shippingCharge}
                      onChange={(e) => set({ shippingCharge: e.target.value })}
                    />
                  </Field>
                  <div className="sm:pt-7">
                    <Toggle
                      label="Cash on delivery"
                      hint="Take an advance now, or the full amount at the door"
                      checked={d.isCod}
                      onChange={(isCod) => set({ isCod })}
                    />
                  </div>
                </div>
              </>
            )}
            {cod ? (
              <div className="grid items-start gap-4 sm:grid-cols-3">
                <Field label="Advance (₹)" hint="Empty for full cash on delivery">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max={settled ? total : undefined}
                    step="0.01"
                    placeholder="0"
                    value={d.advance}
                    onChange={(e) => set({ advance: e.target.value })}
                  />
                </Field>
                {advance > 0 && (
                  <>
                    {method}
                    <div className="sm:pt-7">
                      <Toggle
                        label="Advance received"
                        checked={d.advanceReceived}
                        onChange={(advanceReceived) => set({ advanceReceived })}
                      />
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount received (₹)">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max={settled ? total : undefined}
                    step="0.01"
                    placeholder="0"
                    value={d.amountPaid}
                    onChange={(e) => set({ amountPaid: e.target.value })}
                  />
                </Field>
                {method}
              </div>
            )}
            <Field label="Note">
              <input className="input" value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
            </Field>
          </div>
        </Block>

        {q && (
          <dl
            className={cx('space-y-1.5 rounded-xl bg-white p-4 text-sm ring-1 ring-ink-200', !settled && 'opacity-60')}
          >
            <Sum label="Items" value={formatInr(q.subtotal)} />
            {q.lineDiscount > 0 && <Sum label="Line discounts" value={`−${formatInr(q.lineDiscount)}`} good />}
            {q.applied.map((a) => (
              <Sum
                key={a.id}
                label={a.code ? `${a.name} (${a.code})` : a.name}
                value={a.freeShipping ? 'Free delivery' : `−${formatInr(a.amount)}`}
                good
              />
            ))}
            {q.orderDiscount > 0 && <Sum label="Order discount" value={`−${formatInr(q.orderDiscount)}`} good />}
            {d.deliver && <Sum label="Delivery" value={q.shipping ? formatInr(q.shipping) : 'Free'} />}
            <div className="flex justify-between border-t border-ink-200 pt-2 font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatInr(q.total)}</dd>
            </div>
            {cod && (
              <>
                <Sum label={d.advanceReceived ? 'Advance received' : 'Advance to receive'} value={formatInr(advance)} />
                <Sum label="On delivery" value={formatInr(Math.max(0, total - advance))} />
              </>
            )}
          </dl>
        )}
        <ErrorText error={quote.error ?? create.error} />
      </form>
    </Drawer>
  );
}

function Sum({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className={cx('flex justify-between gap-4', good ? 'text-emerald-700' : 'text-ink-700')}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
