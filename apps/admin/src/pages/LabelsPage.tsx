import type { LabelConfig, LabelField, LabelItemsQuery, LabelTemplate } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Bold, Copy, ListPlus, Printer, ScanBarcode, Star, Trash2 } from 'lucide-react';
import { type KeyboardEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { toast } from 'sonner';
import { Label } from '../components/Label';
import {
  Badge,
  Card,
  cx,
  EmptyState,
  ErrorText,
  Field,
  PageHeader,
  Segmented,
  Skeleton,
  Spinner,
  Thumb,
} from '../components/ui';
import { api } from '../lib/api';
import { labelsFor, useCatalogueSettings } from '../lib/catalogue';
import { FIELD_LABELS, type LabelItem, SAMPLE_ITEM, SIZE_PRESETS, toLabelItem, withAllFields } from '../lib/labels';
import { normaliseCode } from '../lib/scan';
import { useSession } from '../lib/session';

export interface PrintRequest {
  /** Pieces to label; how many labels that takes depends on the brand. */
  items: { sku: string; pieces: number }[];
}

type Tab = 'print' | 'design';
interface Line {
  item: LabelItem;
  pieces: number;
}
/** Rows shown in the list; the rest are still printed. */
const SHOWN = 100;

export function LabelsPage() {
  const location = useLocation();
  const initial = (location.state as PrintRequest | null)?.items ?? [];
  const [tab, setTab] = useState<Tab>('print');
  const [lines, setLines] = useState<Line[]>([]);
  const templates = useQuery({ queryKey: ['label-templates'], queryFn: api.labelTemplates.list });
  // Items sent from Inventory, a product or a purchase.
  const sent = useQuery({
    queryKey: ['label-items', 'sent', initial],
    queryFn: () => api.labels.items({ codes: initial.map((i) => i.sku).join(',') }),
    enabled: initial.length > 0,
    staleTime: Number.POSITIVE_INFINITY,
  });
  useEffect(() => {
    if (!sent.data) return;
    const pieces = new Map<string, number>();
    for (const i of initial) pieces.set(i.sku, (pieces.get(i.sku) ?? 0) + i.pieces);
    setLines(sent.data.items.map((d) => ({ item: toLabelItem(d), pieces: pieces.get(d.sku) ?? 1 })));
  }, [sent.data]);

  return (
    <>
      <PageHeader
        title="Barcode labels"
        subtitle="Print, reprint and design the labels you stick on every piece. Scan them when billing."
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'print', label: 'Print' },
              { value: 'design', label: 'Design' },
            ]}
          />
        }
      />
      {templates.isPending || (initial.length > 0 && sent.isPending) ? (
        <Skeleton className="h-96 w-full" />
      ) : !templates.data?.length ? (
        <ErrorText error={templates.error ?? 'No label templates'} />
      ) : tab === 'print' ? (
        <PrintTab templates={templates.data} lines={lines} setLines={setLines} onDesign={() => setTab('design')} />
      ) : (
        <DesignTab templates={templates.data} sample={lines[0]?.item ?? SAMPLE_ITEM} />
      )}
    </>
  );
}

// ── Print ──

/** Adds lines, adding pieces to SKUs already in the list. */
function merge(cur: Line[], add: Line[]) {
  const at = new Map(cur.map((l, i) => [l.item.sku, i]));
  const next = [...cur];
  for (const l of add) {
    const i = at.get(l.item.sku);
    if (i === undefined) {
      at.set(l.item.sku, next.length);
      next.push(l);
    } else next[i] = { ...next[i], pieces: next[i].pieces + l.pieces };
  }
  return next;
}

