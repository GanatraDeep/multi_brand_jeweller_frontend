import { formatInr, type Sticker, type StickerTemplate } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, Pencil, Printer, Search, Truck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Pager } from '../components/ListControls';
import { ShipmentForm } from '../components/orders/ShipmentForm';
import { ShippingSticker } from '../components/ShippingSticker';
import { StickerDesigner } from '../components/StickerDesigner';
import { Badge, Card, Drawer, EmptyState, ErrorText, PageHeader, Segmented, Skeleton, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, statusTone, titleCase } from '../lib/format';
import { useSession } from '../lib/session';
import { parcelsOf, type PrintJob, templateFor } from '../lib/stickers';
import { useUrlPage } from '../lib/views';

const PAGE_SIZE = 50;

/** Shipping stickers: pick delivery orders and print them, or design how the stickers look. */
export function ShippingPage() {
  const { me } = useSession();
  const [tab, setTab] = useState<'print' | 'design'>('print');
  const templates = useQuery({ queryKey: ['sticker-templates'], queryFn: api.shipping.templates });
  return (
    <>
      <PageHeader
        title="Shipping stickers"
        subtitle="Filled in from each delivery order: address, cash to collect, courier and contents."
        actions={
          me.isSuperAdmin && (
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'print', label: 'Print' },
                { value: 'design', label: 'Design' },
              ]}
            />
          )
        }
      />
      <ErrorText error={templates.error} />
      {!templates.data ? (
        <Skeleton className="h-96 w-full" />
      ) : tab === 'design' ? (
        <StickerDesigner templates={templates.data} />
      ) : (
        <PrintTab templates={templates.data} />
      )}
    </>
  );
}

