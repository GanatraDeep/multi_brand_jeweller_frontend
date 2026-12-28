import Link from 'next/link';
import { DayBars } from '@/components/affiliate/DayBars';
import { OrderList } from '@/components/affiliate/Status';
import { CopyButton, Empty, WhatsAppButton } from '@/components/affiliate/ui';
import { linkTo, requireAffiliate } from '@/lib/affiliate';
import { inr } from '@/lib/storeClient';

const RANGES = [7, 30, 90];

export default async function AffiliateDashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { me, api } = await requireAffiliate();
  const asked = Number((await searchParams).days);
  const days = RANGES.includes(asked) ? asked : 30;
  const [activity, orders, link] = await Promise.all([api.activity(days), api.orders({ pageSize: 5 }), linkTo(me)]);
  const { balance: b, program } = me;

  const stats = [
    ['In your wallet', inr(b.wallet), 'Ready to withdraw'],
    ['On the way', inr(b.pending), 'After delivery and returns'],
    ['Paid to you', inr(b.paidOut), b.inReview ? `${inr(b.inReview)} being processed` : 'So far'],
    ['Orders', String(b.orders), `from ${b.clicks} clicks`],
  ];

  return (
    <>
      <h1 className="font-display text-3xl">Hello, {me.affiliate.name}</h1>
      {program.panel.notice && (
        <p className="mt-4 rounded-xl bg-brand-soft px-5 py-3.5 text-[15px] whitespace-pre-line">
          {program.panel.notice}
        </p>
      )}

      <section className="panel-card mt-6">
        <h2 className="text-sm font-medium text-stone-600">Your link</h2>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 truncate rounded-lg bg-stone-50 px-4 py-3 font-mono text-sm">{link}</p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <CopyButton text={link} label="Copy link" className="btn-panel" />
            <WhatsAppButton text={link} />
          </div>
        </div>
        <p className="mt-3 text-sm text-stone-500">
          You earn on orders placed within {program.cookieDays} days of a click.{' '}
          <Link href="/affiliate/share" className="text-stone-900 underline">
            More ways to share
          </Link>
        </p>
      </section>

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 lg:grid-cols-4">
        {stats.map(([label, value, note]) => (
          <div key={label} className="bg-white p-5">
            <dt className="text-sm text-stone-600">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{value}</dd>
            <dd className="mt-0.5 text-xs text-stone-500">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl">How it is going</h2>
        <div className="flex gap-1 rounded-lg border border-stone-200 bg-white p-1 text-sm">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/affiliate?days=${r}`}
              scroll={false}
              aria-current={r === days ? 'true' : undefined}
              className={`rounded-md px-3 py-1.5 ${r === days ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-950'}`}
            >
              {r} days
            </Link>
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <DayBars title="Clicks" points={activity.map((d) => ({ date: d.date, value: d.clicks }))} />
        <DayBars title="Commission" money points={activity.map((d) => ({ date: d.date, value: d.commission }))} />
      </div>

      <section className="panel-card mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl">Latest orders</h2>
          {orders.total > 5 && (
            <Link href="/affiliate/orders" className="text-sm underline">
              See all {orders.total}
            </Link>
          )}
        </div>
        {orders.items.length ? (
          <OrderList orders={orders.items} />
        ) : (
          <Empty title="No orders yet">Share your link. Orders from it show up here as soon as they are placed.</Empty>
        )}
      </section>
    </>
  );
}
