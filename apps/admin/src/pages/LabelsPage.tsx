import type { LabelConfig, LabelField, LabelTemplate } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Bold, Copy, Printer, ScanBarcode, Star, Trash2 } from 'lucide-react';
import { type KeyboardEvent, useEffect, useMemo, useState } from 'react';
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
import { FIELD_LABELS, type LabelItem, labelIndex, SAMPLE_ITEM, SIZE_PRESETS, withAllFields } from '../lib/labels';
import { normaliseCode } from '../lib/scan';
import { useSession } from '../lib/session';

export interface PrintRequest {
  items: { sku: string; copies: number }[];
}

type Tab = 'print' | 'design';

export function LabelsPage() {
  const location = useLocation();
  const initial = (location.state as PrintRequest | null)?.items ?? [];
  const [tab, setTab] = useState<Tab>('print');
  const templates = useQuery({ queryKey: ['label-templates'], queryFn: api.labelTemplates.list });
  const products = useQuery({
    queryKey: ['products', 'all-for-lines'],
    queryFn: () => api.products.list({ pageSize: 200 }),
  });
  const index = useMemo(() => labelIndex(products.data?.items), [products.data]);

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
      {templates.isPending || products.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : !templates.data?.length ? (
        <ErrorText error={templates.error ?? 'No label templates'} />
      ) : tab === 'print' ? (
        <PrintTab templates={templates.data} index={index} initial={initial} onDesign={() => setTab('design')} />
      ) : (
        <DesignTab
          templates={templates.data}
          sample={index.get(initial[0]?.sku ?? '') ?? index.values().next().value ?? SAMPLE_ITEM}
        />
      )}
    </>
  );
}

// ── Print ──

function PrintTab({
  templates,
  index,
  initial,
  onDesign,
}: {
  templates: LabelTemplate[];
  index: Map<string, LabelItem>;
  initial: PrintRequest['items'];
  onDesign: () => void;
}) {
  const { storefronts } = useSession();
  const [templateId, setTemplateId] = useState(templates[0].id);
  const template = templates.find((t) => t.id === templateId) ?? templates[0];
  const [priceBrand, setPriceBrand] = useState<string | null | undefined>(undefined);
  const [items, setItems] = useState(initial.filter((i) => index.has(i.sku)));
  const [scan, setScan] = useState('');
  const [printing, setPrinting] = useState(false);

  const config: LabelConfig = {
    ...template.config,
    priceStorefrontId: priceBrand === undefined ? template.config.priceStorefrontId : priceBrand,
  };
  const brandName = storefronts.find((s) => s.id === config.priceStorefrontId)?.name;
  const total = items.reduce((s, i) => s + i.copies, 0);

  const add = (sku: string) =>
    setItems((cur) =>
      cur.some((i) => i.sku === sku)
        ? cur.map((i) => (i.sku === sku ? { ...i, copies: i.copies + 1 } : i))
        : [...cur, { sku, copies: 1 }],
    );

  const onScanKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = normaliseCode(scan);
    setScan('');
    if (!code) return;
    // A product SKU (RG001) adds all its sizes; a variant SKU (RG001-02) adds just that one.
    const matches = index.has(code) ? [code] : [...index.keys()].filter((k) => k.startsWith(`${code}-`));
    if (!matches.length) toast.error(`No item with code ${code}`);
    for (const m of matches) add(m);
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

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
      <Card
        title={`Items · ${total} label${total === 1 ? '' : 's'}`}
        action={
          items.length > 0 && (
            <div className="flex gap-3 text-sm">
              <button
                type="button"
                className="font-medium text-gold-600 hover:text-gold-700"
                onClick={() =>
                  setItems((cur) => cur.map((i) => ({ ...i, copies: Math.max(1, index.get(i.sku)?.stock ?? 1) })))
                }
              >
                Copies = stock in hand
              </button>
              <button type="button" className="text-ink-400 hover:text-red-600" onClick={() => setItems([])}>
                Clear
              </button>
            </div>
          )
        }
      >
        <div className="relative mb-4">
          <ScanBarcode className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gold-600" />
          <input
            className="input h-11 pl-11 font-mono"
            list="label-skus"
            placeholder="Scan or type a SKU and press Enter (RG001 adds every size)"
            aria-label="Add item by SKU"
            value={scan}
            onChange={(e) => setScan(e.target.value)}
            onKeyDown={onScanKey}
          />
          <datalist id="label-skus">
            {[...index.values()].map((i) => (
              <option key={i.sku} value={i.sku}>
                {i.name} {i.variant}
              </option>
            ))}
          </datalist>
        </div>
        {!items.length ? (
          <EmptyState icon={<Printer className="size-5" />} title="Nothing to print yet">
            Scan or type SKUs above, or select items on the Inventory page and choose Print labels.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-ink-100">
            {items.map((row) => {
              const info = index.get(row.sku);
              if (!info) return null;
              return (
                <li key={row.sku} className="flex items-center gap-3 py-2.5">
                  <Thumb url={info.imageUrl} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {info.name} {info.variant && <span className="text-ink-400">· {info.variant}</span>}
                    </p>
                    <p className="font-mono text-xs text-ink-400">
                      {row.sku} · {info.stock} in stock
                    </p>
                  </div>
                  <input
                    className="input w-20 text-center"
                    type="number"
                    min="1"
                    aria-label={`Copies of ${row.sku}`}
                    value={row.copies}
                    onChange={(e) =>
                      setItems((cur) =>
                        cur.map((i) =>
                          i.sku === row.sku ? { ...i, copies: Math.max(1, Number(e.target.value) || 1) } : i,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn-ghost size-9 px-0 text-ink-400 hover:text-red-600"
                    aria-label="Remove"
                    onClick={() => setItems((cur) => cur.filter((i) => i.sku !== row.sku))}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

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
            <Field label="Price shown">
              <select
                className="input"
                value={config.priceStorefrontId ?? ''}
                onChange={(e) => setPriceBrand(e.target.value || null)}
              >
                <option value="">No price</option>
                {storefronts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} price
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex min-h-36 items-center justify-center rounded-xl bg-[repeating-linear-gradient(45deg,var(--color-ink-100),var(--color-ink-100)_6px,var(--color-ivory)_6px,var(--color-ivory)_12px)] p-4">
              <div
                className="origin-center shadow-card ring-1 ring-ink-200"
                style={{ zoom: Math.min(2, 300 / (template.config.widthMm * 3.78)) }}
              >
                <Label config={config} item={index.get(items[0]?.sku ?? '') ?? SAMPLE_ITEM} brandName={brandName} />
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
              <Printer className="size-4" /> Print {total || ''} label{total === 1 ? '' : 's'}
            </button>
          </div>
        </Card>
      </div>
      {printing && (
        <PrintSheet
          config={config}
          brandName={brandName}
          labels={items.flatMap((i) => Array.from({ length: i.copies }, () => index.get(i.sku)!))}
        />
      )}
    </div>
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