function PrintTab({
  templates,
  lines,
  setLines,
  onDesign,
}: {
  templates: LabelTemplate[];
  lines: Line[];
  setLines: React.Dispatch<React.SetStateAction<Line[]>>;
  onDesign: () => void;
}) {
  const { storefronts } = useSession();
  const [templateId, setTemplateId] = useState(templates[0].id);
  const template = templates.find((t) => t.id === templateId) ?? templates[0];
  const { piecesPerLabel } = useCatalogueSettings();
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const brandId = picked === undefined ? template.config.priceStorefrontId : picked;
  const [showPrice, setShowPrice] = useState(true);
  /** Typed for this print only; otherwise the brand's setting. */
  const [perLabelTyped, setPerLabelTyped] = useState<string>();
  const perLabel = Number(perLabelTyped) || (brandId ? (piecesPerLabel[brandId] ?? 1) : 1);
  const pickBrand = (id: string | null) => {
    setPicked(id);
    setPerLabelTyped(undefined);
  };
  const [scan, setScan] = useState('');
  const [looking, setLooking] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const config: LabelConfig = {
    ...template.config,
    priceStorefrontId: showPrice ? brandId : null,
  };
  const brandName = storefronts.find((s) => s.id === brandId)?.name;
  const pieces = lines.reduce((s, l) => s + l.pieces, 0);
  // Each SKU is boxed on its own, so its part-filled box gets a label too.
  const labelCount = (per: number) => lines.reduce((s, l) => s + labelsFor(l.pieces, per), 0);
  const total = labelCount(perLabel);

  const onScanKey = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    // Several codes can be pasted at once, separated by spaces or commas.
    const codes = scan
      .split(/[\s,]+/)
      .map(normaliseCode)
      .filter(Boolean);
    setScan('');
    if (!codes.length) return;
    setLooking(true);
    try {
      // A product SKU (RG001) adds all its sizes; a variant SKU (RG001-02) adds just that one.
      const r = await api.labels.items({ codes: codes.join(',') });
      if (!r.items.length) toast.error(`No item with code ${codes.join(', ')}`);
      setLines((cur) =>
        merge(
          cur,
          r.items.map((d) => ({ item: toLabelItem(d), pieces: 1 })),
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not look that up');
    } finally {
      setLooking(false);
    }
  };

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    // Let the print sheet render before opening the dialog.
    const t = window.setTimeout(() => window.print(), 150);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, [printing]);

  const shown = showAll ? lines : lines.slice(0, SHOWN);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
      <div className="min-w-0 space-y-4">
        <BulkAdd onAdd={(add) => setLines((cur) => merge(cur, add))} />
        <Card
          title={`To print · ${lines.length.toLocaleString('en-IN')} item${lines.length === 1 ? '' : 's'}, ${pieces.toLocaleString('en-IN')} pcs → ${total.toLocaleString('en-IN')} label${total === 1 ? '' : 's'}`}
          action={
            lines.length > 0 && (
              <div className="flex gap-3 text-sm">
                <button
                  type="button"
                  className="font-medium text-gold-600 hover:text-gold-700"
                  onClick={() => setLines((cur) => cur.map((l) => ({ ...l, pieces: Math.max(1, l.item.stock) })))}
                >
                  Pieces = stock in hand
                </button>
                <button
                  type="button"
                  className="font-medium text-gold-600 hover:text-gold-700"
                  onClick={() => setLines((cur) => cur.map((l) => ({ ...l, pieces: 1 })))}
                >
                  1 each
                </button>
                <button type="button" className="text-ink-400 hover:text-red-600" onClick={() => setLines([])}>
                  Clear
                </button>
              </div>
            )
          }
        >
          <div className="relative mb-4">
            <ScanBarcode className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gold-600" />
            <input
              className="input h-11 pr-10 pl-11 font-mono"
              placeholder="Scan or type SKUs and press Enter (RG001 adds every size)"
              aria-label="Add items by SKU"
              value={scan}
              onChange={(e) => setScan(e.target.value)}
              onKeyDown={onScanKey}
            />
            {looking && (
              <span className="absolute top-1/2 right-3 -translate-y-1/2">
                <Spinner />
              </span>
            )}
          </div>
          {!lines.length ? (
            <EmptyState icon={<Printer className="size-5" />} title="Nothing to print yet">
              Add a whole category, a brand, new arrivals or a SKU range above, or scan SKUs one by one.
            </EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-ink-100">
                {shown.map(({ item, pieces }) => (
                  <li key={item.sku} className="flex items-center gap-3 py-2.5">
                    <Thumb url={item.imageUrl} className="size-10" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {item.name} {item.variant && <span className="text-ink-400">· {item.variant}</span>}
                      </p>
                      <p className="font-mono text-xs text-ink-400">
                        {item.sku} · {item.stock} in stock
                      </p>
                    </div>
                    <span className="text-xs whitespace-nowrap text-ink-500 tabular-nums">
                      {labelsFor(pieces, perLabel).toLocaleString('en-IN')} label
                      {labelsFor(pieces, perLabel) === 1 ? '' : 's'} for
                    </span>
                    <input
                      className="input w-20 text-center"
                      type="number"
                      min="1"
                      aria-label={`Pieces of ${item.sku}`}
                      value={pieces}
                      onChange={(e) =>
                        setLines((cur) =>
                          cur.map((l) =>
                            l.item.sku === item.sku
                              ? { ...l, pieces: Math.max(1, Math.floor(Number(e.target.value)) || 1) }
                              : l,
                          ),
                        )
                      }
                    />
                    <span className="text-xs text-ink-500">pcs</span>
                    <button
                      type="button"
                      className="btn-ghost size-9 px-0 text-ink-400 hover:text-red-600"
                      aria-label="Remove"
                      onClick={() => setLines((cur) => cur.filter((l) => l.item.sku !== item.sku))}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {lines.length > SHOWN && !showAll && (
                <button
                  type="button"
                  className="mt-3 w-full rounded-xl bg-ink-50 py-2.5 text-sm font-medium text-ink-600 hover:bg-ink-100"
                  onClick={() => setShowAll(true)}
                >
                  Showing {SHOWN} of {lines.length.toLocaleString('en-IN')} items · all are printed · show all
                </button>
              )}
            </>
          )}
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card>
          <div className="space-y-4">
            <Field label="Label design">
              <select className="input" value={template.id} onChange={(e) => setTemplateId(e.target.value)}>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.isDefault ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Labels for">
              <select className="input" value={brandId ?? ''} onChange={(e) => pickBrand(e.target.value || null)}>
                <option value="">No brand (no price)</option>
                {storefronts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            {brandId && (
              <label className="flex items-center gap-2 text-sm text-ink-700">
                <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
                Print the {brandName} price
              </label>
            )}
            <label className="flex items-center gap-2 text-sm text-ink-700">
              1 label per
              <input
                className="input h-9 w-20 text-center"
                type="number"
                min="1"
                step="1"
                aria-label="Pieces per label"
                value={perLabelTyped ?? perLabel}
                onChange={(e) => setPerLabelTyped(e.target.value)}
                onBlur={() => !perLabelTyped && setPerLabelTyped(undefined)}
              />
              pcs
            </label>
            {lines.length > 0 && Object.keys(piecesPerLabel).length > 0 && (
              <div className="rounded-xl bg-ivory p-3">
                <p className="mb-1.5 text-xs font-medium text-ink-500">Labels each brand needs</p>
                <ul className="space-y-0.5">
                  {storefronts.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={cx(
                          'flex w-full items-center justify-between rounded-lg px-2 py-1 text-sm hover:bg-white',
                          s.id === brandId && 'bg-white font-medium ring-1 ring-ink-200',
                        )}
                        onClick={() => pickBrand(s.id)}
                      >
                        <span>
                          {s.name}{' '}
                          <span className="text-xs font-normal text-ink-400">
                            1 per {piecesPerLabel[s.id] ?? 1} pcs
                          </span>
                        </span>
                        <span className="tabular-nums">
                          {labelCount(piecesPerLabel[s.id] ?? 1).toLocaleString('en-IN')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex min-h-36 items-center justify-center rounded-xl bg-[repeating-linear-gradient(45deg,var(--color-ink-100),var(--color-ink-100)_6px,var(--color-ivory)_6px,var(--color-ivory)_12px)] p-4">
              <div
                className="origin-center shadow-card ring-1 ring-ink-200"
                style={{ zoom: Math.min(2, 300 / (template.config.widthMm * 3.78)) }}
              >
                <Label config={config} item={lines[0]?.item ?? SAMPLE_ITEM} brandName={brandName} />
              </div>
            </div>
            <p className="text-xs text-ink-400">
              {config.widthMm} × {config.heightMm} mm ·{' '}
              {config.sheet === 'a4' ? `A4 sheet, ${config.columns} across` : 'label roll'}.{' '}
              <button type="button" className="font-medium text-gold-600 hover:text-gold-700" onClick={onDesign}>
                Change design
              </button>
            </p>
            <button type="button" className="btn-gold h-11 w-full" disabled={!total} onClick={() => setPrinting(true)}>
              <Printer className="size-4" /> Print {total ? total.toLocaleString('en-IN') : ''} label
              {total === 1 ? '' : 's'}
            </button>
          </div>
        </Card>
      </div>
      {printing && (
        <PrintSheet
          config={config}
          brandName={brandName}
          labels={lines.flatMap((l) => Array.from({ length: labelsFor(l.pieces, perLabel) }, () => l.item))}
        />
      )}
    </div>
  );
}

type PiecesMode = 'one' | 'stock';

/** Picks many items at once: a category, a brand's products, new arrivals, items in stock or a SKU range. */
function BulkAdd({ onAdd }: { onAdd: (lines: Line[]) => void }) {
  const { storefronts } = useSession();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const [f, setF] = useState<LabelItemsQuery>({ status: 'ACTIVE', inStock: true });
  const [mode, setMode] = useState<PiecesMode>('stock');
  const [adding, setAdding] = useState(false);
  const set = (patch: Partial<LabelItemsQuery>) => setF((cur) => ({ ...cur, ...patch }));
  const clean: LabelItemsQuery = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));
  const count = useQuery({
    queryKey: ['label-items', 'count', clean],
    queryFn: () => api.labels.items({ ...clean, countOnly: true }),
    placeholderData: (prev) => prev,
  });
  const n = count.data?.count ?? 0;
  const pieces = mode === 'one' ? n : (count.data?.stock ?? 0);

  const add = async () => {
    setAdding(true);
    try {
      const r = await api.labels.items(clean);
      onAdd(
        r.items
          .map((d) => ({ item: toLabelItem(d), pieces: mode === 'one' ? 1 : Math.max(0, d.stock) }))
          .filter((l) => l.pieces > 0),
      );
      toast.success(`Added ${r.items.length.toLocaleString('en-IN')} items`);
      if (r.truncated) toast.warning('Only the first 10,000 items were added. Narrow the filters to add the rest.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not add the items');
    } finally {
      setAdding(false);
    }
  };

  return (
    <Card title="Add many at once">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Field label="Category">
          <select className="input" value={f.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sold on">
          <select
            className="input"
            value={f.storefrontId ?? ''}
            onChange={(e) => set({ storefrontId: e.target.value })}
          >
            <option value="">Any brand</option>
            {storefronts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Added on or after">
          <input className="input" type="date" value={f.since ?? ''} onChange={(e) => set({ since: e.target.value })} />
        </Field>
        <Field label="SKU from">
          <input
            className="input font-mono uppercase placeholder:font-sans placeholder:normal-case"
            placeholder="e.g. RG001"
            value={f.skuFrom ?? ''}
            onChange={(e) => set({ skuFrom: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="SKU to">
          <input
            className="input font-mono uppercase placeholder:font-sans placeholder:normal-case"
            placeholder="e.g. RG150"
            value={f.skuTo ?? ''}
            onChange={(e) => set({ skuTo: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="Status">
          <select
            className="input"
            value={f.status ?? ''}
            onChange={(e) => set({ status: (e.target.value || undefined) as LabelItemsQuery['status'] })}
          >
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
            <option value="">Any status</option>
          </select>
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-ink-100 pt-4">
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={!!f.inStock}
            onChange={(e) => set({ inStock: e.target.checked || undefined })}
          />
          Only items in stock
        </label>
        <Segmented<PiecesMode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'stock', label: 'All pieces in stock' },
            { value: 'one', label: '1 label each' },
          ]}
        />
        <div className="ml-auto flex items-center gap-3">
          <span className={cx('text-sm tabular-nums text-ink-500', count.isFetching && 'opacity-60')}>
            {n.toLocaleString('en-IN')} items · {pieces.toLocaleString('en-IN')} pcs
          </span>
          <button type="button" className="btn-gold" disabled={!n || !pieces || adding} onClick={add}>
            {adding ? <Spinner /> : <ListPlus className="size-4" />} Add {n.toLocaleString('en-IN')} items
          </button>
        </div>
      </div>
    </Card>
  );
}

/** Renders only the labels for the printer, hiding the app while printing. */
function PrintSheet({ config, labels, brandName }: { config: LabelConfig; labels: LabelItem[]; brandName?: string }) {
  const roll = config.sheet === 'roll';
  const css = `
    @media screen { .print-root { display: none; } }
    @media print {
      body > *:not(.print-root) { display: none !important; }
      body { background: white !important; }
      .print-root { display: block; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @page { size: ${roll ? `${config.widthMm}mm ${config.heightMm}mm` : 'A4'}; margin: ${roll ? '0' : '8mm'}; }
      .print-root .label-page { break-after: page; }
      .print-root .label-grid { display: grid; grid-template-columns: repeat(${config.columns}, ${config.widthMm}mm); gap: 2mm; }
      .print-root .label-box { break-inside: avoid; }
    }`;
  return createPortal(
    <div className="print-root">
      <style>{css}</style>
      {roll ? (
        labels.map((item, i) => (
          <div key={i} className="label-page">
            <Label config={config} item={item} brandName={brandName} />
          </div>
        ))
      ) : (
        <div className="label-grid">
          {labels.map((item, i) => (
            <Label key={i} config={config} item={item} brandName={brandName} />
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}

// ── Design ──

function DesignTab({ templates, sample }: { templates: LabelTemplate[]; sample: LabelItem }) {
  const qc = useQueryClient();
  const { storefronts } = useSession();
  const [selectedId, setSelectedId] = useState(templates[0].id);
  const selected = templates.find((t) => t.id === selectedId) ?? templates[0];
  const [name, setName] = useState(selected.name);
  const [config, setConfig] = useState<LabelConfig>(withAllFields(selected.config));

  useEffect(() => {
    setName(selected.name);
    setConfig(withAllFields(selected.config));
  }, [selected]);

  const refresh = () => qc.invalidateQueries({ queryKey: ['label-templates'] });
  const save = useMutation({
    mutationFn: () => api.labelTemplates.update(selected.id, { name, config }),
    onSuccess: () => {
      void refresh();
      toast.success('Label design saved');
    },
  });
  const saveAsNew = useMutation({
    mutationFn: () => api.labelTemplates.create({ name: `${name} (copy)`, config }),
    onSuccess: (t) => {
      void refresh().then(() => setSelectedId(t.id));
      toast.success('Saved as a new design');
    },
  });
  const makeDefault = useMutation({
    mutationFn: () => api.labelTemplates.update(selected.id, { isDefault: true }),
    onSuccess: () => {
      void refresh();
      toast.success(`${selected.name} is now the default`);
    },
  });
  const remove = useMutation({
    mutationFn: () => api.labelTemplates.remove(selected.id),
    onSuccess: () => {
      void refresh().then(() => setSelectedId(templates.find((t) => t.id !== selected.id)?.id ?? ''));
      toast.success('Design deleted');
    },
  });

  const set = (patch: Partial<LabelConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const setField = (i: number, patch: Partial<LabelField>) =>
    set({ fields: config.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= config.fields.length) return;
    const fields = [...config.fields];
    [fields[i], fields[j]] = [fields[j], fields[i]];
    set({ fields });
  };
  const preset =
    SIZE_PRESETS.find((p) => p.widthMm === config.widthMm && p.heightMm === config.heightMm && p.sheet === config.sheet)
      ?.label ?? 'custom';
  const brandName = storefronts.find((s) => s.id === config.priceStorefrontId)?.name;
  const busy = save.isPending || saveAsNew.isPending || makeDefault.isPending || remove.isPending;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_26rem]">
      <div className="space-y-4">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={cx(
                'flex items-center gap-1.5 rounded-full px-4 py-2 text-sm whitespace-nowrap ring-1 transition',
                t.id === selected.id
                  ? 'bg-ink-900 text-white ring-ink-900'
                  : 'bg-white text-ink-600 ring-ink-200 hover:ring-ink-400',
              )}
            >
              {t.isDefault && <Star className="size-3.5 fill-current text-gold-400" />}
              {t.name}
            </button>
          ))}
        </div>

        <Card title="Size and layout">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Design name">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Label size">
              <select
                className="input"
                value={preset}
                onChange={(e) => {
                  const p = SIZE_PRESETS.find((x) => x.label === e.target.value);
                  if (p) set({ widthMm: p.widthMm, heightMm: p.heightMm, sheet: p.sheet, columns: p.columns });
                }}
              >
                {SIZE_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Custom size</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Width (mm)">
                <input
                  className="input"
                  type="number"
                  min="15"
                  max="150"
                  value={config.widthMm}
                  onChange={(e) => set({ widthMm: Number(e.target.value) })}
                />
              </Field>
              <Field label="Height (mm)">
                <input
                  className="input"
                  type="number"
                  min="10"
                  max="150"
                  value={config.heightMm}
                  onChange={(e) => set({ heightMm: Number(e.target.value) })}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Paper">
                <select
                  className="input"
                  value={config.sheet}
                  onChange={(e) => set({ sheet: e.target.value as LabelConfig['sheet'] })}
                >
                  <option value="roll">Label roll</option>
                  <option value="a4">A4 sheet</option>
                </select>
              </Field>
              {config.sheet === 'a4' ? (
                <Field label="Across">
                  <input
                    className="input"
                    type="number"
                    min="1"
                    max="6"
                    value={config.columns}
                    onChange={(e) => set({ columns: Number(e.target.value) })}
                  />
                </Field>
              ) : (
                <Field label="Margin (mm)">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    value={config.paddingMm}
                    onChange={(e) => set({ paddingMm: Number(e.target.value) })}
                  />
                </Field>
              )}
            </div>
            <Field label="Alignment">
              <Segmented
                value={config.align}
                onChange={(align) => set({ align })}
                options={[
                  { value: 'center', label: 'Centre' },
                  { value: 'left', label: 'Left' },
                ]}
              />
            </Field>
            <Field label="Default price on labels">
              <select
                className="input"
                value={config.priceStorefrontId ?? ''}
                onChange={(e) => set({ priceStorefrontId: e.target.value || null })}
              >
                <option value="">No price</option>
                {storefronts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} price
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Card>

        <Card title="Fields" action={<span className="text-xs text-ink-400">Tick to show, arrows to reorder</span>}>
          <ul className="space-y-2">
            {config.fields.map((f, i) => (
              <li
                key={f.key}
                className={cx(
                  'rounded-xl border p-3 transition',
                  f.show ? 'border-ink-200 bg-white' : 'border-dashed border-ink-200 bg-ivory',
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex min-w-40 flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="size-4 accent-gold-500"
                      checked={f.show}
                      onChange={(e) => setField(i, { show: e.target.checked })}
                    />
                    {FIELD_LABELS[f.key]}
                  </label>
                  {f.show && (
                    <>
                      {f.key !== 'barcode' && f.key !== 'name' && f.key !== 'brand' && (
                        <input
                          className="input h-9 w-32"
                          placeholder={
                            f.key === 'text'
                              ? 'Your text'
                              : f.key === 'price'
                                ? '₹'
                                : f.key === 'mrp'
                                  ? 'MRP'
                                  : 'Prefix'
                          }
                          aria-label={`${FIELD_LABELS[f.key]} text`}
                          value={f.text ?? ''}
                          onChange={(e) => setField(i, { text: e.target.value || undefined })}
                        />
                      )}
                      <label className="flex items-center gap-1.5 text-xs text-ink-500">
                        {f.key === 'barcode' ? 'Height mm' : 'Size pt'}
                        <input
                          className="input h-9 w-16 text-center"
                          type="number"
                          min="4"
                          max="40"
                          value={f.size}
                          onChange={(e) => setField(i, { size: Number(e.target.value) })}
                        />
                      </label>
                      {f.key === 'barcode' ? (
                        <label className="flex items-center gap-1.5 text-xs text-ink-500">
                          <input
                            type="checkbox"
                            className="accent-gold-500"
                            checked={f.showCode !== false}
                            onChange={(e) => setField(i, { showCode: e.target.checked })}
                          />
                          Code under bars
                        </label>
                      ) : (
                        <button
                          type="button"
                          className={cx(
                            'flex size-9 items-center justify-center rounded-lg ring-1',
                            f.bold ? 'bg-ink-900 text-white ring-ink-900' : 'text-ink-500 ring-ink-200',
                          )}
                          aria-label="Bold"
                          aria-pressed={f.bold}
                          onClick={() => setField(i, { bold: !f.bold })}
                        >
                          <Bold className="size-4" />
                        </button>
                      )}
                    </>
                  )}
                  <div className="ml-auto flex">
                    <button
                      type="button"
                      className="btn-ghost size-9 px-0"
                      aria-label="Move up"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      className="btn-ghost size-9 px-0"
                      aria-label="Move down"
                      disabled={i === config.fields.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card title="Preview" action={selected.isDefault ? <Badge tone="gold">Default</Badge> : undefined}>
          <div className="flex min-h-56 items-center justify-center rounded-xl bg-[repeating-linear-gradient(45deg,var(--color-ink-100),var(--color-ink-100)_6px,var(--color-ivory)_6px,var(--color-ivory)_12px)] p-4">
            <div
              className="shadow-card ring-1 ring-ink-200"
              style={{ zoom: Math.min(2.4, 340 / (config.widthMm * 3.78)) }}
            >
              <Label config={config} item={sample} brandName={brandName} />
            </div>
          </div>
          <p className="mt-3 text-xs text-ink-400">
            Shown with {sample.sku}. Actual size {config.widthMm} × {config.heightMm} mm.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="btn-gold col-span-2 h-11" disabled={busy} onClick={() => save.mutate()}>
              {save.isPending ? <Spinner /> : 'Save design'}
            </button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => saveAsNew.mutate()}>
              <Copy className="size-4" /> Save as new
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy || selected.isDefault}
              onClick={() => makeDefault.mutate()}
            >
              <Star className="size-4" /> Make default
            </button>
            {templates.length > 1 && (
              <button type="button" className="btn-danger col-span-2" disabled={busy} onClick={() => remove.mutate()}>
                <Trash2 className="size-4" /> Delete this design
              </button>
            )}
          </div>
          <ErrorText error={save.error ?? saveAsNew.error ?? makeDefault.error ?? remove.error} />
        </Card>
      </div>
    </div>
  );
}
