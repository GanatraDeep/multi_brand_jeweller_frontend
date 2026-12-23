import { formatInr, type InvoiceStatus } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { FileText, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Pager } from '../components/ListControls';
import { Badge, Card, EmptyState, PageHeader, Segmented, Skeleton, type Tone } from '../components/ui';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { useUrlPage } from '../lib/views';
import { useSession } from '../lib/session';

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: Tone }> = {
  PAID: { label: 'Paid', tone: 'good' },
  PARTIAL: { label: 'Part paid', tone: 'warn' },
  PENDING: { label: 'Pending', tone: 'bad' },
  ON_HOLD: { label: 'On hold', tone: 'neutral' },
};

const PAGE_SIZE = 25;

export function InvoicesPage() {
  const { scope } = useSession();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<InvoiceStatus | 'ALL'>('ALL');
  const [total, setTotal] = useState<number>();
  const { page, setPage, pages } = useUrlPage(total, PAGE_SIZE);
  const list = useQuery({
    queryKey: ['invoices', scope, search, status, page],
    queryFn: () =>
      api.invoices.list({
        search: search || undefined,
        status: status === 'ALL' ? undefined : status,
        page,
        pageSize: PAGE_SIZE,
      }),
    placeholderData: (prev) => prev,
  });
  useEffect(() => {
    if (list.data) setTotal(list.data.total);
  }, [list.data]);
  const items = list.data?.items ?? [];
  const due = items.reduce((s, i) => s + i.amountDue, 0);

  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="GST invoices raised from orders. Open an order and choose Create invoice to raise one."
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:w-72">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="Invoice, order or customer"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Segmented
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'All' },
            { value: 'PENDING', label: 'Pending' },
            { value: 'PARTIAL', label: 'Part paid' },
            { value: 'PAID', label: 'Paid' },
            { value: 'ON_HOLD', label: 'On hold' },
          ]}
        />
        {due > 0 && (
          <p className="text-sm text-ink-500 sm:ml-auto">
            Due on this page <span className="font-medium text-red-700">{formatInr(due)}</span>
          </p>
        )}
      </div>
      <Card className="p-0 sm:p-0">
        {list.isPending ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !items.length ? (
          <EmptyState icon={<FileText className="size-5" />} title="No invoices yet">
            Open an order and choose Create invoice. Its number, GST split and print copy are made for you.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th className="hidden md:table-cell">Brand</th>
                  <th className="hidden md:table-cell">Order</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Due</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="clickable" onClick={() => navigate(`/invoices/${i.id}`)}>
                    <td className="font-mono text-xs font-medium">{i.number}</td>
                    <td className="text-ink-500">{formatDate(i.invoiceDate)}</td>
                    <td>
                      <p className="font-medium">{i.billTo.name}</p>
                      {i.billTo.gstin && <p className="font-mono text-[11px] text-ink-400">{i.billTo.gstin}</p>}
                    </td>
                    <td className="hidden text-ink-600 md:table-cell">{i.company.name}</td>
                    <td className="hidden text-ink-500 md:table-cell">{i.sale.number}</td>
                    <td className="text-right font-medium tabular-nums">{formatInr(i.total)}</td>
                    <td className="text-right tabular-nums">
                      {i.amountDue > 0 ? <span className="text-red-700">{formatInr(i.amountDue)}</span> : '—'}
                    </td>
                    <td>
                      <Badge tone={INVOICE_STATUS[i.status].tone}>{INVOICE_STATUS[i.status].label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pager page={page} pages={pages} total={total ?? 0} onPage={setPage} />
    </>
  );
}
