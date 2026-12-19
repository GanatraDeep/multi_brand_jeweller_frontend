import { formatInr, type PaymentMethod } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { emptyLine, type Line, LineItems } from '../components/LineItems';
import { Badge, Empty, ErrorText, PAYMENT_METHODS, PageHeader, paymentTone } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

/** Purchase entry (stock in) for the selected company. */
export function PurchasesPage() {
  const { companyId } = useSession();
  const qc = useQueryClient();
  const purchases = useQuery({
    queryKey: ['purchases', companyId],
    queryFn: () => api.purchases.list(),
    enabled: !!companyId,
  });

  const [supplierName, setSupplierName] = useState('');
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');

  const total = lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.price || 0), 0);

  const create = useMutation({
    mutationFn: () =>
      api.purchases.create({
        supplierName: supplierName || undefined,
        items: lines.map((l) => ({ sku: l.sku.trim(), quantity: Number(l.quantity), unitCost: Number(l.price) })),
        amountPaid: Number(amountPaid || 0),
        paymentMethod,
        notes: notes || undefined,
      }),
    onSuccess: () => {
      setSupplierName('');
      setLines([emptyLine()]);
      setAmountPaid('');
      setNotes('');
      void qc.invalidateQueries({ queryKey: ['purchases'] });
      void qc.invalidateQueries({ queryKey: ['stock'] });
      void qc.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <>
      <PageHeader title="Purchases" />
      <form onSubmit={submit} className="card mb-6 space-y-4">
        <h2 className="font-medium">New purchase (adds stock)</h2>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label" htmlFor="supplier">
              Supplier
            </label>
            <input
              id="supplier"
              className="input"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="paid">
              Amount paid (₹) · total {formatInr(total)}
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
        <LineItems lines={lines} onChange={setLines} priceLabel="Unit cost (₹)" priceRequired />
        <div>
          <label className="label" htmlFor="notes">
            Notes
          </label>
          <input id="notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <button type="submit" className="btn" disabled={create.isPending}>
          {create.isPending ? 'Saving…' : 'Save purchase'}
        </button>
        <ErrorText error={create.error} />
      </form>

      <div className="card">
        <h2 className="mb-3 font-medium">Recent purchases</h2>
        {purchases.data?.length === 0 ? (
          <Empty>No purchases yet.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Number</th>
                <th>Date</th>
                <th>Supplier</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Status</th>
                <th>Entered by</th>
              </tr>
            </thead>
            <tbody>
              {purchases.data?.map((p) => (
                <tr key={p.id}>
                  <td>{p.number}</td>
                  <td>{new Date(p.purchaseDate).toLocaleDateString('en-IN')}</td>
                  <td>{p.supplier?.name ?? '-'}</td>
                  <td>{formatInr(p.total)}</td>
                  <td>{formatInr(p.amountPaid)}</td>
                  <td>
                    <Badge tone={paymentTone(p.paymentStatus)}>{p.paymentStatus}</Badge>
                  </td>
                  <td>{p.createdBy.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
