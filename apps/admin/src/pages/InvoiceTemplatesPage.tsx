import type {
  InvoiceDetail,
  InvoiceLayout,
  InvoiceRule,
  InvoiceTemplate,
  InvoiceTemplateSettings,
} from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { SingleImageField } from '../components/ImageUploader';
import { DEFAULT_TEMPLATE_SETTINGS, InvoiceDocument, PAPER_WIDTH } from '../components/InvoiceDocument';
import {
  Badge,
  BrandDot,
  cx,
  ErrorText,
  Field,
  PageHeader,
  Segmented,
  Skeleton,
  Spinner,
  Toggle,
} from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

const LAYOUTS: { value: InvoiceLayout; label: string; note: string }[] = [
  { value: 'CLASSIC', label: 'Classic', note: 'Bordered, formal GST layout' },
  { value: 'MODERN', label: 'Modern', note: 'Colour header band' },
  { value: 'MINIMAL', label: 'Minimal', note: 'Light lines, lots of air' },
  { value: 'THERMAL', label: 'Receipt', note: 'Narrow till slip' },
];

const PAPERS: { value: InvoiceTemplateSettings['paper']; label: string }[] = [
  { value: 'A4', label: 'A4' },
  { value: 'A5', label: 'A5' },
  { value: 'THERMAL_80', label: '80 mm roll' },
];

const SHOW: { key: keyof InvoiceTemplateSettings; label: string }[] = [
  { key: 'showSku', label: 'SKU column' },
  { key: 'showHsn', label: 'HSN code' },
  { key: 'showTaxColumns', label: 'Tax breakdown table' },
  { key: 'showDiscount', label: 'Discount column, even with no discount' },
  { key: 'showAmountInWords', label: 'Amount in words' },
  { key: 'showCustomerContact', label: 'Customer phone and email' },
  { key: 'showPaymentSummary', label: 'Payments and balance due' },
  { key: 'showBankDetails', label: 'Bank or UPI details' },
  { key: 'showTerms', label: 'Terms' },
  { key: 'showSignature', label: 'Signature box' },
];

const SWATCHES = ['#8f6d31', '#1f2937', '#9f1239', '#065f46', '#1e40af', '#6d28d9'];

/** A made-up invoice for previews, branded with the first storefront. */
function sampleInvoice(
  brand: { name: string; logoUrl: string | null; color: string | null },
  count = 3,
): InvoiceDetail {
  const designs = [
    { id: '1', sku: 'FZ-NK-0142', productName: 'Kundan choker set', quantity: 1, unitPrice: '4890', discount: '0' },
    {
      id: '2',
      sku: 'FZ-ER-0318',
      productName: 'Pearl jhumka earrings',
      quantity: 2,
      unitPrice: '1290',
      discount: '90',
    },
    {
      id: '3',
      sku: 'FZ-BG-0077',
      productName: 'Antique gold bangles (2.6)',
      quantity: 1,
      unitPrice: '2150',
      discount: '0',
    },
  ];
  const items = Array.from({ length: count }, (_, n) => ({ ...designs[n % designs.length]!, id: String(n) })).map(
    (i) => ({
      ...i,
      lineTotal: String(i.quantity * Number(i.unitPrice) - Number(i.discount)),
    }),
  );
  const discount = items.reduce((s, i) => s + Number(i.discount), 0);
  const total = items.reduce((s, i) => s + Number(i.lineTotal), 0);
  const taxable = Math.round((total / 1.03) * 100) / 100;
  const half = Math.round(((total - taxable) / 2) * 100) / 100;
  return {
    id: 'sample',
    companyId: 'sample',
    number: 'INV/26-27/00042',
    invoiceDate: new Date().toISOString(),
    seller: {
      brand: brand.name,
      name: `${brand.name} Jewels LLP`,
      gstin: '24ABCDE1234F1Z5',
      registrationLabel: 'GSTIN',
      taxScheme: 'GST',
      address: '204, Soni Bazaar, Rajkot 360001',
      state: 'Gujarat',
      phone: '+91 98250 12345',
      email: 'hello@example.com',
      hsnCode: '7117',
      bankDetails: 'HDFC Bank · A/c 50200012345678 · IFSC HDFC0001234',
      terms: 'Goods once sold will not be taken back. Subject to Rajkot jurisdiction.',
    },
    billTo: { name: 'Priya Mehta', phone: '+91 99099 88776', email: 'priya@example.com', address: 'Ahmedabad' },
    placeOfSupply: 'Gujarat',
    interState: false,
    taxRate: '3',
    taxableValue: String(taxable),
    cgst: String(half),
    sgst: String(Math.round((total - taxable - half) * 100) / 100),
    igst: '0',
    taxes: [
      { name: 'CGST', rate: 1.5, amount: half },
      { name: 'SGST', rate: 1.5, amount: Math.round((total - taxable - half) * 100) / 100 },
    ],
    title: 'Tax invoice',
    total: String(total),
    onHold: false,
    notes: null,
    status: 'PARTIAL',
    amountDue: total - 5000,
    company: { id: 'sample', name: brand.name },
    createdBy: { name: 'Admin' },
    brand,
    template: null,
    sale: {
      id: 'sample',
      number: 'SO-1042',
      total: String(total),
      amountPaid: '5000',
      paymentStatus: 'PARTIAL',
      status: 'COMPLETED',
      saleDate: new Date().toISOString(),
      subtotal: String(total + discount),
      discountTotal: String(discount),
      shippingTotal: '0',
      isCod: false,
      orderDiscountAmount: '0',
      paymentMethod: 'UPI',
      storefront: { name: brand.name },
      items,
      payments: [{ id: 'p1', amount: '5000', method: 'UPI', paidAt: new Date().toISOString(), reference: null }],
    },
  };
}

