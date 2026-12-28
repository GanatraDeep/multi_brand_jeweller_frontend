import type { CatalogueDetail, CatalogueInput, CatalogueOptions, DeliveryStatus } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, BookImage, Copy, ExternalLink, FileDown, MessageCircle, Send, Trash2 } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { Badge, ErrorText, Field, Spinner, type Tone, Toggle } from './ui';

export const DELIVERY: Record<DeliveryStatus, { label: string; tone: Tone }> = {
  QUEUED: { label: 'Waiting', tone: 'neutral' },
  SENDING: { label: 'Sending', tone: 'info' },
  RETRYING: { label: 'Trying again', tone: 'warn' },
  SENT: { label: 'Sent', tone: 'good' },
  FAILED: { label: 'Failed', tone: 'bad' },
  CANCELLED: { label: 'Stopped', tone: 'neutral' },
};

const count = (n: number) => n.toLocaleString('en-IN');
const megabytes = (bytes: number) => `${Math.max(0.1, bytes / 1048576).toFixed(1)} MB`;
/** The panel sits inside the order form; Enter in its boxes must not save the order. */
const noSubmit = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
};

/**
 * Makes a photo catalogue of an order's items and sends it on WhatsApp: by hand from the user's own WhatsApp,
 * or through an integration. Works for a saved order (`saleId`) or one still being taken (`draft`).
 */
