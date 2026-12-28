import {
  type AffiliateDetail,
  type AffiliatePayout,
  type AffiliateUpdate,
  type CommissionType,
  formatInr,
  formatRate,
  type WalletEntry,
} from '@jeweller/api';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, Check, Copy, Save, Tag, Trash2, Wallet } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Rates, targetName, useCategories } from '../components/affiliates/Rates';
import { Referrals } from '../components/affiliates/Referrals';
import {
  AFFILIATE_STATUS,
  copy,
  LoadingRows,
  RateInput,
  Stat,
  StatusBadge,
  Tabs,
} from '../components/affiliates/shared';
import { Withdrawals } from '../components/affiliates/Withdrawals';
import { Pager } from '../components/ListControls';
import { IconBtn, Switch } from '../components/studio/fields';
import { ProductPicker } from '../components/studio/ProductPicker';
import {
  Badge,
  Card,
  cx,
  EmptyState,
  ErrorText,
  Field,
  PageHeader,
  PasswordInput,
  Segmented,
  Skeleton,
  Spinner,
  type Tone,
} from '../components/ui';
import { api } from '../lib/api';
import { formatDate, formatDateTime } from '../lib/format';

type Tab = 'settings' | 'rates' | 'products' | 'orders' | 'wallet' | 'withdrawals' | 'coupons';

const refreshAll = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('affiliate') });

export function AffiliatePage() {
  const { storefrontId = '', id = '' } = useParams();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') ?? 'settings') as Tab;
  const q = useQuery({
    queryKey: ['affiliate', storefrontId, id],
    queryFn: () => api.affiliates.get(storefrontId, id),
  });
  const status = useMutation({
    mutationFn: (s: 'ACTIVE' | 'SUSPENDED' | 'REJECTED') => api.affiliates.setStatus(storefrontId, id, s),
    onSuccess: (a) => {
      toast.success(`${a.name}: ${AFFILIATE_STATUS[a.status].label.toLowerCase()}`);
      void refreshAll(qc);
    },
  });
  const a = q.data;

  const back = (
    <Link
      to={`/affiliates?brand=${storefrontId}`}
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900"
    >
      <ArrowLeft className="size-4" /> All affiliates
    </Link>
  );
  if (!a)
    return (
      <>
        {back}
        {q.error ? <ErrorText error={q.error} /> : <Skeleton className="h-96 w-full" />}
      </>
    );

  const b = a.balance;
  return (
    <>
      {back}
      <PageHeader
        title={a.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{a.email}</span>
            <span className="font-mono text-xs">{a.code}</span>
            <StatusBadge of={AFFILIATE_STATUS} value={a.status} />
            {a.selfRegistered && <Badge>self-registered</Badge>}
          </span>
        }
        actions={
          <>
            {a.status === 'PENDING' && (
              <button
                type="button"
                className="btn-danger"
                disabled={status.isPending}
                onClick={() => status.mutate('REJECTED')}
              >
                Turn down
              </button>
            )}
            {a.status === 'ACTIVE' ? (
              <button
                type="button"
                className="btn-danger"
                disabled={status.isPending}
                onClick={() => status.mutate('SUSPENDED')}
              >
                <Ban className="size-4" /> Suspend
              </button>
            ) : (
              <button
                type="button"
                className="btn-gold"
                disabled={status.isPending}
                onClick={() => status.mutate('ACTIVE')}
              >
                <Check className="size-4" /> {a.status === 'PENDING' ? 'Approve' : 'Activate'}
              </button>
            )}
          </>
        }
      />
      <ErrorText error={status.error} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Wallet" value={formatInr(b.wallet)} note="Can be withdrawn" />
        <Stat label="Pending" value={formatInr(b.pending)} note="Not delivered, paid or past returns yet" />
        <Stat label="In review" value={formatInr(b.inReview)} note="Withdrawals to pay" highlight={b.inReview > 0} />
        <Stat label="Paid out" value={formatInr(b.paidOut)} note={`${formatInr(b.earned)} earned in all`} />
        <Stat label="Link clicks" value={b.clicks} note={`${b.orders} orders · ${formatInr(b.sales)}`} />
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={(t) => setParams({ tab: t }, { replace: true })}
        options={[
          { value: 'settings', label: 'Settings' },
          { value: 'rates', label: 'Commission rates' },
          { value: 'products', label: 'Assigned products', count: a.assignments },
          { value: 'orders', label: 'Orders' },
          { value: 'wallet', label: 'Wallet' },
          { value: 'withdrawals', label: 'Withdrawals' },
          { value: 'coupons', label: 'Coupons' },
        ]}
      />
      {tab === 'settings' && <SettingsTab storefrontId={storefrontId} a={a} />}
      {tab === 'rates' && <RatesTab storefrontId={storefrontId} a={a} />}
      {tab === 'products' && <ProductsTab storefrontId={storefrontId} a={a} />}
      {tab === 'orders' && <Referrals storefrontId={storefrontId} affiliateId={a.id} />}
      {tab === 'wallet' && <WalletTab storefrontId={storefrontId} a={a} />}
      {tab === 'withdrawals' && <Withdrawals storefrontId={storefrontId} affiliateId={a.id} />}
      {tab === 'coupons' && <CouponsTab storefrontId={storefrontId} a={a} />}
    </>
  );
}

