import { type AffiliateStatus, formatInr, formatRate, type Me, type Storefront } from '@jeweller/api';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Plus, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ProgramTab } from '../components/affiliates/ProgramTab';
import { Rates } from '../components/affiliates/Rates';
import { Referrals } from '../components/affiliates/Referrals';
import { AFFILIATE_STATUS, LoadingRows, Stat, StatusBadge, Tabs } from '../components/affiliates/shared';
import { Withdrawals } from '../components/affiliates/Withdrawals';
import { Pager } from '../components/ListControls';
import {
  Badge,
  Card,
  Drawer,
  EmptyState,
  ErrorText,
  Field,
  PageHeader,
  PasswordInput,
  Skeleton,
  Spinner,
} from '../components/ui';
import { api } from '../lib/api';
import { formatDate, initials } from '../lib/format';
import { useSession } from '../lib/session';

const canManage = (me: Me, sf: Storefront) =>
  me.isSuperAdmin ||
  me.memberships.some(
    (m) => m.companyId === sf.companyId && (m.isCompanyAdmin || m.permissions.includes('affiliates.manage')),
  );

type Tab = 'list' | 'orders' | 'withdrawals' | 'rates' | 'program';

export function AffiliatesPage() {
  const { me, storefronts, scopedCompany } = useSession();
  const [params, setParams] = useSearchParams();
  const allowed = storefronts.filter((s) => canManage(me, s));
  const brand = params.get('brand');
  const inScope = allowed.filter((s) => !scopedCompany || s.companyId === scopedCompany.id);
  const sf = allowed.find((s) => s.id === brand) ?? inScope[0] ?? allowed[0];
  const tab = (params.get('tab') ?? 'list') as Tab;
  const [adding, setAdding] = useState(false);

  const program = useQuery({
    queryKey: ['affiliate-program', sf?.id],
    queryFn: () => api.affiliates.program(sf!.id),
    enabled: !!sf,
  });
  const overview = useQuery({
    queryKey: ['affiliate-overview', sf?.id],
    queryFn: () => api.affiliates.overview(sf!.id),
    enabled: !!sf,
  });

  if (!sf)
    return (
      <>
        <PageHeader title="Affiliates" />
        <Card>
          <EmptyState
            icon={<Megaphone className="size-5" />}
            title={storefronts.length ? 'You cannot manage affiliates' : 'No storefronts yet'}
          >
            {storefronts.length
              ? 'Ask the owner to give you “Affiliates and their payouts” in Team.'
              : 'Create a storefront first. Each one can run its own affiliate program.'}
          </EmptyState>
        </Card>
      </>
    );

  const go = (next: Partial<Record<'brand' | 'tab' | 'status', string>>) =>
    setParams({ brand: sf.id, tab, ...next }, { replace: true });
  const o = overview.data;
  const settings = program.data?.settings;

  return (
    <>
      <PageHeader
        title="Affiliates"
        subtitle="People who sell for a brand through their own link, and what they earn."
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
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="btn-gold" disabled={!settings?.enabled} onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Add affiliate
            </button>
          </>
        }
      />

      {settings && !settings.enabled && tab !== 'program' && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-200 bg-gold-50 p-5">
          <div>
            <p className="font-medium text-ink-900">The affiliate program of {sf.name} is off</p>
            <p className="text-sm text-ink-500">
              Set the commission and rules, choose whether people can sign up on the website, and turn it on.
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={() => go({ tab: 'program' })}>
            Set up the program
          </button>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Active affiliates" value={o?.active} note={o && `${o.total} in total`} />
        <Stat
          label="Awaiting approval"
          value={o?.pending}
          note="Signed up on the website"
          highlight={!!o?.pending}
          onClick={() => go({ tab: 'list', status: 'PENDING' })}
        />
        <Stat
          label="Referred sales"
          value={o && formatInr(o.referredSales)}
          note={o && `${o.referredOrders} orders · ${formatInr(o.commission)} commission`}
          onClick={() => go({ tab: 'orders' })}
        />
        <Stat
          label="Withdrawals to pay"
          value={o?.withdrawals.count}
          note={o && formatInr(o.withdrawals.amount)}
          highlight={!!o?.withdrawals.count}
          onClick={() => go({ tab: 'withdrawals' })}
        />
      </div>
      <ErrorText error={program.error ?? overview.error} />

      <Tabs<Tab>
        value={tab}
        onChange={(t) => go({ tab: t })}
        options={[
          { value: 'list', label: 'All affiliates', count: o?.pending },
          { value: 'orders', label: 'Referral orders' },
          { value: 'withdrawals', label: 'Withdrawals', count: o?.withdrawals.count },
          { value: 'rates', label: 'Special rates' },
          { value: 'program', label: 'Program settings' },
        ]}
      />
      {tab === 'list' && (
        <AffiliateList
          key={sf.id}
          storefrontId={sf.id}
          status={(params.get('status') ?? '') as AffiliateStatus | ''}
          onStatus={(status) => go({ status })}
        />
      )}
      {tab === 'orders' && <Referrals key={sf.id} storefrontId={sf.id} />}
      {tab === 'withdrawals' && <Withdrawals key={sf.id} storefrontId={sf.id} />}
      {tab === 'rates' && <Rates key={sf.id} storefrontId={sf.id} canEdit={me.isSuperAdmin} />}
      {tab === 'program' &&
        (program.data ? (
          <ProgramTab key={sf.id} storefrontId={sf.id} program={program.data} canEdit={me.isSuperAdmin} />
        ) : (
          <Skeleton className="h-96 w-full" />
        ))}
      {!['list', 'orders', 'withdrawals', 'rates', 'program'].includes(tab) && <Navigate to="/affiliates" replace />}

      {adding && <AddAffiliate storefront={sf} onClose={() => setAdding(false)} />}
    </>
  );
}

