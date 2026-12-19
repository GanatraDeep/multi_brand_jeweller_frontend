import { formatInr, type PaymentMethod, type SaleSource } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { emptyLine, type Line, LineItems } from '../components/LineItems';
import { Badge, Empty, ErrorText, PAYMENT_METHODS, PageHeader, paymentTone } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

const SOURCES: SaleSource[] = ['ERP', 'PHONE', 'MANUAL', 'WEBSITE', 'DESKTOP_APP'];

/** Sale entry (stock out) for the selected company. */
export function SalesPage() {
  const { companyId } = useSession();
  const qc = useQueryClient();
  const sales = useQuery({ queryKey: ['sales', companyId], queryFn: () => api.sales.list(), enabled: !!companyId });
  const storefronts = useQuery({ queryKey: ['storefronts'], queryFn: api.storefronts.list });
  const companyStorefronts = storefronts.data?.filter((s) => s.companyId === companyId) ?? [];

  const [storefrontId, setStorefrontId] = useState('');
  const [source, setSource] = useState<SaleSource>('ERP');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['sales'] });
    void qc.invalidateQueries({ queryKey: ['stock'] });
    void qc.invalidateQueries({ queryKey: ['products'] });
  };

  const create = useMutation({
    mutationFn: () =>
      api.sales.create({
        source,
        storefrontId: storefrontId || undefined,
        customer: customerName ? { name: customerName, phone: customerPhone || undefined } : undefined,
        items: lines.map((l) => ({
          sku: l.sku.trim(),
          quantity: Number(l.quantity),
          unitPrice: l.price ? Number(l.price) : undefined,
        })),
        amountPaid: Number(amountPaid || 0),
        paymentMethod,
      }),
    onSuccess: () => {
      setCustomerName('');
      setCustomerPhone('');
      setLines([emptyLine()]);
      setAmountPaid('');
      refresh();
    },
  });

  const cancel = useMutation({ mutationFn: (id: string) => api.sales.cancel(id), onSuccess: refresh });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <>
      <PageHeader title="Sales" />
      <form onSubmit={submit} className="card mb-6 space-y-4">
        <h2 className="font-medium">New sale (removes stock)</h2>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label" htmlFor="storefront">
              Price list
            </label>
            <select
              id="storefront"
              className="input"
              value={storefrontId}
              onChange={(e) => setStorefrontId(e.target.value)}
            >
              <option value="">None (enter prices)</option>
              {companyStorefronts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} prices
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="source">
              Source
            </label>
            <select
              id="source"
              className="input"
              value={source}
              onChange={(e) => setSource(e.target.value as SaleSource)}
            >
              {SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div />
          <div>
            <label className="label" htmlFor="customer">
              Customer name
            </label>
            <input
              id="customer"
              className="input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="phone">
              Customer phone
            </label>
            <input
              id="phone"
              className="input"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </div>
          <div />
          <div>
            <label className="label" htmlFor="paid">
              Amount received (₹)
            </label>
            <input
              id="paid"
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="method">
              Payment method
            </label>
            <select
              id="method"
              className="input"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>
        <LineItems
          lines={lines}
          onChange={setLines}
          priceLabel={storefrontId ? 'Unit price (₹, blank = price list)' : 'Unit price (₹)'}
          priceRequired={!storefrontId}
        />
        <button type="submit" className="btn" disabled={create.isPending}>
          {create.isPending ? 'Saving…' : 'Save sale'}
        </button>
        <ErrorText error={create.error} />
      </form>

      <div className="card">
        <h2 className="mb-3 font-medium">Recent sales</h2>
        <ErrorText error={cancel.error} />
        {sales.data?.length === 0 ? (
          <Empty>No sales yet.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Number</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Source</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Sales person</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sales.data?.map((s) => (
                <tr key={s.id}>
                  <td>{s.number}</td>
                  <td>{new Date(s.saleDate).toLocaleDateString('en-IN')}</td>
                  <td>{s.customer?.name ?? 'Walk-in'}</td>
                  <td>{s.storefront?.name ?? s.source}</td>
                  <td>{formatInr(s.total)}</td>
                  <td>
                    <Badge tone={paymentTone(s.paymentStatus)}>{s.paymentStatus}</Badge>
                  </td>
                  <td>{s.status}</td>
                  <td>{s.salesPerson?.name ?? '-'}</td>
                  <td>
                    {s.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        className="text-sm text-red-700"
                        disabled={cancel.isPending}
                        onClick={() => cancel.mutate(s.id)}
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
