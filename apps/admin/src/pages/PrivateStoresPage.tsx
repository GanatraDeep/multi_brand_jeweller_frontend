import type { Me, Storefront } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Lock } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { Tabs } from '../components/affiliates/shared';
import { CustomersTab } from '../components/private/CustomersTab';
import { OrderRequestsTab } from '../components/private/OrderRequestsTab';
import { SettingsTab } from '../components/private/SettingsTab';
import { TemporaryTab } from '../components/private/TemporaryTab';
import { Card, EmptyState, ErrorText, PageHeader, Skeleton } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

const may = (me: Me, sf: Storefront, permission: string) =>
  me.isSuperAdmin ||
  me.memberships.some((m) => m.companyId === sf.companyId && (m.isCompanyAdmin || m.permissions.includes(permission)));

type Tab = 'orders' | 'customers' | 'temporary' | 'settings';

/** Brands whose products only approved people see: who may, and the orders they ask for. */
export function PrivateStoresPage() {
  const { me, storefronts, scopedCompany } = useSession();
  const [params, setParams] = useSearchParams();
  const summary = useQuery({ queryKey: ['private-stores', 'summary'], queryFn: api.privateStores.summary });
  const waitingAt = (id: string) => {
    const s = summary.data?.find((x) => x.storefrontId === id);
    return (s?.access ?? 0) + (s?.orders ?? 0);
  };
  const allowed = storefronts.filter((s) => may(me, s, 'access.manage') || may(me, s, 'sales.read'));
  const inScope = allowed.filter((s) => !scopedCompany || s.companyId === scopedCompany.id);
  // Without a choice: the brand with something waiting, then any private one.
  const sf =
    allowed.find((s) => s.id === params.get('brand')) ??
    inScope.find((s) => waitingAt(s.id)) ??
    inScope.find((s) => s.isPrivate) ??
    inScope[0] ??
    allowed[0];
  const settings = useQuery({
    queryKey: ['private-stores', 'settings', sf?.id],
    queryFn: () => api.privateStores.settings(sf!.id),
    enabled: !!sf,
  });

  if (summary.isPending) return <Skeleton className="h-96 w-full" />;
  if (!sf)
    return (
      <>
        <PageHeader title="Private stores" />
        <Card>
          <EmptyState icon={<Lock className="size-5" />} title="Nothing for you here">
            Ask the owner to give you “Customers, links and accounts of private stores” in Team.
          </EmptyState>
        </Card>
      </>
    );

  const manages = may(me, sf, 'access.manage');
  const orders = may(me, sf, 'sales.read');
  const mine = summary.data?.find((s) => s.storefrontId === sf.id);
  const isPrivate = settings.data?.isPrivate ?? sf.isPrivate;
  const tabs: { value: Tab; label: string; count?: number }[] = [
    ...(orders ? [{ value: 'orders' as const, label: 'Order requests', count: mine?.orders ?? 0 }] : []),
    ...(manages
      ? [
          { value: 'customers' as const, label: 'Customers', count: mine?.access ?? 0 },
          { value: 'temporary' as const, label: 'Links and temporary accounts' },
        ]
      : []),
    { value: 'settings', label: 'Settings' },
  ];
  const fallback: Tab = !isPrivate
    ? 'settings'
    : mine?.access && !mine.orders && manages
      ? 'customers'
      : tabs[0]!.value;
  const tab = tabs.find((t) => t.value === params.get('tab'))?.value ?? fallback;
  const go = (next: Partial<Record<'brand' | 'tab', string>>) =>
    setParams({ brand: sf.id, ...(next.brand ? {} : { tab }), ...next }, { replace: true });

  return (
    <>
      <PageHeader
        title="Private stores"
        subtitle="Brands that show their products only to people you let in."
        actions={
          <>
            {allowed.length > 1 && (
              <select
                className="input w-auto max-w-60"
                aria-label="Brand"
                value={sf.id}
                onChange={(e) => go({ brand: e.target.value })}
              >
                {allowed.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {waitingAt(s.id) ? ` (${waitingAt(s.id)} waiting)` : s.isPrivate ? ' (private)' : ''}
                  </option>
                ))}
              </select>
            )}
            {settings.data?.siteUrl && (
              <a className="btn-secondary" href={settings.data.siteUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" /> Open website
              </a>
            )}
          </>
        }
      />
      {settings.data && !isPrivate && tab !== 'settings' && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-200 bg-gold-50 p-5">
          <div>
            <p className="font-medium text-ink-900">{sf.name} is open to everyone</p>
            <p className="text-sm text-ink-500">Links, accounts and approvals matter once the store is private.</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => go({ tab: 'settings' })}>
            Settings
          </button>
        </div>
      )}
      <ErrorText error={summary.error ?? settings.error} />
      <Tabs<Tab> value={tab} onChange={(t) => go({ tab: t })} options={tabs} />
      {tab === 'orders' && <OrderRequestsTab key={sf.id} storefrontId={sf.id} canDecide={may(me, sf, 'sales.write')} />}
      {tab === 'customers' && <CustomersTab key={sf.id} storefrontId={sf.id} waiting={mine?.access ?? 0} />}
      {tab === 'temporary' && <TemporaryTab key={sf.id} sf={sf} siteUrl={settings.data?.siteUrl ?? null} />}
      {tab === 'settings' &&
        (settings.data ? (
          <SettingsTab key={sf.id} sf={sf} settings={settings.data} canEdit={me.isSuperAdmin} />
        ) : (
          <Skeleton className="h-96 w-full" />
        ))}
    </>
  );
}
