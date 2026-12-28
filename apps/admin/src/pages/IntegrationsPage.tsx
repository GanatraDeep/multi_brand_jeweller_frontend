import type { PhotoCatalogueSettings, CatalogueStep, IntegrationListItem, IntegrationPreset } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, Plug, Plus } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { DELIVERY, PerPageSelect } from '../components/CataloguePanel';
import { DeliveryLog } from '../components/DeliveryLog';
import {
  Badge,
  Card,
  Drawer,
  EmptyState,
  ErrorText,
  Field,
  PageHeader,
  Segmented,
  Skeleton,
  Spinner,
  Toggle,
} from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';

type Tab = 'integrations' | 'catalogue' | 'log';

export function IntegrationsPage() {
  const [tab, setTab] = useState<Tab>('integrations');
  const [picking, setPicking] = useState(false);
  const list = useQuery({ queryKey: ['integrations'], queryFn: api.integrations.list });
  const meta = useQuery({ queryKey: ['integration-meta'], queryFn: api.integrations.meta, staleTime: Infinity });

  return (
    <div>
      <PageHeader
        title="WhatsApp & APIs"
        subtitle="Send catalogues and order updates through WhatsApp or any other service."
        actions={
          <button type="button" className="btn-gold" onClick={() => setPicking(true)}>
            <Plus className="size-4" /> Add integration
          </button>
        }
      />
      <div className="mb-6">
        <Segmented<Tab>
          value={tab}
          options={[
            { value: 'integrations', label: 'Integrations' },
            { value: 'catalogue', label: 'Catalogue settings' },
            { value: 'log', label: 'Sent log' },
          ]}
          onChange={setTab}
        />
      </div>
      <ErrorText error={list.error ?? meta.error} />
      {list.data && !list.data.linksArePublic && tab !== 'log' && (
        <p className="mb-6 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          This system runs on a local address. WhatsApp and customers can only open catalogue links once it is on a
          server with a public https address.
        </p>
      )}
      {tab === 'integrations' && (
        <Card>
          {list.isPending && <Skeleton className="h-24 w-full" />}
          {list.data && !list.data.items.length && (
            <EmptyState
              icon={<Plug className="size-5" />}
              title="No integration yet"
              action={
                <button type="button" className="btn-gold" onClick={() => setPicking(true)}>
                  <Plus className="size-4" /> Add integration
                </button>
              }
            >
              Pick your WhatsApp provider or any API. Without one, staff can still send catalogues from their own
              WhatsApp.
            </EmptyState>
          )}
          <div className="space-y-3">
            {list.data?.items.map((i) => (
              <Row key={i.id} item={i} label={(e) => meta.data?.events.find((x) => x.name === e)?.label ?? e} />
            ))}
          </div>
        </Card>
      )}
      {tab === 'catalogue' && <CatalogueSettingsForm />}
      {tab === 'log' && (
        <Card>
          <DeliveryLog events={meta.data?.events ?? []} />
        </Card>
      )}
      <PresetDrawer open={picking} presets={meta.data?.presets ?? []} onClose={() => setPicking(false)} />
    </div>
  );
}

function Row({ item: i, label }: { item: IntegrationListItem; label: (event: string) => string }) {
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: (on: boolean) => api.integrations.setActive(i.id, on),
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: ['integrations'] });
      void qc.invalidateQueries({ queryKey: ['catalogue-channels'] });
      toast.success(`${saved.name} is ${saved.isActive ? 'on' : 'off'}`);
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-ink-200/70 p-4">
      <Toggle
        checked={i.isActive}
        disabled={toggle.isPending}
        onChange={(on) => toggle.mutate(on)}
        label={<span className="sr-only">{i.name} on or off</span>}
      />
      <Link to={`/settings/integrations/${i.id}`} className="group flex min-w-0 flex-1 items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink-900 group-hover:underline">{i.name}</p>
          <p className="mt-0.5 text-xs text-ink-500">
            {i.events.length ? `When: ${i.events.map(label).join(', ')}` : 'No events chosen, so it never runs'}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            Last 7 days: {i.week.sent} sent
            {i.week.failed > 0 && <span className="text-red-700"> · {i.week.failed} failed</span>}
            {i.week.waiting > 0 && ` · ${i.week.waiting} waiting`}
          </p>
        </div>
        {i.lastDelivery && (
          <span className="hidden text-right text-xs text-ink-500 sm:block">
            <Badge tone={DELIVERY[i.lastDelivery.status].tone}>{DELIVERY[i.lastDelivery.status].label}</Badge>
            <span className="mt-1 block">{formatDateTime(i.lastDelivery.createdAt)}</span>
          </span>
        )}
        <ChevronRight className="size-4 text-ink-400" />
      </Link>
    </div>
  );
}

