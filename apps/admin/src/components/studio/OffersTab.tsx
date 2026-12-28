import type { Discount, DiscountInput } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgePercent, Plus, Tag, Ticket, Trash2, Zap } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Badge, Card, cx, Drawer, EmptyState, ErrorText, Field, Segmented, Skeleton, Spinner, type Tone } from '../ui';
import { NumberField, Switch, Text } from './fields';
import { ProductPicker } from './ProductPicker';

const STATUS: Record<Discount['status'], { label: string; tone: Tone }> = {
  active: { label: 'Running', tone: 'good' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  ended: { label: 'Ended', tone: 'neutral' },
  paused: { label: 'Paused', tone: 'warn' },
  used_up: { label: 'Used up', tone: 'neutral' },
};

const blank = (kind: DiscountInput['kind']): DiscountInput => ({
  name: '',
  kind,
  code: kind === 'COUPON' ? '' : null,
  type: 'PERCENT',
  value: 10,
  maxDiscount: null,
  minOrder: null,
  minQuantity: null,
  scope: 'ALL',
  categorySlugs: [],
  productSkus: [],
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  perCustomerLimit: null,
  firstOrderOnly: false,
  combinesWithAutomatic: false,
  showOnSite: true,
  isActive: true,
});

const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function usage(d: Discount) {
  const used = `Used ${d.usedCount}${d.usageLimit ? ` of ${d.usageLimit}` : ''} time${d.usedCount === 1 && !d.usageLimit ? '' : 's'}`;
  const when =
    d.startsAt && new Date(d.startsAt) > new Date()
      ? `Starts ${formatDate(d.startsAt)}`
      : d.endsAt
        ? `${new Date(d.endsAt) > new Date() ? 'Ends' : 'Ended'} ${formatDate(d.endsAt)}`
        : 'No end date';
  return `${used} · ${when}`;
}

/** Coupon codes and automatic sales of one brand. */
export function OffersTab({
  storefrontId,
  categories,
}: {
  storefrontId: string;
  categories: { name: string; slug: string }[];
}) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['studio-discounts', storefrontId],
    queryFn: () => api.storefronts.discounts(storefrontId),
  });
  const [editing, setEditing] = useState<{ id: string | null; draft: DiscountInput } | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['studio-discounts', storefrontId] });

  const toggle = useMutation({
    mutationFn: (d: Discount) => api.storefronts.updateDiscount(storefrontId, d.id, { isActive: !d.isActive }),
    onSuccess: (d) => {
      void refresh();
      toast.success(d.isActive ? `${d.name} is on` : `${d.name} paused`);
    },
  });

  const open = (d: Discount) => {
    const {
      id,
      storefrontId: _s,
      usedCount: _u,
      summary: _sum,
      status: _st,
      createdAt: _c,
      updatedAt: _up,
      ...draft
    } = d;
    setEditing({ id, draft });
  };
  const list = q.data ?? [];
  const groups: { kind: DiscountInput['kind']; title: string; note: string; icon: typeof Ticket }[] = [
    {
      kind: 'AUTOMATIC',
      title: 'Automatic sales',
      note: 'Applied in the bag by themselves when the order qualifies. The biggest one wins.',
      icon: Zap,
    },
    {
      kind: 'COUPON',
      title: 'Coupon codes',
      note: 'Customers type the code at checkout. Share them on Instagram, WhatsApp or the announcement bar.',
      icon: Ticket,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setEditing({ id: null, draft: blank('AUTOMATIC') })}
        >
          <Zap className="size-4" /> New sale
        </button>
        <button type="button" className="btn-gold" onClick={() => setEditing({ id: null, draft: blank('COUPON') })}>
          <Plus className="size-4" /> New coupon
        </button>
      </div>
      <ErrorText error={q.error ?? toggle.error} />
      {!q.data ? (
        <Skeleton className="h-64 w-full" />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BadgePercent className="size-5" />}
            title="No offers yet"
            action={
              <button
                type="button"
                className="btn-gold"
                onClick={() => setEditing({ id: null, draft: blank('COUPON') })}
              >
                <Plus className="size-4" /> Create a coupon
              </button>
            }
          >
            Run a festive sale, give first-time buyers a welcome code or offer free shipping above an amount.
          </EmptyState>
        </Card>
      ) : (
        groups.map((g) => {
          const items = list.filter((d) => d.kind === g.kind);
          return (
            <Card key={g.kind} title={g.title}>
              <p className="-mt-2 mb-4 text-sm text-ink-500">{g.note}</p>
              {items.length === 0 ? (
                <p className="text-sm text-ink-400">None yet.</p>
              ) : (
                <div className="divide-y divide-ink-100 overflow-hidden rounded-xl border border-ink-200">
                  {items.map((d) => {
                    const st = STATUS[d.status];
                    return (
                      <div key={d.id} className="flex items-center gap-3 bg-white p-3 sm:p-4">
                        <button
                          type="button"
                          onClick={() => open(d)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-700">
                            <g.icon className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-medium text-ink-900">{d.name}</span>
                              {d.code && (
                                <span className="rounded-md border border-dashed border-ink-300 px-1.5 py-0.5 font-mono text-xs text-ink-700">
                                  {d.code}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-sm text-ink-600">{d.summary}</span>
                            <span className="mt-0.5 block truncate text-xs text-ink-400">{usage(d)}</span>
                          </span>
                        </button>
                        <Badge tone={st.tone}>{st.label}</Badge>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={d.isActive}
                          aria-label={d.isActive ? `Pause ${d.name}` : `Turn on ${d.name}`}
                          disabled={toggle.isPending}
                          onClick={() => toggle.mutate(d)}
                          className={cx(
                            'relative h-6 w-10 shrink-0 rounded-full transition',
                            d.isActive ? 'bg-ink-900' : 'bg-ink-200',
                          )}
                        >
                          <span
                            className={cx(
                              'absolute top-1 size-4 rounded-full bg-white transition-all',
                              d.isActive ? 'left-5' : 'left-1',
                            )}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })
      )}
      {editing && (
        <DiscountDrawer
          storefrontId={storefrontId}
          id={editing.id}
          initial={editing.draft}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => {
            void refresh();
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function DiscountDrawer({
  storefrontId,
  id,
  initial,
  categories,
  onClose,
  onSaved,
}: {
  storefrontId: string;
  id: string | null;
  initial: DiscountInput;
  categories: { name: string; slug: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [d, setD] = useState<DiscountInput>(initial);
  const set = (patch: Partial<DiscountInput>) => setD((x) => ({ ...x, ...patch }));
  const coupon = d.kind === 'COUPON';
  const save = useMutation({
    mutationFn: () =>
      id ? api.storefronts.updateDiscount(storefrontId, id, d) : api.storefronts.createDiscount(storefrontId, d),
    onSuccess: (x) => {
      toast.success(id ? `${x.name} saved` : `${x.name} created: ${x.summary}`);
      onSaved();
    },
  });
  const remove = useMutation({
    mutationFn: () => api.storefronts.removeDiscount(storefrontId, id!),
    onSuccess: () => {
      toast.success('Offer deleted');
      onSaved();
    },
  });

  return (
    <Drawer
      open
      onClose={onClose}
      title={id ? d.name || 'Offer' : coupon ? 'New coupon code' : 'New automatic sale'}
      subtitle={coupon ? 'Customers enter the code at checkout' : 'Applied in the bag automatically'}
      footer={
        <div className="flex items-center justify-between gap-3">
          {id ? (
            <button
              type="button"
              className="btn-ghost text-rose-700"
              disabled={remove.isPending}
              onClick={() => window.confirm(`Delete ${d.name}?`) && remove.mutate()}
            >
              <Trash2 className="size-4" /> Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-gold"
              disabled={save.isPending || !d.name.trim() || (coupon && !d.code)}
              onClick={() => save.mutate()}
            >
              {save.isPending && <Spinner />} {id ? 'Save' : 'Create'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        <ErrorText error={save.error ?? remove.error} />
        <section className="space-y-4">
          <Text
            label="Name"
            hint="Shown to customers, e.g. Diwali sale or Welcome offer"
            value={d.name}
            onChange={(name) => set({ name: name ?? '' })}
            max={80}
          />
          {coupon && (
            <Field label="Code" hint="Letters and numbers, 3 to 30 characters">
              <div className="flex gap-2">
                <input
                  className="input font-mono uppercase"
                  value={d.code ?? ''}
                  maxLength={30}
                  placeholder="SHINE20"
                  onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })}
                />
                <button
                  type="button"
                  className="btn-secondary shrink-0"
                  onClick={() => set({ code: Math.random().toString(36).slice(2, 10).toUpperCase() })}
                >
                  Generate
                </button>
              </div>
            </Field>
          )}
        </section>

        <section className="space-y-4">
          <p className="label">Discount</p>
          <Segmented
            value={d.type}
            onChange={(type) => set({ type, value: type === 'FREE_SHIPPING' ? 0 : d.value || 10 })}
            options={[
              { value: 'PERCENT', label: '% off' },
              { value: 'FIXED', label: '₹ off' },
              { value: 'FREE_SHIPPING', label: 'Free shipping' },
            ]}
          />
          {d.type !== 'FREE_SHIPPING' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label={d.type === 'PERCENT' ? 'Percent off' : 'Rupees off'}
                min={0}
                max={d.type === 'PERCENT' ? 100 : undefined}
                value={d.value}
                onChange={(value) => set({ value: value ?? 0 })}
              />
              {d.type === 'PERCENT' && (
                <NumberField
                  label="Most it can take off (₹)"
                  hint="Optional cap"
                  min={0}
                  value={d.maxDiscount ?? undefined}
                  onChange={(v) => set({ maxDiscount: v ?? null })}
                />
              )}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <p className="label">Applies to</p>
          <Segmented
            value={d.scope}
            onChange={(scope) => set({ scope })}
            options={[
              { value: 'ALL', label: 'Whole order' },
              { value: 'CATEGORIES', label: 'Categories' },
              { value: 'PRODUCTS', label: 'Chosen designs' },
            ]}
          />
          {d.scope === 'CATEGORIES' && (
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const on = d.categorySlugs.includes(c.slug);
                return (
                  <button
                    key={c.slug}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set({
                        categorySlugs: on ? d.categorySlugs.filter((s) => s !== c.slug) : [...d.categorySlugs, c.slug],
                      })
                    }
                    className={cx(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition',
                      on
                        ? 'border-ink-900 bg-ink-900 text-white'
                        : 'border-ink-200 bg-white text-ink-700 hover:border-ink-400',
                    )}
                  >
                    <Tag className="size-3.5" /> {c.name}
                  </button>
                );
              })}
            </div>
          )}
          {d.scope === 'PRODUCTS' && (
            <ProductPicker skus={d.productSkus} onChange={(productSkus) => set({ productSkus })} max={200} />
          )}
        </section>

        <section className="space-y-4">
          <p className="label">Conditions</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              label="Minimum order (₹)"
              hint={d.minOrder ? `Shoppers below ${inr(d.minOrder)} see how much more to add` : 'Optional'}
              min={0}
              value={d.minOrder ?? undefined}
              onChange={(v) => set({ minOrder: v ?? null })}
            />
            <NumberField
              label="Minimum items"
              hint="Optional, e.g. buy 3 or more"
              min={1}
              value={d.minQuantity ?? undefined}
              onChange={(v) => set({ minQuantity: v ?? null })}
            />
            <Field label="Starts">
              <input
                type="datetime-local"
                className="input"
                value={toLocalInput(d.startsAt)}
                onChange={(e) => set({ startsAt: fromLocalInput(e.target.value) })}
              />
            </Field>
            <Field label="Ends" hint="Leave empty to keep it running">
              <input
                type="datetime-local"
                className="input"
                value={toLocalInput(d.endsAt)}
                onChange={(e) => set({ endsAt: fromLocalInput(e.target.value) })}
              />
            </Field>
          </div>
          {coupon && (
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Total uses"
                hint="Optional, e.g. first 100 customers"
                min={1}
                value={d.usageLimit ?? undefined}
                onChange={(v) => set({ usageLimit: v ?? null })}
              />
              <NumberField
                label="Uses per customer"
                hint="Optional"
                min={1}
                value={d.perCustomerLimit ?? undefined}
                onChange={(v) => set({ perCustomerLimit: v ?? null })}
              />
            </div>
          )}
        </section>

        <section className="space-y-3">
          {coupon && (
            <>
              <Switch
                label="First order only"
                hint="Only customers who have not ordered before"
                checked={d.firstOrderOnly}
                onChange={(firstOrderOnly) => set({ firstOrderOnly })}
              />
              <Switch
                label="Also applies on top of a running sale"
                hint="Otherwise the customer gets whichever saves more"
                checked={d.combinesWithAutomatic}
                onChange={(combinesWithAutomatic) => set({ combinesWithAutomatic })}
              />
            </>
          )}
          <Switch
            label="Show on the website"
            hint={
              coupon
                ? 'Lists the code on the Offers page and product pages'
                : 'Lists the sale on the Offers page and product pages'
            }
            checked={d.showOnSite}
            onChange={(showOnSite) => set({ showOnSite })}
          />
          <Switch label="On" checked={d.isActive} onChange={(isActive) => set({ isActive })} />
        </section>
      </div>
    </Drawer>
  );
}
