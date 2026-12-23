import { formatInr, type SaleSums } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { ChartNoAxesColumn } from 'lucide-react';
import { api } from '../../lib/api';
import { SOURCES } from '../../lib/format';
import { useSession } from '../../lib/session';
import { Badge, Card, EmptyState, ErrorText, Skeleton } from '../ui';

const label = (s: string) => SOURCES.find((x) => x.value === s)?.label ?? s;
const n = (v: number) => v.toLocaleString('en-IN');

/** Which source sells best, overall and for each brand. */
export function SourceSummary({ from, to }: { from: string; to: string }) {
  const { scope } = useSession();
  const q = useQuery({
    queryKey: ['sale-summary', scope, from, to],
    queryFn: () => api.sales.summary({ from: from || undefined, to: to || undefined }),
  });
  if (q.error) return <ErrorText error={q.error} />;
  if (!q.data) return <Skeleton className="h-72 w-full" />;
  const { totals, sources, brands } = q.data;
  if (!totals.orders)
    return (
      <Card>
        <EmptyState icon={<ChartNoAxesColumn className="size-5" />} title="No orders in these dates">
          Pick a wider range to compare sources.
        </EmptyState>
      </Card>
    );
  const share = (x: SaleSums) => {
    const percent = totals.total ? (x.total / totals.total) * 100 : 0;
    return percent > 0 && percent < 1 ? '<1' : String(Math.round(percent));
  };
  return (
    <div className="space-y-5">
      <Card title="By source" className="overflow-hidden">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Source</th>
                <th className="text-right">Sales</th>
                <th className="text-right">Share</th>
                <th className="text-right">Orders</th>
                <th className="text-right">Pieces</th>
                <th className="text-right">Average order</th>
                <th className="text-right">Collected</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s, i) => (
                <tr key={s.source}>
                  <td className="font-medium">
                    {label(s.source)}{' '}
                    {i === 0 && s.total > 0 && (
                      <Badge tone="gold" className="ml-1">
                        Best seller
                      </Badge>
                    )}
                  </td>
                  <td className="text-right font-medium tabular-nums">{formatInr(s.total)}</td>
                  <td className="text-right tabular-nums">{share(s)}%</td>
                  <td className="text-right tabular-nums">{n(s.orders)}</td>
                  <td className="text-right tabular-nums">{n(s.pieces)}</td>
                  <td className="text-right tabular-nums">{s.orders ? formatInr(s.total / s.orders) : '—'}</td>
                  <td className="text-right tabular-nums">{formatInr(s.collected)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td>Total</td>
                <td className="text-right tabular-nums">{formatInr(totals.total)}</td>
                <td className="text-right tabular-nums">100%</td>
                <td className="text-right tabular-nums">{n(totals.orders)}</td>
                <td className="text-right tabular-nums">{n(totals.pieces)}</td>
                <td className="text-right tabular-nums">{formatInr(totals.total / totals.orders)}</td>
                <td className="text-right tabular-nums">{formatInr(totals.collected)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Each brand by source">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Brand</th>
                {SOURCES.map((s) => (
                  <th key={s.value} className="text-right">
                    {s.label}
                  </th>
                ))}
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {brands.map((b) => (
                <tr key={b.storefrontId ?? 'none'}>
                  <td className="font-medium">{b.name}</td>
                  {SOURCES.map((s) => {
                    const x = b.bySource[s.value];
                    return (
                      <td key={s.value} className="text-right tabular-nums">
                        {x.orders ? (
                          <>
                            {formatInr(x.total)}
                            <span className="block text-xs text-ink-400">
                              {n(x.orders)} order{x.orders === 1 ? '' : 's'}
                            </span>
                          </>
                        ) : (
                          <span className="text-ink-300">—</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="text-right font-medium tabular-nums">{formatInr(b.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-xs text-ink-400">Cancelled orders are left out.</p>
    </div>
  );
}