function PresetDrawer({
  open,
  presets,
  onClose,
}: {
  open: boolean;
  presets: IntegrationPreset[];
  onClose: () => void;
}) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add integration"
      subtitle="Pick a starting point. You can change everything."
    >
      <div className="space-y-3">
        {presets.map((p) => (
          <Link
            key={p.key}
            to={`/settings/integrations/new?preset=${p.key}`}
            className="card block p-4 transition hover:border-gold-300"
          >
            <p className="font-medium text-ink-900">{p.name}</p>
            <p className="mt-1 text-sm text-ink-500">{p.description}</p>
          </Link>
        ))}
      </div>
    </Drawer>
  );
}

const STEPS: { value: CatalogueStep; label: string }[] = [
  { value: 'CREATED', label: 'As soon as the order is placed' },
  { value: 'PROCESSING', label: 'When processing starts' },
  { value: 'VERIFIED', label: 'When it is verified' },
  { value: 'PACKED', label: 'When it is packed' },
  { value: 'SHIPPED', label: 'When it is shipped' },
  { value: 'DELIVERED', label: 'When it is delivered' },
  { value: 'COMPLETED', label: 'When it is completed' },
];

function CatalogueSettingsForm() {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ['photo-catalogue-settings'], queryFn: api.catalogues.settings });
  const [form, setForm] = useState<PhotoCatalogueSettings | null>(null);
  useEffect(() => {
    if (settings.data) setForm(settings.data);
  }, [settings.data]);
  const save = useMutation({
    mutationFn: () => api.catalogues.saveSettings(form!),
    onSuccess: (s) => {
      qc.setQueryData(['photo-catalogue-settings'], s);
      toast.success('Catalogue settings saved');
    },
  });
  if (!form) return settings.error ? <ErrorText error={settings.error} /> : <Skeleton className="h-72 w-full" />;
  const set = (patch: Partial<PhotoCatalogueSettings>) => setForm({ ...form, ...patch });
  const setOption = (patch: Partial<PhotoCatalogueSettings['options']>) =>
    set({ options: { ...form.options, ...patch } });
  return (
    <Card title="Catalogue settings">
      <form
        className="space-y-6"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <p className="label">What a catalogue shows (staff can change it each time)</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Toggle
              checked={form.options.showPrices}
              onChange={(showPrices) => setOption({ showPrices })}
              label="Prices"
            />
            <Toggle
              checked={form.options.showQuantity}
              onChange={(showQuantity) => setOption({ showQuantity })}
              label="Quantities"
            />
            <Toggle
              checked={form.options.showTotal}
              onChange={(showTotal) => setOption({ showTotal })}
              label="Total amount"
              hint="Only when prices are shown"
            />
            <Toggle
              checked={form.options.groupByCategory}
              onChange={(groupByCategory) => setOption({ groupByCategory })}
              label="Group by category"
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Designs on a page">
            <PerPageSelect value={form.options.perPage} onChange={(perPage) => setOption({ perPage })} />
          </Field>
          <Field
            label="Send by itself"
            hint="Goes to customers with a phone number, through every active integration that listens to “Send a catalogue”."
          >
            <select
              className="input"
              value={form.autoSendAt ?? ''}
              onChange={(e) => set({ autoSendAt: (e.target.value || null) as CatalogueStep | null })}
            >
              <option value="">Off: staff send it by hand</option>
              {STEPS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          label="Message"
          hint="You can use {{customer.name}}, {{brand.name}}, {{catalogue.itemCount}} and {{order.number}}."
        >
          <textarea
            className="input"
            rows={3}
            required
            maxLength={1000}
            value={form.message}
            onChange={(e) => set({ message: e.target.value })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Largest PDF (MB)" hint="Bigger catalogues are split. WhatsApp allows up to 100 MB.">
            <input
              className="input"
              type="number"
              min={5}
              max={95}
              required
              value={form.maxFileMb}
              onChange={(e) => set({ maxFileMb: Number(e.target.value) })}
            />
          </Field>
          <Field label="Delete after (days)" hint="Links stop working then. Empty: keep forever.">
            <input
              className="input"
              type="number"
              min={1}
              max={3650}
              value={form.keepDays ?? ''}
              onChange={(e) => set({ keepDays: e.target.value ? Number(e.target.value) : null })}
            />
          </Field>
          <Field label="Country code" hint="Added to 10-digit numbers">
            <input
              className="input"
              inputMode="numeric"
              pattern="[1-9][0-9]{0,3}"
              required
              value={form.countryCode}
              onChange={(e) => set({ countryCode: e.target.value })}
            />
          </Field>
        </div>
        <ErrorText error={save.error} />
        <button type="submit" className="btn-gold" disabled={save.isPending}>
          {save.isPending && <Spinner />} Save settings
        </button>
      </form>
    </Card>
  );
}