const formOf = (a: AffiliateDetail) => ({
  name: a.name,
  email: a.email,
  phone: a.phone ?? '',
  channel: a.channel ?? '',
  code: a.code,
  ownRate: a.commissionType !== null,
  commissionType: a.commissionType ?? a.commission.type,
  commissionValue: (a.commissionValue ?? a.commission.value) as number | undefined,
  minWithdrawal: a.minWithdrawal?.toString() ?? '',
  internalNote: a.internalNote ?? '',
  payout: a.payout,
});

function SettingsTab({ storefrontId, a }: { storefrontId: string; a: AffiliateDetail }) {
  const qc = useQueryClient();
  const [f, setF] = useState(() => formOf(a));
  const [password, setPassword] = useState('');
  useEffect(() => setF(formOf(a)), [a]);
  const dirty = JSON.stringify(f) !== JSON.stringify(formOf(a));
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const setPayout = (patch: Partial<AffiliatePayout>) => set({ payout: { ...f.payout, ...patch } });

  const update = useMutation({
    mutationFn: (body: AffiliateUpdate) => api.affiliates.update(storefrontId, a.id, body),
    onSuccess: (saved, body) => {
      qc.setQueryData(['affiliate', storefrontId, a.id], saved);
      void qc.invalidateQueries({ queryKey: ['affiliates'] });
      if (body.password) setPassword('');
      toast.success(body.password ? 'New password set. They are signed out everywhere.' : 'Saved');
    },
  });
  const save = (e: FormEvent) => {
    e.preventDefault();
    update.mutate({
      name: f.name,
      email: f.email,
      phone: f.phone || null,
      channel: f.channel || null,
      code: f.code,
      commissionType: f.ownRate ? f.commissionType : null,
      commissionValue: f.ownRate ? (f.commissionValue ?? 0) : null,
      minWithdrawal: f.minWithdrawal === '' ? null : Number(f.minWithdrawal),
      internalNote: f.internalNote || null,
      payout: f.payout,
    });
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <form onSubmit={save} className="space-y-6 lg:col-span-2">
        <Card title="Profile and earning terms">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input
                className="input"
                required
                minLength={2}
                maxLength={80}
                value={f.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                className="input"
                type="email"
                required
                value={f.email}
                onChange={(e) => set({ email: e.target.value })}
              />
            </Field>
            <Field label="Phone">
              <input className="input" type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Field>
            <Field label="Where they promote">
              <input
                className="input"
                maxLength={200}
                value={f.channel}
                onChange={(e) => set({ channel: e.target.value })}
              />
            </Field>
            <Field label="Code" hint="Links already shared with the old code stop working if you change it">
              <input
                className="input font-mono uppercase"
                required
                maxLength={20}
                value={f.code}
                onChange={(e) => set({ code: e.target.value.toUpperCase() })}
              />
            </Field>
            <Field label="Minimum withdrawal (₹)" hint="Empty uses the program's minimum">
              <input
                className="input"
                type="number"
                min={0}
                placeholder={String(a.effectiveMinWithdrawal)}
                value={f.minWithdrawal}
                onChange={(e) => set({ minWithdrawal: e.target.value })}
              />
            </Field>
          </div>
          <div className="mt-5 space-y-4">
            <Switch
              label="Give them their own default commission"
              hint={a.commission.isDefault ? `Off uses the program's ${formatRate(a.commission)}` : undefined}
              checked={f.ownRate}
              onChange={(ownRate) => set({ ownRate })}
            />
            {f.ownRate && (
              <div className="max-w-sm">
                <RateInput
                  type={f.commissionType}
                  value={f.commissionValue}
                  onChange={(commissionType: CommissionType, commissionValue) =>
                    set({ commissionType, commissionValue })
                  }
                />
              </div>
            )}
            <Field label="Internal note" hint="Only your team sees this">
              <textarea
                className="input"
                rows={3}
                maxLength={2000}
                value={f.internalNote}
                onChange={(e) => set({ internalNote: e.target.value })}
              />
            </Field>
          </div>
        </Card>
        <Card title="Payout details">
          <p className="-mt-2 mb-4 text-sm text-ink-500">They fill these in from their panel. You can correct them.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ['upiId', 'UPI id'],
                ['accountName', 'Account name'],
                ['accountNumber', 'Account number'],
                ['ifsc', 'IFSC'],
                ['bankName', 'Bank'],
              ] as const
            ).map(([k, label]) => (
              <Field key={k} label={label}>
                <input className="input" value={f.payout[k]} onChange={(e) => setPayout({ [k]: e.target.value })} />
              </Field>
            ))}
          </div>
        </Card>
        <ErrorText error={update.error} />
        <button type="submit" className="btn-gold" disabled={!dirty || update.isPending}>
          {update.isPending ? <Spinner /> : <Save className="size-4" />} {dirty ? 'Save changes' : 'Saved'}
        </button>
      </form>

      <div className="space-y-6">
        <Card title="Share link">
          {a.link ? (
            <>
              <p className="rounded-xl bg-ivory px-3 py-2 font-mono text-xs break-all">{a.link}</p>
              <button type="button" className="btn-secondary mt-3 w-full" onClick={() => copy(a.link!, 'Link copied')}>
                <Copy className="size-4" /> Copy link
              </button>
              <p className="mt-3 text-xs text-ink-500">
                Adding ?ref={a.code} to any page of the website works the same way.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-500">Add a domain to this storefront to get a link.</p>
          )}
        </Card>
        <Card title="Dates">
          <dl className="space-y-2 text-sm">
            {(
              [
                ['Joined', a.createdAt],
                ['Approved', a.approvedAt],
                ['Last sign-in', a.lastLoginAt],
              ] as const
            ).map(([label, d]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-ink-500">{label}</dt>
                <dd>{d ? formatDate(d) : '—'}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Set a new password">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update.mutate({ password });
            }}
            className="space-y-3"
          >
            <PasswordInput
              aria-label="New password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit" className="btn-secondary w-full" disabled={password.length < 8 || update.isPending}>
              Set password
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}

