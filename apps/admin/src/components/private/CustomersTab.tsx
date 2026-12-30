import type { AccessStatus, StoreAccess } from '@jeweller/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api';
import { initials } from '../../lib/format';
import { LoadingRows, StatusBadge } from '../affiliates/shared';
import { Pager } from '../ListControls';
import { Card, Drawer, EmptyState, ErrorText, Field, Segmented, Spinner } from '../ui';
import { ACCESS_STATUS, newPeriod, PeriodField, periodEnd, useChange, useNote, when } from './shared';

const SIZE = 25;

/** People who asked to see the products on the website, and those who may. */
export function CustomersTab({ storefrontId, waiting }: { storefrontId: string; waiting: number }) {
  const [status, setStatus] = useState<AccessStatus | ''>(waiting ? 'PENDING' : '');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['private-stores', 'customers', storefrontId, status, search, page],
    queryFn: () =>
      api.privateStores.customers(storefrontId, {
        status: status || undefined,
        temporary: false,
        search: search || undefined,
        page,
        pageSize: SIZE,
      }),
    placeholderData: keepPreviousData,
  });
  const items = q.data?.items ?? [];
  const open = items.find((a) => a.id === openId);

  return (
    <>
      <Card className="p-0! sm:p-0!">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <div className="max-w-full overflow-x-auto whitespace-nowrap">
            <Segmented<AccessStatus | ''>
              value={status}
              onChange={(s) => {
                setStatus(s);
                setPage(1);
              }}
              options={[
                { value: 'PENDING', label: 'Waiting' },
                { value: 'APPROVED', label: 'Has access' },
                { value: 'ENDED', label: 'Time over' },
                { value: 'REJECTED', label: 'Rejected' },
                { value: 'REVOKED', label: 'Removed' },
                { value: '', label: 'All' },
              ]}
            />
          </div>
          <div className="relative ml-auto w-full sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="Name, business, email or phone"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        <ErrorText error={q.error} />
        {q.isPending ? (
          <LoadingRows />
        ) : !items.length ? (
          <EmptyState icon={<UserCheck className="size-5" />} title="Nobody here">
            People who ask for access on the website show up here.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Business</th>
                  <th>Asked</th>
                  <th>Status</th>
                  <th>Works until</th>
                  <th>Last seen</th>
                  <th className="text-right">Orders</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id} className="clickable" onClick={() => setOpenId(a.id)}>
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-50 text-xs font-semibold text-gold-700">
                          {initials(a.customer.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium whitespace-nowrap">{a.customer.name}</span>
                          <span className="text-xs text-ink-400">{a.customer.email ?? a.customer.phone}</span>
                        </span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      {a.businessName ?? '–'}
                      {a.city && <span className="block text-xs text-ink-400">{a.city}</span>}
                    </td>
                    <td className="whitespace-nowrap text-ink-500">{when(a.requestedAt)}</td>
                    <td>
                      <StatusBadge of={ACCESS_STATUS} value={a.status} />
                    </td>
                    <td className="whitespace-nowrap text-ink-500">
                      {a.expiresAt ? when(a.expiresAt) : a.status === 'APPROVED' ? 'You remove it' : '–'}
                    </td>
                    <td className="whitespace-nowrap text-ink-500">{a.lastSeenAt ? when(a.lastSeenAt) : '–'}</td>
                    <td className="text-right tabular-nums">{a.orders}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pager page={page} pages={Math.ceil((q.data?.total ?? 0) / SIZE)} total={q.data?.total ?? 0} onPage={setPage} />
      {open && <CustomerDrawer key={open.id} storefrontId={storefrontId} a={open} onClose={() => setOpenId(null)} />}
    </>
  );
}

function CustomerDrawer({ storefrontId, a, onClose }: { storefrontId: string; a: StoreAccess; onClose: () => void }) {
  const [period, setPeriod] = useState(newPeriod('forever'));
  const [rejecting, setRejecting] = useState(false);
  const { note, setNote, value } = useNote();
  const has = a.status === 'APPROVED';
  const approve = useChange(
    () => api.privateStores.approve(storefrontId, a.id, periodEnd(period)),
    has ? 'Saved' : `${a.customer.name} can see the products now`,
    onClose,
  );
  const reject = useChange(() => api.privateStores.reject(storefrontId, a.id, value), 'Request rejected', onClose);
  const revoke = useChange(() => api.privateStores.revoke(storefrontId, a.id), 'Access removed', onClose);
  const busy = approve.isPending || reject.isPending || revoke.isPending;
  const rows: [string, string | null][] = [
    ['Phone', a.customer.phone],
    ['Email', a.customer.email],
    ['Business', a.businessName],
    ['City', a.city],
    ['GSTIN', a.customer.gstin],
    ['Asked', when(a.requestedAt)],
    ['Decided', a.decidedAt && `${when(a.decidedAt)} by ${a.decidedBy}`],
    ['Works until', a.expiresAt && when(a.expiresAt)],
    ['Reason given', a.note],
  ];

  return (
    <Drawer
      open
      onClose={onClose}
      title={a.customer.name}
      subtitle={<StatusBadge of={ACCESS_STATUS} value={a.status} />}
    >
      <div className="space-y-6">
        <Card>
          <dl className="space-y-2.5 text-sm">
            {rows
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6">
                  <dt className="shrink-0 text-ink-500">{k}</dt>
                  <dd className="min-w-0 text-right font-medium break-words">{v}</dd>
                </div>
              ))}
          </dl>
          {a.message && <p className="mt-4 rounded-xl bg-ink-50 p-3 text-sm whitespace-pre-line">{a.message}</p>}
          <Link
            to={`/customers?open=${a.customer.id}`}
            className="mt-4 inline-block text-sm font-medium text-gold-700 hover:underline"
          >
            Orders and dues of this customer
          </Link>
        </Card>
        {rejecting ? (
          <Card title="Reject this request">
            <Field label="Reason (optional)" hint="The customer sees this.">
              <textarea
                className="input h-auto py-2"
                rows={3}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-danger" disabled={busy} onClick={() => reject.mutate(undefined)}>
                {reject.isPending && <Spinner />} Reject
              </button>
              <button type="button" className="btn-ghost" onClick={() => setRejecting(false)}>
                Back
              </button>
            </div>
          </Card>
        ) : (
          <Card title={has ? 'Change how long it works' : 'Let them see the products'}>
            <PeriodField value={period} onChange={setPeriod} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-gold" disabled={busy} onClick={() => approve.mutate(undefined)}>
                {approve.isPending && <Spinner />} {has ? 'Save' : 'Approve'}
              </button>
              {a.status === 'PENDING' && (
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => setRejecting(true)}>
                  Reject
                </button>
              )}
              {has && (
                <button type="button" className="btn-danger" disabled={busy} onClick={() => revoke.mutate(undefined)}>
                  {revoke.isPending && <Spinner />} Remove access
                </button>
              )}
            </div>
          </Card>
        )}
        <ErrorText error={approve.error ?? reject.error ?? revoke.error} />
      </div>
    </Drawer>
  );
}