export function CataloguePanel({
  companyId,
  storefrontId,
  saleId,
  draft,
  itemCount,
  onSent,
}: {
  companyId: string;
  storefrontId?: string;
  saleId?: string;
  draft?: () => Pick<CatalogueInput, 'items' | 'customerName' | 'customerPhone'>;
  itemCount: number;
  onSent?: () => void;
}) {
  const qc = useQueryClient();
  const [making, setMaking] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [changes, setChanges] = useState<Partial<CatalogueOptions>>({});
  const settings = useQuery({
    queryKey: ['photo-catalogue-settings'],
    queryFn: api.catalogues.settings,
    enabled: making,
  });
  const existing = useQuery({
    queryKey: ['catalogues', saleId],
    queryFn: () => api.catalogues.list(saleId),
    enabled: !!saleId,
  });
  const usable = existing.data?.filter((c) => !c.expired) ?? [];
  const currentId = openId ?? usable[0]?.id ?? null;
  const options = settings.data && { ...settings.data.options, ...changes };

  const create = useMutation({
    mutationFn: () =>
      api.catalogues.create({
        companyId,
        storefrontId: saleId ? undefined : storefrontId,
        saleId,
        ...draft?.(),
        options: options ?? undefined,
      }),
    onSuccess: (c) => {
      qc.setQueryData(['catalogue', c.id], c);
      if (saleId) void qc.invalidateQueries({ queryKey: ['catalogues', saleId] });
      setOpenId(c.id);
      setMaking(false);
    },
  });
  const set = (patch: Partial<CatalogueOptions>) => setChanges((o) => ({ ...o, ...patch }));

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only stops Enter from saving the surrounding order form
    <div className="rounded-xl bg-ivory px-4 py-3 text-sm ring-1 ring-ink-100" onKeyDown={noSubmit}>
      <div className="flex flex-wrap items-center gap-3">
        <BookImage className="size-4 text-ink-500" />
        <span className="flex-1 text-ink-700">
          <span className="font-medium text-ink-900">Photo catalogue</span>
          {!currentId && ' for the customer, to send on WhatsApp'}
        </span>
        {!making && (
          <button
            type="button"
            className="btn-secondary h-9"
            disabled={!itemCount || !companyId}
            title={itemCount ? undefined : 'Add items first'}
            onClick={() => setMaking(true)}
          >
            {currentId ? 'Make a new one' : 'Make catalogue'}
          </button>
        )}
      </div>

      {making && (
        <div className="mt-4 space-y-4 border-t border-ink-100 pt-4">
          <ErrorText error={settings.error} />
          {options ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Toggle
                  checked={options.showPrices}
                  onChange={(showPrices) => set({ showPrices })}
                  label="Show prices"
                />
                <Toggle
                  checked={options.showQuantity}
                  onChange={(showQuantity) => set({ showQuantity })}
                  label="Show quantities"
                />
                <Toggle
                  checked={options.showTotal && options.showPrices}
                  disabled={!options.showPrices}
                  onChange={(showTotal) => set({ showTotal })}
                  label="Show the total amount"
                />
                <Toggle
                  checked={options.groupByCategory}
                  onChange={(groupByCategory) => set({ groupByCategory })}
                  label="Group by category"
                />
              </div>
              <Field label="Designs on a page" className="max-w-52">
                <PerPageSelect value={options.perPage} onChange={(perPage) => set({ perPage })} />
              </Field>
            </>
          ) : (
            <Spinner />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-gold h-9"
              disabled={create.isPending || !options}
              onClick={() => create.mutate()}
            >
              {create.isPending ? <Spinner /> : <BookImage className="size-4" />} Make catalogue of {count(itemCount)}{' '}
              {itemCount === 1 ? 'design' : 'designs'}
            </button>
            <button type="button" className="btn-ghost h-9" onClick={() => setMaking(false)}>
              Cancel
            </button>
          </div>
          <ErrorText error={create.error} />
        </div>
      )}

      {!making && currentId && (
        <ReadyCatalogue
          key={currentId}
          id={currentId}
          storefrontId={storefrontId}
          onSent={onSent}
          onRemoved={() => {
            setOpenId(null);
            if (saleId) void qc.invalidateQueries({ queryKey: ['catalogues', saleId] });
          }}
        />
      )}
      {!making && usable.length > 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3 text-xs text-ink-500">
          Earlier:
          {usable
            .filter((c) => c.id !== currentId)
            .slice(0, 5)
            .map((c) => (
              <button key={c.id} type="button" className="underline hover:text-ink-900" onClick={() => setOpenId(c.id)}>
                {formatDateTime(c.createdAt)}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

export function PerPageSelect({
  value,
  onChange,
}: {
  value: CatalogueOptions['perPage'];
  onChange: (v: CatalogueOptions['perPage']) => void;
}) {
  return (
    <select
      className="input"
      value={value}
      onChange={(e) => onChange(Number(e.target.value) as CatalogueOptions['perPage'])}
    >
      <option value={6}>6 (large photos)</option>
      <option value={9}>9</option>
      <option value={12}>12</option>
      <option value={20}>20 (small photos)</option>
    </select>
  );
}

const isWaiting = (c: CatalogueDetail | undefined) => c?.status === 'QUEUED' || c?.status === 'BUILDING';
const isSending = (c: CatalogueDetail | undefined) =>
  c?.deliveries.some((d) => ['QUEUED', 'SENDING', 'RETRYING'].includes(d.status));

function ReadyCatalogue({
  id,
  storefrontId,
  onSent,
  onRemoved,
}: {
  id: string;
  storefrontId?: string;
  onSent?: () => void;
  onRemoved: () => void;
}) {
  const qc = useQueryClient();
  // After pressing Send the message takes a moment to appear in the list; keep looking for it.
  const [watchUntil, setWatchUntil] = useState(0);
  const query = useQuery({
    queryKey: ['catalogue', id],
    queryFn: () => api.catalogues.get(id),
    refetchInterval: (q) => {
      if (isWaiting(q.state.data)) return 1500;
      return isSending(q.state.data) || Date.now() < watchUntil ? 2500 : false;
    },
  });
  const settings = useQuery({ queryKey: ['photo-catalogue-settings'], queryFn: api.catalogues.settings });
  const channels = useQuery({ queryKey: ['catalogue-channels'], queryFn: api.catalogues.channels });
  const c = query.data;
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const filled = useRef(false);
  useEffect(() => {
    if (!c || filled.current) return;
    filled.current = true;
    setPhone(c.customerPhone ? `+${c.customerPhone}` : '');
    setMessage(c.message ?? '');
  }, [c]);

  const retry = useMutation({
    mutationFn: () => api.catalogues.retry(id, c!.companyId),
    onSuccess: (updated) => qc.setQueryData(['catalogue', id], updated),
  });
  const remove = useMutation({
    mutationFn: () => api.catalogues.remove(id, c!.companyId),
    onSuccess: () => {
      toast.success('Catalogue deleted; its link no longer works');
      onRemoved();
    },
  });
  const send = useMutation({
    mutationFn: (integrationId: string) =>
      api.catalogues.send(id, c!.companyId, { integrationId, phone, message: message.trim() || undefined }),
    onSuccess: (r) => {
      toast.success(`Catalogue on its way to +${r.phone}`);
      setWatchUntil(Date.now() + 15_000);
      void query.refetch();
      onSent?.();
    },
  });

  if (query.error) return <ErrorText error={query.error} />;
  if (!c) return <Spinner className="mt-3" />;
  if (isWaiting(c)) {
    const pct = Math.round((c.progress / Math.max(1, c.itemCount)) * 100);
    return (
      <div className="mt-4 border-t border-ink-100 pt-4">
        <p className="flex items-center gap-2">
          <Spinner />
          {c.status === 'QUEUED' ? 'Waiting to start' : pct >= 99 ? 'Putting the PDF together' : 'Preparing photos'}
          <span className="ml-auto tabular-nums">
            {count(c.progress)} of {count(c.itemCount)}
          </span>
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100">
          <div className="h-full rounded-full bg-gold-500 transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-ink-500">This runs on the server. You can keep working and come back.</p>
      </div>
    );
  }
  if (c.status === 'FAILED')
    return (
      <div className="mt-4 border-t border-ink-100 pt-4">
        <p className="text-red-700">The catalogue could not be made: {c.error}</p>
        <button
          type="button"
          className="btn-secondary mt-3 h-9"
          disabled={retry.isPending}
          onClick={() => retry.mutate()}
        >
          Try again
        </button>
        <ErrorText error={retry.error} />
      </div>
    );
  if (c.expired || !c.url)
    return <p className="mt-3 text-ink-500">This catalogue has expired. Make a new one to send it.</p>;

  const usable = (channels.data ?? []).filter(
    (ch) => !ch.storefrontIds.length || (storefrontId && ch.storefrontIds.includes(storefrontId)),
  );
  const digits = phone.replace(/\D/g, '');
  const waNumber =
    digits.length === 10 && !phone.trim().startsWith('+') ? `${settings.data?.countryCode ?? '91'}${digits}` : digits;
  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent([message.trim(), c.url].filter(Boolean).join('\n'))}`;
  const pages = c.files.reduce((s, f) => s + f.pages, 0);

  return (
    <div className="mt-4 space-y-4 border-t border-ink-100 pt-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="mr-auto">
          <span className="font-medium">{count(c.itemCount)} designs</span>
          <span className="text-ink-500">
            {' '}
            · {count(pages)} pages · {megabytes(c.files.reduce((s, f) => s + f.bytes, 0))} · made{' '}
            {formatDateTime(c.createdAt)}
            {c.views > 0 && ` · opened ${count(c.views)} ${c.views === 1 ? 'time' : 'times'}`}
          </span>
        </p>
        <button
          type="button"
          className="btn-ghost size-8 px-0 text-ink-400 hover:text-red-600"
          aria-label="Delete catalogue"
          title="Delete catalogue"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      {c.itemsWithoutPhoto > 0 && (
        <p className="flex items-start gap-2 text-xs text-amber-800">
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          {count(c.itemsWithoutPhoto)} {c.itemsWithoutPhoto === 1 ? 'design has' : 'designs have'} no photo and{' '}
          {c.itemsWithoutPhoto === 1 ? 'shows' : 'show'} an empty box.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <a className="btn-secondary h-9" href={c.url} target="_blank" rel="noreferrer">
          <ExternalLink className="size-4" /> Open
        </a>
        <button
          type="button"
          className="btn-secondary h-9"
          onClick={() =>
            navigator.clipboard.writeText(c.url!).then(
              () => toast.success('Link copied'),
              () => toast.error('Could not copy. Open it and copy the address.'),
            )
          }
        >
          <Copy className="size-4" /> Copy link
        </button>
        {c.files.map((f) => (
          <a key={f.url} className="btn-secondary h-9" href={f.url} target="_blank" rel="noreferrer">
            <FileDown className="size-4" /> PDF{f.parts > 1 && ` ${f.part} of ${f.parts}`}
          </a>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-[13rem_1fr]">
        <Field label="WhatsApp number">
          <input
            className="input"
            inputMode="tel"
            placeholder="98250 12345"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <Field label="Message">
          <textarea
            className="input"
            rows={2}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        {usable.map((ch) => (
          <button
            key={ch.id}
            type="button"
            className="btn-gold h-9"
            disabled={send.isPending || digits.length < 10}
            onClick={() => send.mutate(ch.id)}
          >
            {send.isPending && send.variables === ch.id ? <Spinner /> : <Send className="size-4" />} Send with {ch.name}
          </button>
        ))}
        <a className="btn-secondary h-9" href={waLink} target="_blank" rel="noreferrer">
          <MessageCircle className="size-4 text-emerald-600" /> Open in WhatsApp
        </a>
      </div>
      <p className="text-xs text-ink-500">
        {usable.length > 0 && '“Send with” delivers it straight away. '}“Open in WhatsApp” types the message and link
        into your own WhatsApp for you to send.
        {!c.linksArePublic && ' This system runs on a local address, so customers can’t open the link yet.'}
      </p>
      <ErrorText error={send.error ?? remove.error} />
      {c.deliveries.length > 0 && (
        <ul className="space-y-1.5 border-t border-ink-100 pt-3 text-xs">
          {c.deliveries.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 text-ink-600">
              <Badge tone={DELIVERY[d.status].tone}>{DELIVERY[d.status].label}</Badge>+{d.phone} · {d.integration.name}
              {d.parts > 1 && ` · part ${d.part} of ${d.parts}`} · {formatDateTime(d.createdAt)}
              {d.error && <span className="w-full text-red-700">{d.error}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
