import { formatRate } from '@jeweller/api';
import type { Metadata } from 'next';
import { Pages, pageOf } from '@/components/affiliate/Pages';
import { CopyButton, Empty, PageTitle, WhatsAppButton } from '@/components/affiliate/ui';
import { linkTo, requireAffiliate } from '@/lib/affiliate';
import { inr } from '@/lib/storeClient';

export const metadata: Metadata = { title: 'Products' };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { q, page } = await searchParams;
  const { me, api } = await requireAffiliate();
  const list = await api.products({ search: q || undefined, page: pageOf(page), pageSize: 24 });
  const items = await Promise.all(
    list.items.map(async (p) => ({ ...p, link: await linkTo(me, `/products/${encodeURIComponent(p.sku)}`) })),
  );

  return (
    <>
      <PageTitle title="Products" note="What you earn on each piece at today's price.">
        <form className="flex w-full gap-2 sm:w-auto">
          <input name="q" defaultValue={q} placeholder="Search" aria-label="Search products" className="panel-input" />
          <button type="submit" className="btn-panel-quiet">
            Search
          </button>
        </form>
      </PageTitle>
      {items.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <li key={p.sku} className="panel-card flex flex-col overflow-hidden p-0! sm:p-0!">
              <a
                href={p.link}
                target="_blank"
                rel="noreferrer"
                className="block aspect-[4/3] overflow-hidden bg-stone-100"
              >
                {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="size-full object-cover" />}
              </a>
              <div className="flex flex-1 flex-col p-4">
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-stone-500">
                  {p.sku} · {inr(p.price)}
                </p>
                <p className="mt-3 text-sm">
                  You earn <strong className="text-base font-semibold">{inr(p.earns)}</strong>{' '}
                  <span className="text-stone-500">({formatRate(p.rate)})</span>
                </p>
                <div className="mt-auto flex gap-2 pt-4">
                  <CopyButton text={p.link} label="Copy link" className="btn-panel flex-1 px-3!" />
                  <WhatsAppButton text={`${p.name}\n${p.link}`} className="btn-panel-quiet px-3!" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel-card">
          <Empty title="No products found">{q ? 'Try another word.' : 'Products you can promote show up here.'}</Empty>
        </div>
      )}
      <Pages path="/affiliate/products" page={list.page} pageSize={list.pageSize} total={list.total} query={{ q }} />
    </>
  );
}