function PrintTab({ templates }: { templates: StickerTemplate[] }) {
  const qc = useQueryClient();
  const { scope, storefronts, scopedCompany } = useSession();
  const [params, setParams] = useSearchParams();
  const ids = params.get('ids') ?? '';
  const [show, setShow] = useState<'pending' | 'printed' | 'all'>('pending');
  const [storefrontId, setStorefrontId] = useState('');
  const [search, setSearch] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [total, setTotal] = useState<number>();
  const { page, pages, setPage } = useUrlPage(total, PAGE_SIZE);
  // Kept as whole stickers, so a selection survives moving between pages.
  const [picked, setPicked] = useState<Map<string, Sticker>>(new Map());
  const [printed, setPrinted] = useState<string[]>([]);
  const [editing, setEditing] = useState<Sticker | null>(null);

  const list = useQuery({
    queryKey: ['stickers', scope, ids, show, storefrontId, search, page],
    queryFn: () =>
      api.shipping.stickers(
        ids
          ? { ids }
          : {
              show,
              storefrontId: storefrontId || undefined,
              search: search || undefined,
              page,
              pageSize: PAGE_SIZE,
            },
      ),
    placeholderData: (prev) => prev,
  });
  const items = list.data?.items ?? [];
  useEffect(() => {
    if (!list.data) return;
    setTotal(list.data.total);
    setPicked((old) => {
      const next = new Map(old);
      for (const s of list.data.items) if (ids || next.has(s.id)) next.set(s.id, s);
      return next;
    });
  }, [list.data, ids]);

  const jobs = useMemo(() => [...picked.values()].flatMap(parcelsOf), [picked]);
  const forced = templates.find((t) => t.id === templateId);
  const allOnPage = items.length > 0 && items.every((s) => picked.has(s.id));
  const toggle = (rows: Sticker[], on: boolean) =>
    setPicked((old) => {
      const next = new Map(old);
      for (const s of rows) {
        if (on) next.set(s.id, s);
        else next.delete(s.id);
      }
      return next;
    });
  const filter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  const print = () => {
    window.print();
    // The browser doesn't say whether paper came out, so the person confirms it.
    setPrinted([...picked.keys()]);
  };
  const mark = useMutation({
    mutationFn: () => api.shipping.markPrinted(printed),
    onSuccess: (r) => {
      toast.success(`${r.printed} order${r.printed === 1 ? '' : 's'} marked as printed`);
      setPrinted([]);
      setPicked(new Map());
      if (ids) setParams({}, { replace: true });
      void qc.invalidateQueries({ queryKey: ['stickers'] });
      void qc.invalidateQueries({ queryKey: ['sale'] });
    },
  });
  const brands = scopedCompany ? storefronts.filter((s) => s.companyId === scopedCompany.id) : storefronts;
  const first = jobs[0];

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div>
        {printed.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-gold-50 px-4 py-3 text-sm ring-1 ring-gold-100">
            <span className="flex-1">Did the stickers print correctly?</span>
            <button type="button" className="btn-ghost h-9" onClick={() => setPrinted([])}>
              No, keep them
            </button>
            <button type="button" className="btn-primary h-9" disabled={mark.isPending} onClick={() => mark.mutate()}>
              {mark.isPending ? <Spinner /> : <CircleCheck className="size-4" />} Mark as printed
            </button>
          </div>
        )}
        <ErrorText error={list.error ?? mark.error} />
        <Card className="p-0 sm:p-0">
          {ids ? (
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 p-4 text-sm">
              Stickers for the chosen order
              <button
                type="button"
                className="btn-secondary h-9"
                onClick={() => {
                  setPicked(new Map());
                  setParams({}, { replace: true });
                }}
              >
                Show all delivery orders
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
              <Segmented
                value={show}
                onChange={filter(setShow)}
                options={[
                  { value: 'pending', label: 'To print' },
                  { value: 'printed', label: 'Printed' },
                  { value: 'all', label: 'All' },
                ]}
              />
              <select
                className="input w-auto"
                aria-label="Brand"
                value={storefrontId}
                onChange={(e) => filter(setStorefrontId)(e.target.value)}
              >
                <option value="">All brands</option>
                {brands.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <div className="relative min-w-52 flex-1">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
                <input
                  className="input pl-9"
                  placeholder="Order, customer, phone or tracking"
                  value={search}
                  onChange={(e) => filter(setSearch)(e.target.value)}
                />
              </div>
            </div>
          )}
          {list.isPending ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : !items.length ? (
            <EmptyState
              icon={<Truck className="size-5" />}
              title={show === 'pending' ? 'Nothing to print' : 'No delivery orders here'}
            >
              Website orders and staff orders with a delivery address appear here by themselves.
            </EmptyState>
          ) : (
            <>
              <label className="flex items-center gap-3 border-b border-ink-100 px-4 py-2.5 text-sm text-ink-500">
                <input
                  type="checkbox"
                  className="size-4 accent-gold-500"
                  checked={allOnPage}
                  onChange={(e) => toggle(items, e.target.checked)}
                />
                Select all on this page
              </label>
              <ul className="divide-y divide-ink-100">
                {items.map((s) => (
                  <li key={s.id} className="flex items-start gap-3 px-4 py-3">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0 accent-gold-500"
                      aria-label={`Select ${s.number}`}
                      checked={picked.has(s.id)}
                      onChange={(e) => toggle([s], e.target.checked)}
                    />
                    <div className="min-w-0 flex-1 text-sm sm:flex sm:items-start sm:justify-between sm:gap-3">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {s.to.name} <span className="font-normal text-ink-500">· {s.number}</span>
                        </p>
                        <p className="text-ink-500">
                          {s.to.city}, {s.to.state} {s.to.pincode} · {s.brand.name} · {formatDate(s.date)}
                        </p>
                        <p className="text-ink-500">
                          {s.courier || s.trackingNumber
                            ? [s.courier, s.trackingNumber].filter(Boolean).join(' · ')
                            : 'No courier yet'}
                          {s.packageCount > 1 && ` · ${s.packageCount} parcels`}
                        </p>
                        {!s.isCod && s.due > 0 && (
                          <p className="text-amber-700">
                            {formatInr(s.due)} is still unpaid, and this is not a cash-on-delivery order.
                          </p>
                        )}
                      </div>
                      <div className="mt-1.5 flex gap-1.5 sm:mt-0 sm:shrink-0 sm:flex-col sm:items-end">
                        <Badge tone={s.collect > 0 ? 'warn' : 'good'}>
                          {s.collect > 0 ? `COD ${formatInr(s.collect)}` : 'Prepaid'}
                        </Badge>
                        <Badge tone={statusTone(s.status)}>{titleCase(s.status)}</Badge>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost size-9 shrink-0 px-0"
                      aria-label={`Edit delivery details of ${s.number}`}
                      onClick={() => setEditing(s)}
                    >
                      <Pencil className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
        {!ids && <Pager page={page} pages={pages} total={total ?? 0} onPage={setPage} />}
      </div>

      <Card title="Print" className="self-start xl:sticky xl:top-24">
        <label className="block">
          <span className="label">Design</span>
          <select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            <option value="">Each brand's own design</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn-gold mt-4 h-11 w-full" disabled={!jobs.length} onClick={print}>
          <Printer className="size-4" /> Print {jobs.length || ''} sticker{jobs.length === 1 ? '' : 's'}
        </button>
        {first ? (
          <Preview job={first} template={forced ?? templateFor(templates, first.sticker)} />
        ) : (
          <p className="mt-4 text-sm text-ink-500">Tick the orders to print. The first one is previewed here.</p>
        )}
        {jobs.length > 0 && (
          <p className="mt-3 text-xs text-ink-500">
            In the print window, set margins to None and scale to 100%, on the paper size of the design.
          </p>
        )}
      </Card>

      <PrintSheets jobs={jobs} pick={(s) => forced ?? templateFor(templates, s)} />
      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Delivery for ${editing.number}` : ''}
        subtitle={
          editing && (
            <Link to={`/orders?search=${editing.number}`} className="hover:underline">
              Find this order
            </Link>
          )
        }
      >
        {editing && (
          <ShipmentForm
            order={{
              id: editing.id,
              companyId: editing.companyId,
              address: {
                ...editing.to,
                phone: editing.to.phone ?? '',
                line2: editing.to.line2 ?? '',
                landmark: editing.to.landmark ?? '',
              },
              courier: editing.courier,
              trackingNumber: editing.trackingNumber,
              packageCount: editing.packageCount,
              packageWeight: editing.packageWeight,
            }}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              void qc.invalidateQueries({ queryKey: ['stickers'] });
              void qc.invalidateQueries({ queryKey: ['sale'] });
            }}
          />
        )}
      </Drawer>
    </div>
  );
}

const PX_PER_MM = 96 / 25.4;

function Preview({ job, template }: { job: PrintJob; template: StickerTemplate }) {
  const { config } = template;
  const scale = Math.min(1, 300 / (config.widthMm * PX_PER_MM));
  return (
    <div
      className="mx-auto mt-4 overflow-hidden ring-1 ring-ink-200"
      style={{ width: config.widthMm * PX_PER_MM * scale, height: config.heightMm * PX_PER_MM * scale }}
    >
      <div className="w-fit origin-top-left" style={{ transform: `scale(${scale})` }}>
        <ShippingSticker config={config} sticker={job.sticker} parcel={job.parcel} />
      </div>
    </div>
  );
}

/**
 * The stickers as the printer sees them. Orders are grouped by design, and each design gets its own paper size,
 * so brands with different stickers can go out in one print.
 */
function PrintSheets({ jobs, pick }: { jobs: PrintJob[]; pick: (s: Sticker) => StickerTemplate }) {
  const groups = new Map<string, { template: StickerTemplate; jobs: PrintJob[] }>();
  for (const job of jobs) {
    const template = pick(job.sticker);
    if (!groups.has(template.id)) groups.set(template.id, { template, jobs: [] });
    groups.get(template.id)!.jobs.push(job);
  }
  const list = [...groups.values()];
  const css = `
    .sticker-print { position: absolute; left: -9999px; top: 0; visibility: hidden; }
    @media print {
      body > *:not(.sticker-print) { display: none !important; }
      body { background: white !important; }
      .sticker-print { position: static; visibility: visible; }
      .sticker-print .sticker-box { break-inside: avoid; }
      .sticker-print .one:not(:last-child), .sticker-print .group:not(:last-child) { break-after: page; }
      ${list
        .map(({ template: { config: c } }, i) =>
          c.sheet === 'roll'
            ? `@page sticker${i} { size: ${c.widthMm}mm ${c.heightMm}mm; margin: 0; }`
            : `@page sticker${i} { size: A4; margin: 6mm; }`,
        )
        .join('\n')}
    }`;
  return createPortal(
    <div className="sticker-print" aria-hidden="true">
      <style>{css}</style>
      {list.map(({ template: { id, config }, jobs: group }, i) => (
        <div
          key={id}
          className="group"
          style={
            config.sheet === 'a4'
              ? {
                  page: `sticker${i}`,
                  display: 'grid',
                  gridTemplateColumns: `repeat(${config.columns}, ${config.widthMm}mm)`,
                  gap: '1mm',
                }
              : { page: `sticker${i}` }
          }
        >
          {group.map((j) => (
            <div key={`${j.sticker.id}-${j.parcel}`} className={config.sheet === 'roll' ? 'one' : undefined}>
              <ShippingSticker config={config} sticker={j.sticker} parcel={j.parcel} />
            </div>
          ))}
        </div>
      ))}
    </div>,
    document.body,
  );
}
