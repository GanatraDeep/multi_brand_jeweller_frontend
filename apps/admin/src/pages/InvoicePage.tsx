import { formatInr, type InvoiceDetail } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileSpreadsheet, Mail, MessageCircle, PauseCircle, PlayCircle, Printer } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { DEFAULT_TEMPLATE_SETTINGS, InvoiceDocument, PAPER_WIDTH, pageCss } from '../components/InvoiceDocument';
import { saveBlob } from '../components/SheetImport';
import { Badge, ErrorText, PageHeader, Skeleton, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { INVOICE_STATUS } from './InvoicesPage';

/** The message sent with an invoice over WhatsApp or email. */
function shareText(inv: InvoiceDetail) {
  const lines = [
    `Invoice ${inv.number} from ${inv.seller.brand || inv.seller.name}`,
    `Order ${inv.sale.number}, ${inv.sale.items.reduce((s, i) => s + i.quantity, 0)} pcs`,
    `Total ${formatInr(inv.total)}`,
    inv.amountDue > 0 ? `Balance due ${formatInr(inv.amountDue)}` : 'Paid in full. Thank you!',
  ];
  if (inv.amountDue > 0 && inv.seller.bankDetails) lines.push(`Pay to: ${inv.seller.bankDetails}`);
  return lines.join('\n');
}

/** Indian mobile numbers get the 91 country code that wa.me needs. */
const waNumber = (phone?: string | null) => {
  const d = (phone ?? '').replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
};

export function InvoicePage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const invoice = useQuery({ queryKey: ['invoice', id], queryFn: () => api.invoices.get(id!) });
  const templates = useQuery({ queryKey: ['invoice-templates'], queryFn: api.invoiceTemplates.list });
  const [templateId, setTemplateId] = useState('');
  const inv = invoice.data;
  const picked = templates.data?.find((t) => t.id === templateId);
  const hold = useMutation({
    mutationFn: (onHold: boolean) => api.invoices.update(inv!.id, inv!.companyId, { onHold }),
    onSuccess: (u) => {
      qc.setQueryData(['invoice', id], u);
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      toast.success(u.onHold ? 'Invoice put on hold' : 'Invoice taken off hold');
    },
  });
  const excel = useMutation({
    mutationFn: () => api.invoices.xlsx(inv!.id),
    onSuccess: (blob) => saveBlob(blob, `${inv!.number.replaceAll('/', '-')}.xlsx`),
  });

  if (!inv) return <Skeleton className="h-[70vh] w-full" />;
  const phone = waNumber(inv.billTo.phone);
  const text = shareText(inv);

  return (
    <>
      <Link to="/invoices" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900">
        <ArrowLeft className="size-4" /> Invoices
      </Link>
      <PageHeader
        title={inv.number}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {inv.billTo.name} · {inv.company.name}
            <Badge tone={INVOICE_STATUS[inv.status].tone}>{INVOICE_STATUS[inv.status].label}</Badge>
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => hold.mutate(!inv.onHold)}
              disabled={hold.isPending}
            >
              {inv.onHold ? <PlayCircle className="size-4" /> : <PauseCircle className="size-4" />}
              {inv.onHold ? 'Take off hold' : 'Put on hold'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => excel.mutate()} disabled={excel.isPending}>
              {excel.isPending ? <Spinner /> : <FileSpreadsheet className="size-4" />} Excel
            </button>
            <a
              className="btn-secondary"
              href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="size-4" /> WhatsApp
            </a>
            <a
              className="btn-secondary"
              href={`mailto:${inv.billTo.email ?? ''}?subject=${encodeURIComponent(`Invoice ${inv.number}`)}&body=${encodeURIComponent(text)}`}
            >
              <Mail className="size-4" /> Email
            </a>
            <a
              className="btn-gold"
              href={`/print/invoice/${inv.id}${picked ? `?template=${picked.id}` : ''}`}
              target="_blank"
              rel="noreferrer"
            >
              <Printer className="size-4" /> Print or PDF
            </a>
          </div>
        }
      />
      <ErrorText error={hold.error ?? excel.error} />
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-ink-500">Template</span>
        <select className="input h-9 w-auto py-0" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          <option value="">{inv.template ? `${inv.template.name} (this brand's)` : 'Default'}</option>
          {templates.data
            ?.filter((t) => t.id !== inv.template?.id)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
        <Link to="/invoice-templates" className="text-gold-700 hover:underline">
          Edit templates
        </Link>
      </div>
      <div className="card overflow-x-auto bg-ink-50 p-4 sm:p-6">
        <div
          className="mx-auto shadow-card"
          style={{
            maxWidth: PAPER_WIDTH[(picked?.settings ?? inv.template?.settings ?? DEFAULT_TEMPLATE_SETTINGS).paper],
          }}
        >
          <InvoiceDocument invoice={inv} layout={picked?.layout} settings={picked?.settings} />
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-500">
        WhatsApp and Email open a ready message on this device. Attach the PDF from Print or PDF, and the Excel copy if
        the customer wants item details.
      </p>
    </>
  );
}

/** Bare invoice for printing or saving as PDF (choose Save as PDF in the print dialog). */
export function InvoicePrintPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const invoice = useQuery({ queryKey: ['invoice', id], queryFn: () => api.invoices.get(id!) });
  const templates = useQuery({
    queryKey: ['invoice-templates'],
    queryFn: api.invoiceTemplates.list,
    enabled: !!params.get('template'),
  });
  const inv = invoice.data;
  const picked = templates.data?.find((t) => t.id === params.get('template'));
  const settings = picked?.settings ?? inv?.template?.settings ?? DEFAULT_TEMPLATE_SETTINGS;
  return (
    <div className="min-h-screen bg-ink-100 py-8 print:bg-white print:py-0">
      <div
        className="mx-auto mb-4 flex justify-end px-4 print:hidden"
        style={{ maxWidth: PAPER_WIDTH[settings.paper] }}
      >
        <button type="button" className="btn-gold" onClick={() => window.print()} disabled={!inv}>
          <Printer className="size-4" /> Print or save as PDF
        </button>
      </div>
      <style>{pageCss(settings.paper)}</style>
      <div className="mx-auto shadow-pop print:shadow-none" style={{ maxWidth: PAPER_WIDTH[settings.paper] }}>
        {inv ? (
          <InvoiceDocument invoice={inv} layout={picked?.layout} settings={picked?.settings} />
        ) : (
          <Skeleton className="h-[297mm] w-full" />
        )}
      </div>
    </div>
  );
}
