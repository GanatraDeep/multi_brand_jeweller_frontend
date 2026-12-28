import { formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { Phone, Search, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import { Badge, Card, cx, Drawer, EmptyState, PageHeader, Skeleton } from '../components/ui';
import { ALL, api } from '../lib/api';
import { formatDate, paymentTone, statusTone, titleCase } from '../lib/format';
import { useSession } from '../lib/session';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function CustomersPage() {
  const { scope, scopedCompany } = useSession();
  const [search, setSearch] = useState('');
  const [owing, setOwing] = useState(false);
  // Other pages link to one customer with ?open=<id>.
  const [openId, setOpenId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('open'));
  const customers = useQuery({
    queryKey: ['customers', scope, search, owing],
    queryFn: () => api.customers.list({ search: search || undefined, owing: owing || undefined, pageSize: 200 }),
  });
  const items = customers.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle={`Everyone who bought from ${scopedCompany?.name ?? 'any brand'}, with what they still owe.`}
      />
      <div className="mb-4 grid grid-cols-2 gap-4">
        <Card>
          <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">Customers</p>
          <p className="mt-2 font-display text-2xl tabular-nums sm:text-3xl">
            {customers.data?.summary.customers ?? '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">Outstanding</p>
          <p className="mt-2 font-display text-2xl tabular-nums text-red-600 sm:text-3xl">
            {customers.data ? formatInr(customers.data.summary.due) : '—'}
          </p>
        </Card>
      </div>
      <Card className="p-0 sm:p-0">
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="relative sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="Name, phone or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              className="size-4 accent-gold-500"
              checked={owing}
              onChange={(e) => setOwing(e.target.checked)}
            />
            Only customers who owe money
          </label>
        </div>
        {customers.isPending ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !items.length ? (
          <EmptyState icon={<Users className="size-5" />} title="No customers here">
            Customers are added automatically when you create an order with a name.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer</th>
                  {scope === ALL && <th>Company</th>}
                  <th className="text-right">Orders</th>
                  <th className="text-right">Bought</th>
                  <th className="text-right">Owes</th>
                  <th>Last order</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id} className="clickable" onClick={() => setOpenId(c.id)}>
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="flex size-9 items-center justify-center rounded-full bg-gold-50 text-xs font-semibold text-gold-700">
                          {initials(c.name)}
                        </span>
                        <span>
                          <span className="block font-medium">{c.name}</span>
                          {c.phone && <span className="text-xs text-ink-400">{c.phone}</span>}
                        </span>
                      </span>
                    </td>
                    {scope === ALL && <td className="text-ink-500">{c.company.name}</td>}
                    <td className="text-right tabular-nums">{c.orders}</td>
                    <td className="text-right tabular-nums">{formatInr(c.spent)}</td>
                    <td
                      className={cx('text-right font-medium tabular-nums', c.due > 0 ? 'text-red-600' : 'text-ink-400')}
                    >
                      {c.due > 0 ? formatInr(c.due) : '—'}
                    </td>
                    <td className="text-ink-500">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <CustomerDrawer id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function CustomerDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const customer = useQuery({ queryKey: ['customer', id], queryFn: () => api.customers.get(id!), enabled: !!id });
  const c = customer.data;
  const live = c?.sales.filter((s) => s.status !== 'CANCELLED') ?? [];
  const spent = live.reduce((s, o) => s + Number(o.total), 0);
  const due = live.reduce((s, o) => s + Number(o.total) - Number(o.amountPaid), 0);
  return (
    <Drawer open={!!id} onClose={onClose} title={c?.name ?? 'Customer'} subtitle={c?.company.name}>
      {!c ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-3 text-sm">
            {c.phone && (
              <a href={`tel:${c.phone}`} className="btn-secondary h-9">
                <Phone className="size-4" /> {c.phone}
              </a>
            )}
            {c.phone && (
              <a
                href={`https://wa.me/${c.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary h-9"
              >
                WhatsApp
              </a>
            )}
            {!c.phone && (
              <span className="flex items-center gap-2 text-ink-400">
                <UserRound className="size-4" /> No phone saved
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Orders</p>
              <p className="mt-1 font-display text-xl">{live.length}</p>
            </div>
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Bought</p>
              <p className="mt-1 font-display text-xl">{formatInr(spent)}</p>
            </div>
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Owes</p>
              <p className={cx('mt-1 font-display text-xl', due > 0 ? 'text-red-600' : 'text-emerald-600')}>
                {formatInr(due)}
              </p>
            </div>
          </div>
          <div>
            <p className="label">Orders</p>
            <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100">
              {c.sales.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium">{s.number}</p>
                    <p className="text-xs text-ink-400">
                      {formatDate(s.saleDate)} · {s.storefront?.name ?? 'Direct'}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="font-medium tabular-nums">{formatInr(s.total)}</span>
                    <span className="flex gap-1">
                      <Badge tone={statusTone(s.status)}>{titleCase(s.status)}</Badge>
                      <Badge tone={paymentTone(s.paymentStatus)}>{titleCase(s.paymentStatus)}</Badge>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Drawer>
  );
}
