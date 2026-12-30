import { formatInr, type OrderRequestDetail, type OrderRequestStatus } from '@jeweller/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api';
import { LoadingRows, StatusBadge } from '../affiliates/shared';
import { Pager } from '../ListControls';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, Segmented, Skeleton, Spinner, Thumb } from '../ui';
import { REQUEST_STATUS, useChange, useNote, when } from './shared';

const SIZE = 25;
const designs = (n: number) => `${n} ${n === 1 ? 'design' : 'designs'}`;

/** Bags customers sent for approval. */
export function OrderRequestsTab({ storefrontId, canDecide }: { storefrontId: string; canDecide: boolean }) {
  const [status, setStatus] = useState<OrderRequestStatus | ''>('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['private-stores', 'orders', storefrontId, status, search, page],
    queryFn: () =>
      api.privateStores.orders(storefrontId, {
        status: status || undefined,
        search: search || undefined,
        page,
        pageSize: SIZE,
      }),
    placeholderData: keepPreviousData,
  });
  const items = q.data?.items ?? [];
  return (
    <>
      <Card className="p-0! sm:p-0!">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Segmented<OrderRequestStatus | ''>
            value={status}
            onChange={(s) => {
              setStatus(s);
              setPage(1);
            }}
            options={[
              { value: 'PENDING', label: 'Waiting' },
              { value: 'ACCEPTED', label: 'Accepted' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: '', label: 'All' },
            ]}
          />
          <div className="relative ml-auto w-full sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="Number, name or phone"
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
          <EmptyState icon={<ShoppingBag className="size-5" />} title="No order requests here">
            When a customer sends their bag, it waits here until you accept or reject it.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Customer</th>
                  <th>Sent</th>
                  <th className="text-right">Pieces</th>
                  <th className="text-right">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="clickable" onClick={() => setOpenId(r.id)}>
                    <td className="font-medium whitespace-nowrap">{r.number}</td>
                    <td>
                      <span className="block font-medium whitespace-nowrap">{r.contact.name}</span>
                      <span className="text-xs text-ink-400">{r.contact.phone}</span>
                    </td>
                    <td className="whitespace-nowrap text-ink-500">{when(r.createdAt)}</td>
                    <td className="text-right whitespace-nowrap tabular-nums">
                      {r.pieces} <span className="text-xs text-ink-400">of {designs(r.designs)}</span>
                    </td>
                    <td className="text-right font-medium tabular-nums">{formatInr(r.total)}</td>
                    <td>
                      <StatusBadge of={REQUEST_STATUS} value={r.status} />
                      {r.sale && <span className="ml-2 text-xs text-ink-500">{r.sale.number}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pager page={page} pages={Math.ceil((q.data?.total ?? 0) / SIZE)} total={q.data?.total ?? 0} onPage={setPage} />
      {openId && (
        <RequestDrawer
          key={openId}
          storefrontId={storefrontId}
          id={openId}
          canDecide={canDecide}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

function RequestDrawer({
  storefrontId,
  id,
  canDecide,
  onClose,
}: {
  storefrontId: string;
  id: string;
  canDecide: boolean;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['private-stores', 'order', storefrontId, id],
    queryFn: () => api.privateStores.order(storefrontId, id),
  });
  const r = q.data;
  return (
    <Drawer
      open
      wide
      onClose={onClose}
      title={r ? `${r.number} · ${r.contact.name}` : 'Order request'}
      subtitle={r && `Sent ${when(r.createdAt)}`}
    >
      <ErrorText error={q.error} />
      {r ? (
        <Request r={r} storefrontId={storefrontId} canDecide={canDecide} />
      ) : (
        !q.error && <Skeleton className="h-96" />
      )}
    </Drawer>
  );
}

function Request({ r, storefrontId, canDecide }: { r: OrderRequestDetail; storefrontId: string; canDecide: boolean }) {
  /** Quantities the brand changed, by SKU. */
  const [changed, setChanged] = useState<Record<string, number>>({});
  const { note, setNote, value: reply } = useNote();
  const open = r.status === 'PENDING' && canDecide;
  const lines = r.lines.map((l) => {
    const quantity = changed[l.sku] ?? l.quantity;
    const discount = (l.discount * quantity) / l.quantity;
    return { ...l, now: quantity, total: Math.round((quantity * l.unitPrice - discount) * 100) / 100 };
  });
  const total = lines.reduce((s, l) => s + l.total, 0) + r.shippingTotal;
  const short = lines.filter((l) => r.status === 'PENDING' && l.stock !== null && l.now > l.stock);
  const accept = useChange(
    () =>
      api.privateStores.accept(storefrontId, r.id, {
        items: Object.entries(changed).map(([sku, quantity]) => ({ sku, quantity })),
        reply,
      }),
    (x) => `Accepted. It is order ${x.sale?.number} now.`,
  );
  const decline = useChange(() => api.privateStores.decline(storefrontId, r.id, reply), 'Request rejected');
  const busy = accept.isPending || decline.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge of={REQUEST_STATUS} value={r.status} />
        {r.link && <Badge tone="info">Through the link for {r.link.label}</Badge>}
        {r.decidedAt && (
          <span className="text-ink-500">
            {when(r.decidedAt)} by {r.decidedBy}
          </span>
        )}
      </div>
      {r.sale && (
        <Link
          to={`/orders?open=${r.sale.id}`}
          className="block rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
        >
          Open order {r.sale.number}
        </Link>
      )}
      <Card>
        <p className="font-medium">
          {r.contact.name}
          {r.contact.businessName && <span className="text-ink-500"> · {r.contact.businessName}</span>}
        </p>
        <p className="mt-1 text-sm text-ink-500">{[r.contact.phone, r.contact.email].filter(Boolean).join(' · ')}</p>
        <p className="mt-1 text-sm text-ink-500">{r.addressText}</p>
        {r.note && <p className="mt-3 rounded-xl bg-ink-50 p-3 text-sm whitespace-pre-line">{r.note}</p>}
      </Card>

      <Card title={designs(r.lines.length)}>
        <ul className="divide-y divide-ink-100">
          {lines.map((l) => (
            <li key={l.sku} className="flex flex-wrap items-center gap-3 py-3">
              <Thumb url={l.imageUrl} className="size-12" />
              <div className="min-w-32 flex-1">
                <p className="text-sm font-medium">
                  {l.name} {l.variant && <span className="text-ink-400">· {l.variant}</span>}
                </p>
                <p className="font-mono text-xs text-ink-500">
                  {l.sku} · {formatInr(l.unitPrice)}
                </p>
                {l.stock !== null && (
                  <p className={l.now > l.stock ? 'text-xs font-medium text-red-600' : 'text-xs text-ink-500'}>
                    {l.stock} in stock
                  </p>
                )}
              </div>
              {open ? (
                <label className="text-xs text-ink-500">
                  <span className="sr-only">Pieces of {l.name}</span>
                  <input
                    type="number"
                    className="input h-9 w-20 text-right"
                    min={0}
                    max={l.quantity}
                    value={l.now}
                    onChange={(e) =>
                      setChanged((c) => ({
                        ...c,
                        [l.sku]: Math.max(0, Math.min(l.quantity, Math.floor(Number(e.target.value) || 0))),
                      }))
                    }
                  />
                  {l.now !== l.quantity && <span className="mt-1 block text-right">asked {l.quantity}</span>}
                </label>
              ) : (
                <span className="text-sm tabular-nums">{l.quantity} pcs</span>
              )}
              <span className="w-24 text-right text-sm font-medium tabular-nums">{formatInr(l.total)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-ink-100 pt-4 text-sm">
          {r.offers.map((o) => (
            <div key={o.id} className="flex justify-between text-ink-500">
              <dt>Offer used</dt>
              <dd>
                {o.name} {o.code && <span className="font-mono text-xs">({o.code})</span>}
              </dd>
            </div>
          ))}
          <div className="flex justify-between text-ink-500">
            <dt>Delivery</dt>
            <dd className="tabular-nums">{r.shippingTotal ? formatInr(r.shippingTotal) : 'Free'}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatInr(total)}</dd>
          </div>
        </dl>
      </Card>

      {r.reply && (
        <Card title="Your answer">
          <p className="text-sm whitespace-pre-line">{r.reply}</p>
        </Card>
      )}
      {open && (
        <Card title="Answer">
          <Field label="Message to the customer (optional)" hint="Shown on their request page and in the email.">
            <textarea
              className="input h-auto py-2"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          {short.length > 0 && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Not enough stock for {short.map((l) => l.name).join(', ')}. Lower the pieces to accept the rest.
            </p>
          )}
          <ErrorText error={accept.error ?? decline.error} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-gold"
              disabled={busy || short.length > 0 || lines.every((l) => l.now === 0)}
              onClick={() => accept.mutate(undefined)}
            >
              {accept.isPending && <Spinner />} Accept and make the order
            </button>
            <button type="button" className="btn-danger" disabled={busy} onClick={() => decline.mutate(undefined)}>
              {decline.isPending && <Spinner />} Reject
            </button>
          </div>
          <p className="mt-3 text-xs text-ink-500">
            Accepting takes the pieces out of stock. Record the payment on the order.
          </p>
        </Card>
      )}
    </div>
  );
}
