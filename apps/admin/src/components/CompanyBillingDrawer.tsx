import type { Company, CompanyBillingInput, TaxConfig } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { Drawer, ErrorText, Field, Segmented, Spinner, Toggle } from './ui';

type Form = Record<
  | 'legalName'
  | 'gstin'
  | 'email'
  | 'phone'
  | 'address'
  | 'state'
  | 'invoicePrefix'
  | 'hsnCode'
  | 'bankDetails'
  | 'invoiceTerms'
  | 'gstRate',
  string
> & {
  scheme: TaxConfig['scheme'];
  autoEmail: boolean;
  registrationLabel: string;
  documentTitle: string;
  components: { name: string; rate: string }[];
};

const SCHEMES: { value: TaxConfig['scheme']; label: string }[] = [
  { value: 'GST', label: 'GST (India)' },
  { value: 'CUSTOM', label: 'Other taxes' },
  { value: 'NONE', label: 'No tax' },
];

const toForm = (c: Company): Form => ({
  legalName: c.legalName ?? '',
  gstin: c.gstin ?? '',
  email: c.email ?? '',
  phone: c.phone ?? '',
  address: c.address ?? '',
  state: c.state ?? '',
  invoicePrefix: c.invoicePrefix,
  hsnCode: c.hsnCode,
  bankDetails: c.bankDetails ?? '',
  invoiceTerms: c.invoiceTerms ?? '',
  gstRate: String(Number(c.gstRate)),
  scheme: c.taxConfig?.scheme ?? 'GST',
  autoEmail: c.invoiceAutoEmail ?? false,
  registrationLabel: c.taxConfig?.registrationLabel ?? '',
  documentTitle: c.taxConfig?.documentTitle ?? '',
  components: (c.taxConfig?.components ?? []).map((x) => ({ name: x.name, rate: String(x.rate) })),
});