const PRIORITY = [
  'Their rate for that product',
  'Their rate for its category',
  "The brand's rate for that product",
  "The brand's rate for its category",
  'Their own default commission',
  "The program's default commission",
];

function RatesTab({ storefrontId, a }: { storefrontId: string; a: AffiliateDetail }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Rates storefrontId={storefrontId} affiliateId={a.id} />
      </div>
      <Card title="Which rate applies">
        <p className="-mt-2 mb-3 text-sm text-ink-500">
          The first one that exists is used, for each piece in an order.
        </p>
        <ol className="space-y-2 text-sm">
          {PRIORITY.map((p, i) => (
            <li key={p} className="flex gap-3">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-gold-50 text-xs text-gold-700">
                {i + 1}
              </span>
              {p}
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-xl bg-ivory px-3 py-2 text-sm">
          Default for {a.name}: <strong className="font-medium">{formatRate(a.commission)}</strong>
        </p>
      </Card>
    </div>
  );
}

function ProductsTab({ storefrontId, a }: { storefrontId: string; a: AffiliateDetail }) {
  const qc = useQueryClient();
  const key = ['affiliate-assignments', a.id];
  const q = useQuery({ queryKey: key, queryFn: () => api.affiliates.assignments(storefrontId, a.id) });
  const categories = useCategories();
  const [by, setBy] = useState<'category' | 'product'>('category');
  const [picked, setPicked] = useState<string[]>([]);
  const [skus, setSkus] = useState<string[]>([]);
  const done = () => {
    setPicked([]);
    setSkus([]);
    void refreshAll(qc);
  };
  const add = useMutation({
    mutationFn: () =>
      api.affiliates.assign(storefrontId, a.id, by === 'category' ? { categoryIds: picked } : { productSkus: skus }),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: (assignment: string) => api.affiliates.unassign(storefrontId, a.id, assignment),
    onSuccess: done,
  });
  const taken = new Set(q.data?.map((x) => x.category?.id));

  return (
    <div className="space-y-6">
      <Card title="What they can earn on">
        <p className="-mt-2 mb-4 text-sm text-ink-500">
          {q.data?.length
            ? 'They earn only on these. Remove them all to open the whole catalogue again.'
            : 'They earn on the whole catalogue. Choose products or categories below to limit it.'}
        </p>
        {!!q.data?.length && (
          <ul className="divide-y divide-ink-100">
            {q.data.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{targetName(x)}</span>
                  <span className="text-xs text-ink-500">{x.product ? 'Product' : 'Whole category'}</span>
                </span>
                <IconBtn label="Remove" danger onClick={() => remove.mutate(x.id)}>
                  <Trash2 className="size-3.5" />
                </IconBtn>
              </li>
            ))}
          </ul>
        )}
        <ErrorText error={q.error ?? remove.error} />
      </Card>
      <Card title="Assign more">
        <div className="space-y-4">
          <Segmented
            value={by}
            onChange={setBy}
            options={[
              { value: 'category', label: 'Categories' },
              { value: 'product', label: 'Products' },
            ]}
          />
          {by === 'category' ? (
            <div className="flex flex-wrap gap-2">
              {categories.data
                ?.filter((c) => !taken.has(c.id))
                .map((c) => {
                  const on = picked.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])}
                      className={cx(
                        'rounded-full border px-3 py-1.5 text-sm transition',
                        on ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-white hover:border-ink-400',
                      )}
                    >
                      {c.name}
                    </button>
                  );
                })}
            </div>
          ) : (
            <ProductPicker skus={skus} onChange={setSkus} max={50} />
          )}
          <button
            type="button"
            className="btn-primary"
            disabled={add.isPending || !(by === 'category' ? picked : skus).length}
            onClick={() => add.mutate()}
          >
            {add.isPending && <Spinner />} Assign
          </button>
          <ErrorText error={add.error} />
        </div>
      </Card>
    </div>
  );
}

