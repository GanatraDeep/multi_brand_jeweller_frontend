import type { Metadata } from 'next';
import { Pages, pageOf } from '@/components/affiliate/Pages';
import { OrderList } from '@/components/affiliate/Status';
import { Empty, PageTitle } from '@/components/affiliate/ui';
import { requireAffiliate } from '@/lib/affiliate';

export const metadata: Metadata = { title: 'Orders' };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { me, api } = await requireAffiliate();
  const list = await api.orders({ page: pageOf((await searchParams).page), pageSize: 20 });
  const { returnDays, requirePaid } = me.program;
  return (
    <>
      <PageTitle
        title="Orders"
        note={`Commission reaches your wallet ${returnDays ? `${returnDays} days after` : 'on'} delivery${requirePaid ? ', once the order is fully paid' : ''}.`}
      />
      <section className="panel-card py-2! sm:py-2!">
        {list.items.length ? (
          <OrderList orders={list.items} />
        ) : (
          <Empty title="No orders yet">Orders from your link or coupons show up here as soon as they are placed.</Empty>
        )}
      </section>
      <Pages path="/affiliate/orders" page={list.page} pageSize={list.pageSize} total={list.total} />
    </>
  );
}