/** Per-company details printed on invoices: legal name, GSTIN, state, GST rate, bank details and terms. */
export function CompanyBillingDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const companies = useQuery({ queryKey: ['companies'], queryFn: api.companies.list, enabled: open });
  const [companyId, setCompanyId] = useState('');
  const company = companies.data?.find((c) => c.id === companyId) ?? companies.data?.[0];
  const [form, setForm] = useState<Form | null>(null);
  useEffect(() => {
    if (company) setForm(toForm(company));
  }, [company]);
  const set = (k: Exclude<keyof Form, 'scheme' | 'components' | 'autoEmail'>) => (e: { target: { value: string } }) =>
    setForm((f) => (f ? { ...f, [k]: e.target.value } : f));

  const save = useMutation({
    mutationFn: () => {
      const f = form!;
      const orNull = (v: string) => v.trim() || null;
      const body: CompanyBillingInput = {
        legalName: orNull(f.legalName),
        gstin: orNull(f.gstin.toUpperCase()),
        email: orNull(f.email),
        phone: orNull(f.phone),
        address: orNull(f.address),
        state: orNull(f.state),
        invoicePrefix: f.invoicePrefix.trim().toUpperCase() || 'INV',
        hsnCode: f.hsnCode.trim() || '7117',
        bankDetails: orNull(f.bankDetails),
        invoiceTerms: orNull(f.invoiceTerms),
        invoiceAutoEmail: f.autoEmail,
        gstRate: Number(f.gstRate || 0),
        taxConfig: {
          scheme: f.scheme,
          registrationLabel: f.registrationLabel.trim() || undefined,
          documentTitle: f.documentTitle.trim() || undefined,
          components:
            f.scheme === 'CUSTOM'
              ? f.components
                  .filter((x) => x.name.trim())
                  .map((x) => ({ name: x.name.trim(), rate: Number(x.rate || 0) }))
              : [],
        },
      };
      return api.companies.update(company!.id, body);
    },
    onSuccess: (c) => {
      void qc.invalidateQueries({ queryKey: ['companies'] });
      toast.success(`Invoice details saved for ${c.name}`);
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Tax and invoice details"
      subtitle="Printed on every invoice. Each company keeps its own tax setup, registration number and invoice series."
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" form="company-billing" className="btn-gold" disabled={!form || save.isPending}>
            {save.isPending ? <Spinner /> : null} Save details
          </button>
        </div>
      }
    >
      {companies.data && companies.data.length > 1 && (
        <div className="mb-5 overflow-x-auto">
          <Segmented
            value={company?.id ?? ''}
            onChange={setCompanyId}
            options={companies.data.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
      )}
      {form && (
        <form id="company-billing" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Legal name" className="sm:col-span-2" hint="As registered for GST">
            <input className="input" value={form.legalName} onChange={set('legalName')} placeholder={company?.name} />
          </Field>
          <div className="sm:col-span-2">
            <p className="label mb-1.5">Tax type</p>
            <Segmented
              value={form.scheme}
              onChange={(v) => setForm((f) => (f ? { ...f, scheme: v as TaxConfig['scheme'] } : f))}
              options={SCHEMES}
            />
            <p className="mt-1.5 text-xs text-ink-500">
              {form.scheme === 'GST'
                ? 'CGST + SGST inside the state, IGST for other states.'
                : form.scheme === 'CUSTOM'
                  ? 'Set your own taxes, such as VAT, sales tax or a service levy.'
                  : 'Invoices print without any tax lines.'}{' '}
              Prices are treated as tax-inclusive.
            </p>
          </div>
          {form.scheme === 'CUSTOM' && (
            <div className="space-y-2 rounded-xl border border-ink-100 bg-ink-50/60 p-3 sm:col-span-2">
              <p className="label">Taxes included in prices</p>
              {form.components.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    className="input"
                    placeholder="Name, e.g. VAT"
                    value={c.name}
                    onChange={(e) =>
                      setForm((f) =>
                        f
                          ? {
                              ...f,
                              components: f.components.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                            }
                          : f,
                      )
                    }
                  />
                  <div className="relative w-32 shrink-0">
                    <input
                      className="input pr-7"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      aria-label="Rate"
                      value={c.rate}
                      onChange={(e) =>
                        setForm((f) =>
                          f
                            ? {
                                ...f,
                                components: f.components.map((x, j) => (j === i ? { ...x, rate: e.target.value } : x)),
                              }
                            : f,
                        )
                      }
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-400">
                      %
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost px-2"
                    aria-label="Remove tax"
                    onClick={() =>
                      setForm((f) => (f ? { ...f, components: f.components.filter((_, j) => j !== i) } : f))
                    }
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
              {form.components.length < 5 && (
                <button
                  type="button"
                  className="btn-secondary h-8 text-xs"
                  onClick={() =>
                    setForm((f) => (f ? { ...f, components: [...f.components, { name: '', rate: '' }] } : f))
                  }
                >
                  <Plus className="size-3.5" /> Add tax
                </button>
              )}
            </div>
          )}
          <Field
            label={form.scheme === 'GST' ? 'GSTIN' : 'Registration label'}
            hint={form.scheme === 'GST' ? undefined : 'e.g. VAT No., TRN, PAN'}
          >
            {form.scheme === 'GST' ? (
              <input
                className="input font-mono uppercase"
                maxLength={15}
                value={form.gstin}
                onChange={set('gstin')}
                placeholder="24ABCDE1234F1Z5"
              />
            ) : (
              <input
                className="input"
                maxLength={20}
                value={form.registrationLabel}
                onChange={set('registrationLabel')}
                placeholder="Tax reg. no."
              />
            )}
          </Field>
          {form.scheme !== 'GST' && (
            <Field label="Registration number">
              <input className="input font-mono uppercase" maxLength={30} value={form.gstin} onChange={set('gstin')} />
            </Field>
          )}
          <Field label="Document title" hint="Leave empty for the usual title">
            <input
              className="input"
              maxLength={40}
              value={form.documentTitle}
              onChange={set('documentTitle')}
              placeholder={form.scheme === 'GST' ? 'Tax invoice' : 'Invoice'}
            />
          </Field>
          <Field label="State" hint={form.scheme === 'GST' ? 'Orders to other states get IGST' : undefined}>
            <input className="input" value={form.state} onChange={set('state')} placeholder="e.g. Gujarat" />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <textarea className="input" rows={2} value={form.address} onChange={set('address')} />
          </Field>
          <Field label="Phone">
            <input className="input" value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="Email">
            <input className="input" type="email" value={form.email} onChange={set('email')} />
          </Field>
          {form.scheme === 'GST' && (
            <Field label="GST included in prices (%)" hint="3% for imitation jewellery; 0 prints a bill of supply">
              <input
                className="input"
                type="number"
                min="0"
                max="28"
                step="0.01"
                value={form.gstRate}
                onChange={set('gstRate')}
              />
            </Field>
          )}
          <Field label={form.scheme === 'GST' ? 'HSN code' : 'Item code (HSN)'}>
            <input className="input font-mono" value={form.hsnCode} onChange={set('hsnCode')} />
          </Field>
          <Field label="Invoice prefix" hint={`Numbers look like ${form.invoicePrefix || 'INV'}/26-27/00001`}>
            <input
              className="input font-mono uppercase"
              maxLength={6}
              value={form.invoicePrefix}
              onChange={set('invoicePrefix')}
            />
          </Field>
          <Field label="Bank or UPI details" className="sm:col-span-2" hint="Printed under Pay to">
            <textarea
              className="input"
              rows={2}
              value={form.bankDetails}
              onChange={set('bankDetails')}
              placeholder="HDFC Bank · A/c 50200012345678 · IFSC HDFC0001234 · UPI fezy@hdfcbank"
            />
          </Field>
          <Field label="Terms" className="sm:col-span-2">
            <textarea
              className="input"
              rows={2}
              value={form.invoiceTerms}
              onChange={set('invoiceTerms')}
              placeholder="Goods once sold will not be taken back. Subject to Rajkot jurisdiction."
            />
          </Field>
          <div className="rounded-xl bg-white p-4 ring-1 ring-ink-100 sm:col-span-2">
            <Toggle
              checked={form.autoEmail}
              onChange={(autoEmail) => setForm({ ...form, autoEmail })}
              label="Email every invoice to the customer automatically"
              hint="Sent as soon as the invoice is raised, from the Invoices mailbox, with an Excel of the order: customer details and every item with its photo. Customers without an email are skipped."
            />
          </div>
          <div className="sm:col-span-2">
            <ErrorText error={save.error} />
          </div>
        </form>
      )}
    </Drawer>
  );
}
