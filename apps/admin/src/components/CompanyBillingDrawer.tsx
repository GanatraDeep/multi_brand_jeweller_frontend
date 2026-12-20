import type { Company, CompanyBillingInput } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { Drawer, ErrorText, Field, Segmented, Spinner } from './ui';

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
>;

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
  const set = (k: keyof Form) => (e: { target: { value: string } }) =>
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
        gstRate: Number(f.gstRate || 0),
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
      title="GST and invoice details"
      subtitle="Printed on every invoice. Each company keeps its own GSTIN and invoice series."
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
          <Field label="GSTIN">
            <input
              className="input font-mono uppercase"
              maxLength={15}
              value={form.gstin}
              onChange={set('gstin')}
              placeholder="24ABCDE1234F1Z5"
            />
          </Field>
          <Field label="State" hint="Orders to other states get IGST">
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
          <Field label="HSN code">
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
          <span />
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
          <div className="sm:col-span-2">
            <ErrorText error={save.error} />
          </div>
        </form>
      )}
    </Drawer>
  );
}
