import { formatInr, formatRate, type Referral, type ReferralStatus } from '@jeweller/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api';
import { formatDateTime, statusTone, titleCase } from '../../lib/format';
import { Pager } from '../ListControls';
import { Badge, Card, Drawer, EmptyState, ErrorText } from '../ui';
import { LoadingRows, REFERRAL_STATUS, StatusBadge, waitingText } from './shared';

/** Orders that came through affiliates: a brand's, or one affiliate's. */
export function Referrals({ storefrontId, affiliateId }: { storefrontId: string; affiliateId?: string }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ReferralStatus | ''>('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Referral | null>(null);
  const q = useQuery({
    queryKey: ['affiliate-orders', storefrontId, affiliateId, page, status, search],
    queryFn: () =>
      api.affiliates.orders(storefrontId, {
        affiliateId,
        page,
        pageSize: 25,
        status: status || undefined,
        search: search || undefined,
      }),
    placeholderData: keepPreviousData,
  });
  const items = q.data?.items ?? [];

  return (
    <>
      <Card className="p-0! sm:p-0!">
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row sm:p-5">
          <div className="relative sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder={affiliateId ? 'Order number' : 'Order number or affiliate'}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="input sm:w-48"
            aria-label="Commission status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ReferralStatus | '');
              setPage(1);
            }}
          >
            <option value="">All commissions</option>
            {Object.entries(REFERRAL_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <ErrorText error={q.error} />
        {q.isPending ? (
          <LoadingRows />
        ) : !items.length ? (
          <EmptyState icon={<ShoppingBag className="size-5" />} title="No orders here">
            Orders placed through an affiliate's link or coupon show up here with the commission they earn.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  {!affiliateId && <th>Affiliate</th>}
                  <th>Via</th>
                  <th className="text-right">Eligible value</th>
                  <th className="text-right">Commission</th>
                  <th className="text-right">Coupon</th>
                  <th className="text-right">Net</th>
                  <th>Order status</th>
                  <th>Commission status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="clickable" onClick={() => setOpen(r)}>
                    <td>
                      <span className="block font-medium">{r.sale.number}</span>
                      <span className="text-xs text-ink-400">{formatDateTime(r.createdAt)}</span>
                    </td>
                    {!affiliateId && (
                      <td>
                        <span className="block">{r.affiliate.name}</span>
                        <span className="text-xs text-ink-400">{r.affiliate.code}</span>
                      </td>
                    )}
                    <td>
                      <Badge tone={r.via === 'COUPON' ? 'gold' : 'neutral'}>
                        {r.via === 'COUPON' ? 'Coupon' : 'Link'}
                      </Badge>
                    </td>
                    <td className="text-right tabular-nums">{formatInr(r.eligibleValue)}</td>
                    <td className="text-right tabular-nums">{formatInr(r.commission)}</td>
                    <td className="text-right text-ink-500 tabular-nums">
                      {r.couponDiscount ? `−${formatInr(r.couponDiscount)}` : '—'}
                    </td>
                    <td className="text-right font-medium tabular-nums">{formatInr(r.net)}</td>
                    <td>
                      <Badge tone={statusTone(r.sale.status)}>{titleCase(r.sale.status)}</Badge>
                    </td>
                    <td>
                      <StatusBadge of={REFERRAL_STATUS} value={r.status} />
                      {waitingText(r) && <span className="mt-1 block text-xs text-ink-400">{waitingText(r)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pager page={page} pages={Math.ceil((q.data?.total ?? 0) / 25)} total={q.data?.total ?? 0} onPage={setPage} />

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.sale.number}
        subtitle={open && `${open.affiliate.name} · ${open.affiliate.code}`}
      >
        {open && (
          <div className="space-y-5">
            <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100">
              {open.lines.map((l, i) => (
                <li key={`${l.sku}-${i}`} className="flex justify-between gap-4 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{l.name}</p>
                    <p className="text-xs text-ink-500">
                      {l.sku} · {l.quantity} pc · {formatInr(l.value)} at {formatRate({ type: l.type, value: l.rate })}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium tabular-nums">{formatInr(l.commission)}</span>
                </li>
              ))}
              {!open.lines.length && (
                <li className="px-4 py-3 text-sm text-ink-500">Nothing on this order earns commission.</li>
              )}
            </ul>
            <dl className="space-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-ink-100">
              <div className="flex justify-between">
                <dt className="text-ink-500">Commission</dt>
                <dd className="tabular-nums">{formatInr(open.commission)}</dd>
              </div>
              {open.couponDiscount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-500">Their coupon, taken from commission</dt>
                  <dd className="tabular-nums">−{formatInr(open.couponDiscount)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-ink-100 pt-2 font-medium">
                <dt>The affiliate gets</dt>
                <dd className="tabular-nums">{formatInr(open.status === 'REVERSED' ? 0 : open.net)}</dd>
              </div>
            </dl>
            <div className="flex items-center gap-2 text-sm">
              <StatusBadge of={REFERRAL_STATUS} value={open.status} />
              <span className="text-ink-500">{waitingText(open)}</span>
            </div>
            <Link to={`/orders?open=${open.sale.id}`} className="btn-secondary w-full">
              Open the order
            </Link>
          </div>
        )}
      </Drawer>
    </>
  );
}
