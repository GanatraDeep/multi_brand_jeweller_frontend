import { formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../lib/api';
import { compactInr } from '../../lib/format';
import { monthLabel } from '../../lib/people';
import { Card, cx, ErrorText, Skeleton } from '../ui';
import { Amount, useBooks, useParams } from './books';

const INCOME = '#b5862f';
const COSTS = '#3f6ea8';
const axis = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: '#6f655b' } } as const;
/** compactInr is for amounts above zero. */
const compact = (n: number) => (n < 0 ? `-${compactInr(-n)}` : compactInr(n));

export function OverviewTab() {
  const { book } = useBooks();
  const [, set] = useParams();
  const q = useQuery({ queryKey: ['books', 'overview', book], queryFn: () => api.accounting.overview(book) });
  if (q.error) return <ErrorText error={q.error} />;
  if (!q.data) return <Skeleton className="h-96" />;
  const { totals: t, money, months, attention: a } = q.data;
  const todo = [
    a.openBank > 0 && {
      text: `${a.openBank} bank ${a.openBank === 1 ? 'transaction' : 'transactions'} to match`,
      go: { tab: 'bank' },
    },
    !!a.suspense && {
      text: `${formatInr(Math.abs(a.suspense))} to sort out: payments recorded without a method`,
      go: { tab: 'reports', r: 'daybook' },
    },
    a.uninvoiced > 0 && {
      text: `${a.uninvoiced} ${a.uninvoiced === 1 ? 'order has' : 'orders have'} no invoice, so GST on ${a.uninvoiced === 1 ? 'it' : 'them'} is not in the return`,
      go: { tab: 'gst' },
    },
    a.billsWithoutGst > 0 && {
      text: `${a.billsWithoutGst} supplier ${a.billsWithoutGst === 1 ? 'bill' : 'bills'} with no GST claimed`,
      go: { tab: 'gst', gst: 'bills' },
    },
  ].filter((x) => x !== false);
  const last = months.at(-1)!;
  // With every brand in view, only the accounts that hold something.
  const shown = book ? money : money.filter((m) => m.balance);
  return (
    <div className="space-y-5">
      <Card>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-5 lg:grid-cols-5">
          <Stat label="Cash and bank" value={t.money} />
          <Stat label="Customers owe you" value={t.receivable} />
          <Stat label="You owe suppliers" value={t.payable} />
          <Stat label="Stock at cost" value={t.stock} />
          <Stat label={t.tax < 0 ? 'Tax credit' : 'Tax to pay'} value={Math.abs(t.tax)} />
        </dl>
      </Card>
      <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
        <Card
          title="Income and costs, last 12 months"
          action={
            <p className="text-sm text-ink-500">
              {monthLabel(last.month, 'short')}: {last.profit < 0 ? 'loss' : 'profit'}{' '}
              <span className="font-medium text-ink-950 tabular-nums">{formatInr(Math.abs(last.profit))}</span>
            </p>
          }
        >
          <ul className="mb-2 flex gap-4 text-xs text-ink-600">
            {(
              [
                ['Income', INCOME],
                ['Costs', COSTS],
              ] as const
            ).map(([label, color]) => (
              <li key={label} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: color }} />
                {label}
              </li>
            ))}
          </ul>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} barGap={2} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#f0ebe4" />
                <XAxis
                  dataKey="month"
                  {...axis}
                  tickFormatter={(m: string) => monthLabel(m, 'short').split(' ')[0]}
                  minTickGap={8}
                />
                <YAxis {...axis} tickFormatter={compact} width={60} />
                <ReferenceLine y={0} stroke="#c4bbb1" />
                <Tooltip
                  cursor={{ fill: '#faf8f4' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const m = payload[0].payload as (typeof months)[number];
                    return (
                      <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm shadow-pop">
                        <p className="text-xs text-ink-500">{monthLabel(m.month)}</p>
                        {[
                          ['Income', m.income] as const,
                          ['Costs', m.expenses] as const,
                          [m.profit < 0 ? 'Loss' : 'Profit', Math.abs(m.profit)] as const,
                        ].map(([label, v]) => (
                          <p key={label} className="mt-1 flex justify-between gap-6">
                            {label} <span className="font-medium tabular-nums">{formatInr(v)}</span>
                          </p>
                        ))}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="income" name="Income" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="expenses" name="Costs" fill={COSTS} radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <button type="button" className="btn-ghost mt-2 -ml-3" onClick={() => set({ tab: 'reports', r: 'profit' })}>
            Open profit and loss <ChevronRight className="size-4" />
          </button>
        </Card>
        <div className="space-y-5">
          <Card title="To do">
            {todo.length ? (
              <ul className="-my-2 divide-y divide-ink-100">
                {todo.map((x) => (
                  <li key={x.text}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:text-gold-700"
                      onClick={() => set(x.go)}
                    >
                      {x.text} <ChevronRight className="size-4 shrink-0 text-ink-400" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">Nothing is waiting.</p>
            )}
          </Card>
          <Card title="Cash and bank accounts">
            <ul className="-my-2 divide-y divide-ink-100">
              {shown.map((m) => (
                <Row key={m.id} onClick={() => set({ tab: 'reports', r: 'ledger', account: m.id })}>
                  <span>
                    {m.name}
                    {!book && <span className="block text-xs text-ink-500">{m.book}</span>}
                  </span>
                  <Amount value={m.balance} className="font-medium" />
                </Row>
              ))}
            </ul>
            {!shown.length && <p className="text-sm text-ink-500">Every account is at zero.</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:text-gold-700"
        onClick={onClick}
      >
        {children}
      </button>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className={cx('mt-1 font-display text-xl tabular-nums sm:text-2xl', value < 0 && 'text-red-700')}>
        {formatInr(value)}
      </dd>
    </div>
  );
}