function AffiliateList({
  storefrontId,
  status,
  onStatus,
}: {
  storefrontId: string;
  status: AffiliateStatus | '';
  onStatus: (s: string) => void;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['affiliates', storefrontId, status, search, page],
    queryFn: () =>
      api.affiliates.list(storefrontId, {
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
              placeholder="Name, email, phone or code"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="input sm:w-48"
            aria-label="Status"
            value={status}
            onChange={(e) => {
              onStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {Object.entries(AFFILIATE_STATUS).map(([k, v]) => (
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
          <EmptyState icon={<Megaphone className="size-5" />} title="No affiliates here">
            Add one yourself, or let people sign up on the website from Program settings.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Affiliate</th>
                  <th>Code</th>
                  <th>Commission</th>
                  <th>Catalogue</th>
                  <th className="text-right">Clicks</th>
                  <th className="text-right">Orders</th>
                  <th className="text-right">Pending</th>
                  <th className="text-right">Wallet</th>
                  <th className="text-right">Paid out</th>
                  <th>Status</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id} className="clickable" onClick={() => navigate(`/affiliates/${storefrontId}/${a.id}`)}>
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-50 text-xs font-semibold text-gold-700">
                          {initials(a.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 font-medium whitespace-nowrap">
                            {a.name}
                            {a.selfRegistered && <Badge>self-registered</Badge>}
                          </span>
                          <span className="text-xs text-ink-400">{a.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="font-mono text-xs">{a.code}</td>
                    <td className="whitespace-nowrap">
                      {formatRate(a.commission)}
                      {a.commission.isDefault && <span className="block text-xs text-ink-400">default</span>}
                    </td>
                    <td className="whitespace-nowrap text-ink-500">
                      {a.assignments ? `${a.assignments} chosen` : 'Everything'}
                    </td>
                    <td className="text-right tabular-nums">{a.balance.clicks}</td>
                    <td className="text-right tabular-nums">{a.balance.orders}</td>
                    <td className="text-right tabular-nums">{formatInr(a.balance.pending)}</td>
                    <td className="text-right font-medium tabular-nums">{formatInr(a.balance.wallet)}</td>
                    <td className="text-right tabular-nums">{formatInr(a.balance.paidOut)}</td>
                    <td>
                      <StatusBadge of={AFFILIATE_STATUS} value={a.status} />
                    </td>
                    <td className="whitespace-nowrap text-ink-500">{formatDate(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pager page={page} pages={Math.ceil((q.data?.total ?? 0) / 25)} total={q.data?.total ?? 0} onPage={setPage} />
    </>
  );
}

function AddAffiliate({ storefront, onClose }: { storefront: Storefront; onClose: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: '', email: '', phone: '', channel: '', code: '', password: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const add = useMutation({
    mutationFn: () =>
      api.affiliates.create(storefront.id, {
        name: f.name,
        email: f.email,
        password: f.password,
        phone: f.phone || null,
        channel: f.channel || null,
        code: f.code || undefined,
      }),
    onSuccess: (a) => {
      void qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('affiliate') });
      toast.success(`${a.name} can sign in now`);
      navigate(`/affiliates/${storefront.id}/${a.id}`);
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    add.mutate();
  };
  return (
    <Drawer
      open
      onClose={onClose}
      title="Add affiliate"
      subtitle={`For ${storefront.name}. They can sign in straight away.`}
      footer={
        <button type="submit" form="add-affiliate" className="btn-gold w-full" disabled={add.isPending}>
          {add.isPending && <Spinner />} Add affiliate
        </button>
      }
    >
      <form id="add-affiliate" onSubmit={submit} className="space-y-4">
        <Field label="Name">
          <input className="input" required minLength={2} maxLength={80} value={f.name} onChange={set('name')} />
        </Field>
        <Field label="Email" hint="They sign in with this">
          <input className="input" type="email" required value={f.email} onChange={set('email')} />
        </Field>
        <Field label="Password" hint="At least 8 characters. Give it to them; they can change it in their panel.">
          <PasswordInput
            required
            minLength={8}
            autoComplete="new-password"
            value={f.password}
            onChange={set('password')}
          />
        </Field>
        <Field label="Phone (optional)">
          <input className="input" type="tel" value={f.phone} onChange={set('phone')} />
        </Field>
        <Field label="Where they promote (optional)" hint="Instagram, YouTube, a website">
          <input className="input" maxLength={200} value={f.channel} onChange={set('channel')} />
        </Field>
        <Field label="Code (optional)" hint="Goes into their link. Made from the name when left empty.">
          <input
            className="input font-mono uppercase"
            maxLength={20}
            pattern="[A-Za-z0-9_\-]{3,20}"
            title="3 to 20 letters, numbers, - or _"
            value={f.code}
            onChange={set('code')}
          />
        </Field>
        <ErrorText error={add.error} />
      </form>
    </Drawer>
  );
}