const ENTRY: Record<WalletEntry['kind'], { label: string; tone: Tone }> = {
  COMMISSION: { label: 'Commission', tone: 'good' },
  REVERSAL: { label: 'Reversed', tone: 'bad' },
  ADJUSTMENT: { label: 'Adjustment', tone: 'info' },
  WITHDRAWAL: { label: 'Withdrawal', tone: 'neutral' },
  WITHDRAWAL_RETURNED: { label: 'Returned', tone: 'gold' },
};

function WalletTab({ storefrontId, a }: { storefrontId: string; a: AffiliateDetail }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [direction, setDirection] = useState<'add' | 'take'>('add');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const q = useQuery({
    queryKey: ['affiliate-wallet', a.id, page],
    queryFn: () => api.affiliates.wallet(storefrontId, a.id, { page, pageSize: 25 }),
    placeholderData: keepPreviousData,
  });
  const adjust = useMutation({
    mutationFn: () =>
      api.affiliates.adjust(storefrontId, a.id, {
        amount: direction === 'add' ? Number(amount) : -Number(amount),
        note,
      }),
    onSuccess: () => {
      setAmount('');
      setNote('');
      toast.success('Wallet updated');
      void refreshAll(qc);
    },
  });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Card className="p-0! sm:p-0!">
          <ErrorText error={q.error} />
          {q.isPending ? (
            <LoadingRows />
          ) : !q.data?.items.length ? (
            <EmptyState icon={<Wallet className="size-5" />} title="Nothing in the wallet yet">
              Commission arrives here once an order is delivered and its return window is over.
            </EmptyState>
          ) : (
            <div className="table-wrap px-2 pb-2">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Details</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.items.map((e) => (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap text-ink-500">{formatDateTime(e.createdAt)}</td>
                      <td>
                        <StatusBadge of={ENTRY} value={e.kind} />
                      </td>
                      <td>
                        {e.note}
                        {e.createdBy && <span className="block text-xs text-ink-400">by {e.createdBy}</span>}
                      </td>
                      <td
                        className={cx(
                          'text-right font-medium whitespace-nowrap tabular-nums',
                          e.amount < 0 ? 'text-red-600' : 'text-emerald-700',
                        )}
                      >
                        {e.amount < 0 ? '−' : '+'}
                        {formatInr(Math.abs(e.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Pager page={page} pages={Math.ceil((q.data?.total ?? 0) / 25)} total={q.data?.total ?? 0} onPage={setPage} />
      </div>
      <Card title="Adjust the wallet">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adjust.mutate();
          }}
          className="space-y-4"
        >
          <Segmented
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'add', label: 'Add money' },
              { value: 'take', label: 'Take out' },
            ]}
          />
          <Field label="Amount (₹)">
            <input
              className="input"
              type="number"
              required
              min={0.01}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Reason" hint="The affiliate sees this">
            <input
              className="input"
              required
              minLength={3}
              maxLength={200}
              placeholder="e.g. Festival bonus"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <button type="submit" className="btn-primary w-full" disabled={adjust.isPending}>
            {adjust.isPending && <Spinner />} {direction === 'add' ? 'Add to wallet' : 'Take from wallet'}
          </button>
          <ErrorText error={adjust.error} />
        </form>
      </Card>
    </div>
  );
}

const COUPON: Record<string, { label: string; tone: Tone }> = {
  active: { label: 'Active', tone: 'good' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  paused: { label: 'Paused', tone: 'neutral' },
  ended: { label: 'Ended', tone: 'neutral' },
  used_up: { label: 'Used up', tone: 'warn' },
};

function CouponsTab({ storefrontId, a }: { storefrontId: string; a: AffiliateDetail }) {
  const qc = useQueryClient();
  const key = ['affiliate-coupons', a.id];
  const q = useQuery({ queryKey: key, queryFn: () => api.affiliates.coupons(storefrontId, a.id) });
  const toggle = useMutation({
    mutationFn: (c: { id: string; on: boolean }) => api.affiliates.setCouponActive(storefrontId, a.id, c.id, c.on),
    onSuccess: (list) => qc.setQueryData(key, list),
  });
  return (
    <Card className="p-0! sm:p-0!">
      <ErrorText error={q.error ?? toggle.error} />
      {q.isPending ? (
        <LoadingRows />
      ) : !q.data?.length ? (
        <EmptyState icon={<Tag className="size-5" />} title="No coupons yet">
          Affiliates make their own codes from their panel, when Program settings allow it.
        </EmptyState>
      ) : (
        <div className="table-wrap px-2 pb-2">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th className="text-right">Min order</th>
                <th>Valid until</th>
                <th className="text-right">Uses</th>
                <th className="text-right">Discount given</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data.map((c) => (
                <tr key={c.id}>
                  <td className="font-mono text-xs font-medium">{c.code}</td>
                  <td>{c.type === 'PERCENT' ? `${c.value}%` : formatInr(c.value)}</td>
                  <td className="text-right tabular-nums">{c.minOrder ? formatInr(c.minOrder) : '—'}</td>
                  <td className="text-ink-500">{c.endsAt ? formatDate(c.endsAt) : 'No end'}</td>
                  <td className="text-right tabular-nums">
                    {c.usedCount}
                    {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                  </td>
                  <td className="text-right tabular-nums">{formatInr(c.discountGiven)}</td>
                  <td>
                    <StatusBadge of={COUPON} value={c.status} />
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-ghost h-8"
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate({ id: c.id, on: !c.isActive })}
                    >
                      {c.isActive ? 'Pause' : 'Resume'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