/** Renders a page-sized invoice shrunk to fit its box. */
function ScaledPreview({
  invoice,
  layout,
  settings,
  width,
  maxHeight,
}: {
  invoice: InvoiceDetail;
  layout: InvoiceLayout;
  settings: InvoiceTemplateSettings;
  width: number;
  maxHeight?: number;
}) {
  // 1mm ≈ 3.78px at 96 dpi.
  const pagePx = Number.parseFloat(PAPER_WIDTH[settings.paper]) * 3.78;
  const scale = Math.min(1, width / pagePx);
  return (
    <div className="relative mx-auto overflow-hidden" style={{ width: pagePx * scale, maxHeight }}>
      <div className="origin-top-left" style={{ width: pagePx, transform: `scale(${scale})` }}>
        <InvoiceDocument invoice={invoice} layout={layout} settings={settings} />
      </div>
    </div>
  );
}

type Draft = {
  id?: string;
  name: string;
  layout: InvoiceLayout;
  settings: InvoiceTemplateSettings;
  isDefault: boolean;
};

export function InvoiceTemplatesPage() {
  const qc = useQueryClient();
  const { storefronts, me } = useSession();
  const templates = useQuery({ queryKey: ['invoice-templates'], queryFn: api.invoiceTemplates.list });
  const [draft, setDraft] = useState<Draft | null>(null);
  const first = storefronts[0];
  const sample = useMemo(
    () =>
      sampleInvoice({
        name: first?.name ?? 'Your brand',
        logoUrl: first?.theme.logoUrl ?? null,
        color: first?.theme.colors?.primary ?? null,
      }),
    [first],
  );

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['invoice-templates'] });
    void qc.invalidateQueries({ queryKey: ['invoice'] });
  };
  const remove = useMutation({
    mutationFn: (t: InvoiceTemplate) => api.invoiceTemplates.remove(t.id),
    onSuccess: (_, t) => {
      refresh();
      toast.success(`Deleted ${t.name}`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not delete'),
  });
  const makeDefault = useMutation({
    mutationFn: (t: InvoiceTemplate) => api.invoiceTemplates.update(t.id, { isDefault: true }),
    onSuccess: (t) => {
      refresh();
      toast.success(`${t.name} is now the default`);
    },
  });

  if (draft)
    return (
      <TemplateEditor
        draft={draft}
        sample={sample}
        onClose={() => setDraft(null)}
        onSaved={() => {
          refresh();
          setDraft(null);
        }}
      />
    );

  const canEdit = me.isSuperAdmin;
  return (
    <div>
      <PageHeader
        title="Invoice templates"
        subtitle="Pick a design for each brand and customise what prints on it."
        actions={
          canEdit && (
            <button
              type="button"
              className="btn-gold"
              onClick={() =>
                setDraft({
                  name: 'New template',
                  layout: 'MODERN',
                  settings: DEFAULT_TEMPLATE_SETTINGS,
                  isDefault: false,
                })
              }
            >
              <Plus className="size-4" /> New template
            </button>
          )
        }
      />
      <ErrorText error={templates.error} />
      {templates.data && <BrandAssignments templates={templates.data} canEdit={canEdit} onSaved={refresh} />}

      <h2 className="hd mt-8 mb-3 text-lg font-semibold text-ink-900">Templates</h2>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {templates.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-[420px] w-full rounded-2xl" />)}
        {templates.data?.map((t) => (
          <article key={t.id} className="card flex flex-col p-0 sm:p-0">
            <button
              type="button"
              className="block h-[300px] overflow-hidden rounded-t-2xl bg-ink-50 px-6 pt-6 text-left"
              onClick={() => canEdit && setDraft({ ...t })}
              aria-label={`Preview ${t.name}`}
            >
              <ScaledPreview
                invoice={sample}
                layout={t.layout}
                settings={t.settings}
                width={t.settings.paper === 'THERMAL_80' ? 170 : 300}
              />
            </button>
            <div className="flex flex-1 flex-col gap-3 border-t border-ink-100 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-ink-900">{t.name}</h3>
                  <p className="text-xs text-ink-500">
                    {LAYOUTS.find((l) => l.value === t.layout)?.label} ·{' '}
                    {PAPERS.find((p) => p.value === t.settings.paper)?.label}
                  </p>
                </div>
                {t.isDefault && (
                  <Badge tone="gold">
                    <Star className="size-3" /> Default
                  </Badge>
                )}
              </div>
              <p className="min-h-5 text-xs text-ink-500">
                {t.storefronts.length
                  ? `Used by ${t.storefronts.map((s) => s.name).join(', ')}`
                  : t.isDefault
                    ? 'Used by brands without their own pick'
                    : 'Not used by any brand yet'}
              </p>
              {canEdit && (
                <div className="mt-auto flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary h-8 text-xs" onClick={() => setDraft({ ...t })}>
                    <Pencil className="size-3.5" /> Customise
                  </button>
                  <button
                    type="button"
                    className="btn-secondary h-8 text-xs"
                    onClick={() =>
                      setDraft({ name: `${t.name} copy`, layout: t.layout, settings: t.settings, isDefault: false })
                    }
                  >
                    <Copy className="size-3.5" /> Duplicate
                  </button>
                  {!t.isDefault && (
                    <>
                      <button
                        type="button"
                        className="btn-ghost h-8 text-xs"
                        onClick={() => makeDefault.mutate(t)}
                        disabled={makeDefault.isPending}
                      >
                        <Star className="size-3.5" /> Make default
                      </button>
                      <button
                        type="button"
                        className="btn-ghost h-8 text-xs text-rose-700"
                        onClick={() => remove.mutate(t)}
                        disabled={remove.isPending}
                      >
                        <Trash2 className="size-3.5" /> Delete
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/** One row per brand with the template it prints with. */
function BrandAssignments({
  templates,
  canEdit,
  onSaved,
}: {
  templates: InvoiceTemplate[];
  canEdit: boolean;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const { storefronts } = useSession();
  const current = useMemo(() => {
    const m: Record<string, string> = {};
    for (const t of templates) for (const s of t.storefronts) m[s.id] = t.id;
    return m;
  }, [templates]);
  const [picks, setPicks] = useState<Record<string, string>>(current);
  useEffect(() => setPicks(current), [current]);
  const dirty = storefronts.some((s) => (picks[s.id] ?? '') !== (current[s.id] ?? ''));
  const fallback = templates.find((t) => t.isDefault);

  const save = useMutation({
    mutationFn: () =>
      api.invoiceTemplates.assign(storefronts.map((s) => ({ storefrontId: s.id, templateId: picks[s.id] || null }))),
    onSuccess: () => {
      onSaved();
      void qc.invalidateQueries({ queryKey: ['storefronts'] });
      toast.success('Brand templates saved');
    },
  });

  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="hd text-lg font-semibold text-ink-900">Template for each brand</h2>
          <p className="text-sm text-ink-500">Every invoice for that brand prints with this design.</p>
        </div>
        {canEdit && (
          <button type="button" className="btn-gold" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Spinner /> : null} Save choices
          </button>
        )}
      </div>
      <div className="divide-y divide-ink-100">
        {storefronts.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandDot color={s.theme.colors?.primary} />
              <span className="font-medium text-ink-900">{s.name}</span>
              {s.company && s.company.name !== s.name && (
                <span className="truncate text-xs text-ink-400">{s.company.name}</span>
              )}
            </div>
            <select
              className="input h-9 w-full py-0 sm:w-64"
              value={picks[s.id] ?? ''}
              disabled={!canEdit}
              aria-label={`Template for ${s.name}`}
              onChange={(e) => setPicks((p) => ({ ...p, [s.id]: e.target.value }))}
            >
              <option value="">Default{fallback ? ` (${fallback.name})` : ''}</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <ErrorText error={save.error} />
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-ink-100 pb-5 last:border-0">
      <h3 className="text-xs font-semibold tracking-wide text-ink-500 uppercase">{title}</h3>
      {children}
    </section>
  );
}

function TemplateEditor({
  draft: initial,
  sample,
  onClose,
  onSaved,
}: {
  draft: Draft;
  sample: InvoiceDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [long, setLong] = useState(false);
  useEffect(() => {
    // Newer browsers return a promise from scrollTo; an effect must not return it.
    window.scrollTo({ top: 0 });
  }, []);
  const s = d.settings;
  const shown = useMemo(
    () => (long && sample.brand ? sampleInvoice(sample.brand, s.itemsPerPage + 5) : sample),
    [long, sample, s.itemsPerPage],
  );
  const set = <K extends keyof InvoiceTemplateSettings>(k: K, v: InvoiceTemplateSettings[K]) =>
    setD((x) => ({ ...x, settings: { ...x.settings, [k]: v } }));
  const text = (k: 'title' | 'headerNote' | 'footerNote') => (e: { target: { value: string } }) =>
    set(k, e.target.value || null);

  const save = useMutation({
    mutationFn: () => {
      const body = { name: d.name.trim() || 'Untitled', layout: d.layout, settings: d.settings };
      return d.id ? api.invoiceTemplates.update(d.id, body) : api.invoiceTemplates.create(body);
    },
    onSuccess: (t) => {
      toast.success(`Saved ${t.name}`);
      onSaved();
    },
  });

  const pickLayout = (layout: InvoiceLayout) =>
    setD((x) => ({
      ...x,
      layout,
      settings: {
        ...x.settings,
        // A receipt only makes sense on a roll; leaving the receipt goes back to A4.
        paper: layout === 'THERMAL' ? 'THERMAL_80' : x.settings.paper === 'THERMAL_80' ? 'A4' : x.settings.paper,
      },
    }));

  return (
    <div>
      <PageHeader
        title={d.id ? `Customise ${initial.name}` : 'New invoice template'}
        subtitle="Changes show on the sample invoice as you make them."
        actions={
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              <ArrowLeft className="size-4" /> Back
            </button>
            <button type="button" className="btn-gold" onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? <Spinner /> : null} Save template
            </button>
          </div>
        }
      />
      <ErrorText error={save.error} />
      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="card space-y-5 self-start p-5 sm:p-6 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <Field label="Template name">
            <input
              className="input"
              value={d.name}
              maxLength={60}
              onChange={(e) => setD({ ...d, name: e.target.value })}
            />
          </Field>
          <Section title="Layout">
            <div className="grid grid-cols-2 gap-2">
              {LAYOUTS.map((l) => (
                <button
                  key={l.value}
                  type="button"
                  onClick={() => pickLayout(l.value)}
                  className={cx(
                    'rounded-xl border p-3 text-left transition',
                    d.layout === l.value
                      ? 'border-gold-500 bg-gold-50 ring-1 ring-gold-500'
                      : 'border-ink-200 hover:border-ink-300',
                  )}
                >
                  <span className="block text-sm font-medium text-ink-900">{l.label}</span>
                  <span className="block text-xs text-ink-500">{l.note}</span>
                </button>
              ))}
            </div>
            {d.layout !== 'THERMAL' && (
              <div>
                <p className="label mb-1.5">Paper</p>
                <Segmented
                  value={s.paper}
                  onChange={(v) => set('paper', v)}
                  options={PAPERS.filter((p) => p.value !== 'THERMAL_80')}
                />
              </div>
            )}
          </Section>
          <Section title="Look">
            <div>
              <p className="label mb-1.5">Accent colour</p>
              <div className="flex flex-wrap items-center gap-2">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Accent ${c}`}
                    onClick={() => set('accentColor', c)}
                    className={cx(
                      'size-8 rounded-full ring-offset-2 transition',
                      s.accentColor.toLowerCase() === c ? 'ring-2 ring-ink-900' : 'ring-1 ring-ink-200',
                    )}
                    style={{ background: c }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom accent colour"
                  className="size-8 cursor-pointer rounded-full border border-ink-200 bg-white p-0.5"
                  value={s.accentColor}
                  onChange={(e) => set('accentColor', e.target.value)}
                />
              </div>
            </div>
            <div>
              <p className="label mb-1.5">Heading font</p>
              <Segmented
                value={s.font}
                onChange={(v) => set('font', v)}
                options={[
                  { value: 'serif', label: 'Elegant serif' },
                  { value: 'sans', label: 'Clean sans' },
                ]}
              />
            </div>
            <div>
              <p className="label mb-1.5">Logo</p>
              <Segmented
                value={s.logo}
                onChange={(v) => set('logo', v)}
                options={[
                  { value: 'brand', label: "Brand's logo" },
                  { value: 'custom', label: 'Upload' },
                  { value: 'none', label: 'None' },
                ]}
              />
              {s.logo === 'custom' && (
                <div className="mt-3">
                  <SingleImageField value={s.logoUrl ?? null} onChange={(url) => set('logoUrl', url)} />
                </div>
              )}
            </div>
          </Section>
          <Section title="Wording">
            <Field label="Document title" hint="Empty uses the tax setting, e.g. Tax invoice">
              <input className="input" maxLength={40} value={s.title ?? ''} onChange={text('title')} />
            </Field>
            <Field label="Note at the top" hint="e.g. a tagline or showroom hours">
              <input className="input" maxLength={200} value={s.headerNote ?? ''} onChange={text('headerNote')} />
            </Field>
            <Field label="Note at the bottom">
              <textarea
                className="input"
                rows={2}
                maxLength={300}
                value={s.footerNote ?? ''}
                onChange={text('footerNote')}
                placeholder="Thank you for shopping with us!"
              />
            </Field>
            <Field label="Signature label">
              <input
                className="input"
                maxLength={40}
                value={s.signatureLabel}
                onChange={(e) => set('signatureLabel', e.target.value)}
              />
            </Field>
          </Section>
          {d.layout !== 'THERMAL' && (
            <Section title="Pages">
              <Field
                label="SKUs per page"
                hint="Longer orders run on to more pages. Text shrinks a little if it has to."
              >
                <input
                  className="input"
                  type="number"
                  min={5}
                  max={60}
                  value={s.itemsPerPage || ''}
                  onChange={(e) => set('itemsPerPage', Math.min(60, Math.round(Number(e.target.value))))}
                  onBlur={() => set('itemsPerPage', Math.max(5, s.itemsPerPage || 20))}
                />
              </Field>
            </Section>
          )}
          <RulesEditor
            rules={s.rules}
            on={s.rulesOn}
            paged={d.layout !== 'THERMAL'}
            onChange={(rules) => set('rules', rules)}
            onPlace={(v) => set('rulesOn', v)}
          />
          <Section title="Show on the invoice">
            <div className="space-y-3">
              {SHOW.map((o) => (
                <Toggle key={o.key} label={o.label} checked={!!s[o.key]} onChange={(v) => set(o.key, v as never)} />
              ))}
            </div>
          </Section>
        </div>
        <div className="card overflow-x-auto bg-ink-50 p-4 sm:p-8">
          {d.layout !== 'THERMAL' && (
            <div className="mb-4 flex justify-center">
              <Segmented
                value={long ? 'long' : 'short'}
                onChange={(v) => setLong(v === 'long')}
                options={[
                  { value: 'short', label: 'Small order' },
                  { value: 'long', label: 'Order over two pages' },
                ]}
              />
            </div>
          )}
          <div className="mx-auto w-fit max-sm:mx-0">
            <InvoiceDocument invoice={shown} layout={d.layout} settings={s} />
          </div>
          <p className="mt-3 text-center text-xs text-ink-400">
            Sample invoice. Real invoices use each order and brand.
          </p>
        </div>
      </div>
    </div>
  );
}

const RULE_IDEAS: Pick<InvoiceRule, 'title' | 'text'>[] = [
  { title: 'No return', text: 'Goods once sold will not be taken back or exchanged.' },
  { title: 'Damage claims', text: 'Report any damage within 24 hours of delivery, with an unboxing video.' },
  { title: 'Colour and polish', text: 'Imitation jewellery. No guarantee on colour or polish.' },
];

/** Fixed rules printed on the invoice: titled sections the owner writes, hides and reorders. */
function RulesEditor({
  rules,
  on,
  paged,
  onChange,
  onPlace,
}: {
  rules: InvoiceRule[];
  on: InvoiceTemplateSettings['rulesOn'];
  paged: boolean;
  onChange: (r: InvoiceRule[]) => void;
  onPlace: (v: InvoiceTemplateSettings['rulesOn']) => void;
}) {
  const patch = (i: number, p: Partial<InvoiceRule>) => onChange(rules.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...rules];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    onChange(next);
  };
  const ideas = RULE_IDEAS.filter((x) => !rules.some((r) => r.title === x.title));
  const full = rules.length >= 10;
  return (
    <Section title="Rules">
      {!rules.length && (
        <p className="text-sm text-ink-500">Fixed rules such as “No return”, printed at the foot of the invoice.</p>
      )}
      {rules.map((r, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-ink-200 p-3">
          <div className="flex items-center gap-1">
            <input
              className="input h-9 font-medium"
              placeholder="Heading"
              aria-label={`Rule ${i + 1} heading`}
              maxLength={60}
              value={r.title}
              onChange={(e) => patch(i, { title: e.target.value })}
            />
            <button
              type="button"
              className="btn-ghost size-9 shrink-0 px-0"
              aria-label="Move up"
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp className="size-4" />
            </button>
            <button
              type="button"
              className="btn-ghost size-9 shrink-0 px-0"
              aria-label="Move down"
              disabled={i === rules.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown className="size-4" />
            </button>
            <button
              type="button"
              className="btn-ghost size-9 shrink-0 px-0 hover:text-red-600"
              aria-label="Delete rule"
              onClick={() => onChange(rules.filter((_, j) => j !== i))}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          <textarea
            className="input"
            rows={2}
            maxLength={1000}
            placeholder="What the rule says"
            aria-label={`Rule ${i + 1} text`}
            value={r.text}
            onChange={(e) => patch(i, { text: e.target.value })}
          />
          <Toggle label="Print this rule" checked={r.show} onChange={(show) => patch(i, { show })} />
        </div>
      ))}
      {!full && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-secondary h-8 text-xs"
            onClick={() => onChange([...rules, { title: '', text: '', show: true }])}
          >
            <Plus className="size-3.5" /> Add a rule
          </button>
          {ideas.map((x) => (
            <button
              key={x.title}
              type="button"
              className="btn-ghost h-8 text-xs"
              onClick={() => onChange([...rules, { ...x, show: true }])}
            >
              + {x.title}
            </button>
          ))}
        </div>
      )}
      {paged && rules.length > 0 && (
        <Segmented
          value={on}
          onChange={onPlace}
          options={[
            { value: 'every', label: 'On every page' },
            { value: 'last', label: 'Last page only' },
          ]}
        />
      )}
    </Section>
  );
}
