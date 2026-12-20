import {
  formatInr,
  type InvoiceDetail,
  type InvoiceLayout,
  type InvoiceTemplateSettings,
  toNumber,
} from '@jeweller/api';
import type { CSSProperties, ReactNode } from 'react';
import { formatDate, titleCase } from '../lib/format';
import { rupeesInWords } from '../lib/words';
import { cx } from './ui';

export const DEFAULT_TEMPLATE_SETTINGS: InvoiceTemplateSettings = {
  paper: 'A4',
  accentColor: '#8f6d31',
  font: 'serif',
  logo: 'brand',
  logoUrl: null,
  title: null,
  headerNote: null,
  footerNote: null,
  signatureLabel: 'Authorised signatory',
  showSku: true,
  showHsn: true,
  showTaxColumns: true,
  showDiscount: false,
  showAmountInWords: true,
  showBankDetails: true,
  showPaymentSummary: true,
  showCustomerContact: true,
  showSignature: true,
  showTerms: true,
};

export const PAPER_WIDTH: Record<InvoiceTemplateSettings['paper'], string> = {
  A4: '210mm',
  A5: '148mm',
  THERMAL_80: '80mm',
};

/** CSS @page size for printing on the template's paper. */
export const pageCss = (paper: InvoiceTemplateSettings['paper']) =>
  paper === 'THERMAL_80'
    ? '@page { size: 80mm auto; margin: 3mm; }'
    : `@page { size: ${paper}; margin: ${paper === 'A5' ? 8 : 12}mm; }`;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Everything a layout needs, worked out once from the invoice. */
function prepare(inv: InvoiceDetail) {
  const rate = toNumber(inv.taxRate);
  // Invoices raised before tax lines were stored fall back to the GST columns.
  const taxes = inv.taxes?.length
    ? inv.taxes
    : rate > 0
      ? inv.interState
        ? [{ name: 'IGST', rate, amount: toNumber(inv.igst) }]
        : [
            { name: 'CGST', rate: rate / 2, amount: toNumber(inv.cgst) },
            { name: 'SGST', rate: rate / 2, amount: toNumber(inv.sgst) },
          ]
      : [];
  const taxed = taxes.length > 0;
  const lines = inv.sale.items.map((i) => {
    const amount = toNumber(i.lineTotal);
    const taxable = taxed ? r2((amount * 100) / (100 + rate)) : amount;
    return { ...i, amount, taxable, tax: r2(amount - taxable) };
  });
  return {
    rate,
    taxes,
    taxed,
    lines,
    qty: lines.reduce((a, l) => a + l.quantity, 0),
    paid: toNumber(inv.sale.amountPaid),
    regLabel: inv.seller.registrationLabel ?? 'GSTIN',
    buyerRegLabel: inv.seller.taxScheme && inv.seller.taxScheme !== 'GST' ? 'Tax No' : 'GSTIN',
  };
}

type Prepared = ReturnType<typeof prepare>;
interface LayoutProps {
  inv: InvoiceDetail;
  s: InvoiceTemplateSettings;
  p: Prepared;
  title: string;
  logo: string | null;
}

/**
 * The printable invoice in the chosen template. Prices include tax; each line shows its taxable value and tax
 * when the template asks for tax columns.
 */
export function InvoiceDocument({
  invoice: inv,
  layout,
  settings,
}: {
  invoice: InvoiceDetail;
  layout?: InvoiceLayout;
  settings?: InvoiceTemplateSettings;
}) {
  const s = settings ?? inv.template?.settings ?? DEFAULT_TEMPLATE_SETTINGS;
  const l = layout ?? inv.template?.layout ?? 'CLASSIC';
  const p = prepare(inv);
  const logo = s.logo === 'custom' ? (s.logoUrl ?? null) : s.logo === 'brand' ? (inv.brand?.logoUrl ?? null) : null;
  const title = s.title || inv.title || (p.taxed ? 'Tax invoice' : 'Bill of supply');
  const props = { inv, s, p, title, logo };
  const style = { '--accent': s.accentColor, maxWidth: PAPER_WIDTH[s.paper] } as CSSProperties;
  return (
    <article
      style={style}
      className={cx(
        'invoice mx-auto w-full bg-white text-ink-900 print:max-w-none',
        s.font === 'serif' ? '[&_.hd]:font-display' : '[&_.hd]:font-sans [&_.hd]:font-semibold',
        l === 'THERMAL'
          ? 'p-4 text-[11px] leading-snug'
          : s.paper === 'A5'
            ? 'p-6 text-[11px]'
            : 'p-8 text-[13px] sm:p-10',
        'leading-relaxed print:p-0',
      )}
    >
      {l === 'MODERN' ? (
        <Modern {...props} />
      ) : l === 'MINIMAL' ? (
        <Minimal {...props} />
      ) : l === 'THERMAL' ? (
        <Thermal {...props} />
      ) : (
        <Classic {...props} />
      )}
    </article>
  );
}

function Seller({ inv, s, p, logo, compact }: LayoutProps & { compact?: boolean }) {
  const x = inv.seller;
  return (
    <div className="flex min-w-0 gap-3">
      {logo && (
        <img src={logo} alt="" className={cx('shrink-0 rounded-lg object-contain', compact ? 'size-10' : 'size-14')} />
      )}
      <div className="min-w-0">
        <p className={cx('hd leading-tight', compact ? 'text-lg' : 'text-2xl')}>{x.name}</p>
        {x.brand && x.brand !== x.name && <p className="opacity-70">{inv.brand?.name ?? x.brand}</p>}
        {x.address && <p className="mt-1 whitespace-pre-line opacity-80">{x.address}</p>}
        <p className="opacity-80">{[x.state, x.phone, x.email].filter(Boolean).join(' · ')}</p>
        {x.gstin && (
          <p className="mt-1 font-medium">
            {p.regLabel} <span className="font-mono">{x.gstin}</span>
          </p>
        )}
        {s.headerNote && <p className="mt-1 italic opacity-80">{s.headerNote}</p>}
      </div>
    </div>
  );
}

function BillTo({ inv, s, p }: LayoutProps) {
  const b = inv.billTo;
  return (
    <div>
      <Caption>Bill to</Caption>
      <p className="mt-1 font-medium">{b.name}</p>
      {s.showCustomerContact && (
        <>
          {b.address && <p className="whitespace-pre-line text-ink-600">{b.address}</p>}
          <p className="text-ink-600">{[b.phone, b.email].filter(Boolean).join(' · ')}</p>
        </>
      )}
      {b.gstin && (
        <p className="mt-1">
          {p.buyerRegLabel} <span className="font-mono">{b.gstin}</span>
        </p>
      )}
    </div>
  );
}

function Supply({ inv, p }: LayoutProps) {
  if (!p.taxed && !inv.placeOfSupply) return null;
  return (
    <div className="sm:text-right">
      <Caption>Place of supply</Caption>
      <p className="mt-1 font-medium">{inv.placeOfSupply ?? '—'}</p>
      {p.taxed && <p className="text-ink-600">{p.taxes.map((t) => `${t.name} ${t.rate}%`).join(' + ')}</p>}
    </div>
  );
}

function Caption({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx('text-[10px] font-semibold tracking-[0.18em] text-ink-500 uppercase', className)}>{children}</p>
  );
}

function Items({ inv, s, p, headClass, rowClass }: LayoutProps & { headClass?: string; rowClass?: string }) {
  const cols = s.showTaxColumns && p.taxed;
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className={cx('text-left text-[10px] tracking-wider uppercase', headClass)}>
          <th className="py-2 pr-2 pl-1 font-semibold">#</th>
          <th className="py-2 pr-2 font-semibold">Item</th>
          {s.showHsn && <th className="py-2 pr-2 font-semibold">HSN</th>}
          <th className="py-2 pr-2 text-right font-semibold">Qty</th>
          <th className="py-2 pr-2 text-right font-semibold">Rate</th>
          {s.showDiscount && <th className="py-2 pr-2 text-right font-semibold">Disc.</th>}
          {cols && <th className="py-2 pr-2 text-right font-semibold">Taxable</th>}
          {cols && <th className="py-2 pr-2 text-right font-semibold">Tax</th>}
          <th className="py-2 pr-1 text-right font-semibold">Amount</th>
        </tr>
      </thead>
      <tbody>
        {p.lines.map((l, n) => (
          <tr key={l.id} className={cx('align-top', rowClass ?? 'border-b border-ink-100')}>
            <td className="py-2 pr-2 pl-1 text-ink-500">{n + 1}</td>
            <td className="py-2 pr-2">
              <p className="font-medium">{l.productName}</p>
              {s.showSku && <p className="font-mono text-[10px] text-ink-500">{l.sku}</p>}
            </td>
            {s.showHsn && <td className="py-2 pr-2 font-mono text-[11px]">{inv.seller.hsnCode}</td>}
            <td className="py-2 pr-2 text-right tabular-nums">{l.quantity}</td>
            <td className="py-2 pr-2 text-right tabular-nums">{formatInr(l.unitPrice)}</td>
            {s.showDiscount && <td className="py-2 pr-2 text-right tabular-nums">{formatInr(l.discount)}</td>}
            {cols && <td className="py-2 pr-2 text-right tabular-nums">{formatInr(l.taxable)}</td>}
            {cols && <td className="py-2 pr-2 text-right tabular-nums">{formatInr(l.tax)}</td>}
            <td className="py-2 pr-1 text-right font-medium tabular-nums">{formatInr(l.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Totals({ inv, s, p, accentRule }: LayoutProps & { accentRule?: boolean }) {
  return (
    <dl className="space-y-1 tabular-nums">
      {p.taxed && (
        <>
          <Row label="Taxable value" value={formatInr(inv.taxableValue)} />
          {p.taxes.map((t) => (
            <Row key={t.name} label={`${t.name} ${t.rate}%`} value={formatInr(t.amount)} />
          ))}
        </>
      )}
      <div
        className="flex justify-between border-t-2 pt-2 text-base font-semibold"
        style={{ borderColor: accentRule ? 'var(--accent)' : '#1c1917' }}
      >
        <dt>Total</dt>
        <dd>{formatInr(inv.total)}</dd>
      </div>
      {s.showPaymentSummary && (
        <>
          <Row
            label={`Paid${p.paid > 0 && inv.sale.paymentMethod ? ` (${titleCase(inv.sale.paymentMethod)})` : ''}`}
            value={formatInr(p.paid)}
          />
          <Row label="Balance due" value={formatInr(inv.amountDue)} strong={inv.amountDue > 0} />
        </>
      )}
    </dl>
  );
}

function Notes({ inv, s, p }: LayoutProps) {
  return (
    <div className="space-y-3">
      <p className="text-ink-600">
        {p.qty} piece{p.qty === 1 ? '' : 's'}
        {s.showAmountInWords && (
          <>
            {' · '}
            <span className="italic">{rupeesInWords(toNumber(inv.total))}</span>
          </>
        )}
      </p>
      {s.showBankDetails && inv.seller.bankDetails && (
        <div>
          <Caption>Pay to</Caption>
          <p className="whitespace-pre-line">{inv.seller.bankDetails}</p>
        </div>
      )}
      {inv.notes && <p className="whitespace-pre-line text-ink-600">{inv.notes}</p>}
    </div>
  );
}

function Footer({ inv, s }: LayoutProps) {
  const terms = s.footerNote || inv.seller.terms;
  if (!s.showTerms && !s.showSignature) return null;
  return (
    <footer className="mt-10 flex flex-wrap items-end justify-between gap-6 border-t border-ink-200 pt-5 text-[11px] text-ink-500">
      <p className="max-w-md whitespace-pre-line">{s.showTerms ? (terms ?? 'Thank you for your business.') : ''}</p>
      {s.showSignature && (
        <div className="text-right">
          <div className="mb-1 h-10" />
          <p className="border-t border-ink-300 pt-1 font-medium text-ink-700">For {inv.seller.name}</p>
          <p>{s.signatureLabel}</p>
        </div>
      )}
    </footer>
  );
}

function Meta({ inv, title, right }: LayoutProps & { right?: boolean }) {
  return (
    <div className={right ? 'text-right' : undefined}>
      <p className="text-[11px] font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
        {title}
      </p>
      <p className="mt-1 font-mono text-lg font-medium">{inv.number}</p>
      <p className="opacity-80">Date {formatDate(inv.invoiceDate)}</p>
      <p className="opacity-80">Order {inv.sale.number}</p>
    </div>
  );
}

function Classic(props: LayoutProps) {
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-ink-900 pb-5">
        <Seller {...props} />
        <Meta {...props} right />
      </header>
      <section className="grid gap-6 border-b border-ink-200 py-5 sm:grid-cols-2">
        <BillTo {...props} />
        <Supply {...props} />
      </section>
      <div className="mt-5">
        <Items {...props} headClass="border-b border-ink-300 text-ink-500" />
      </div>
      <section className="mt-5 grid gap-6 sm:grid-cols-[1fr_16rem]">
        <Notes {...props} />
        <Totals {...props} />
      </section>
      <Footer {...props} />
    </>
  );
}

function Modern(props: LayoutProps) {
  return (
    <>
      <header
        className="-mx-8 -mt-8 flex flex-wrap items-start justify-between gap-6 px-8 py-7 text-white sm:-mx-10 sm:-mt-10 sm:px-10 print:mx-0 print:mt-0 print:px-6"
        style={{ background: 'var(--accent)', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
      >
        <Seller {...props} />
        <div className="text-right">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase opacity-80">{props.title}</p>
          <p className="mt-1 font-mono text-xl font-medium">{props.inv.number}</p>
          <p className="opacity-80">{formatDate(props.inv.invoiceDate)}</p>
        </div>
      </header>
      <section className="grid gap-6 py-6 sm:grid-cols-3">
        <BillTo {...props} />
        <div>
          <Caption>Order</Caption>
          <p className="mt-1 font-medium">{props.inv.sale.number}</p>
          {props.inv.brand && <p className="text-ink-600">{props.inv.brand.name}</p>}
        </div>
        <Supply {...props} />
      </section>
      <div className="overflow-hidden rounded-xl ring-1 ring-ink-100">
        <Items
          {...props}
          headClass="text-white [print-color-adjust:exact] bg-[var(--accent)]"
          rowClass="border-b border-ink-100 last:border-0 even:bg-ink-50/60"
        />
      </div>
      <section className="mt-6 grid gap-6 sm:grid-cols-[1fr_17rem]">
        <Notes {...props} />
        <div className="rounded-xl bg-ink-50 p-4 [print-color-adjust:exact]">
          <Totals {...props} accentRule />
        </div>
      </section>
      <Footer {...props} />
    </>
  );
}

function Minimal(props: LayoutProps) {
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-6 pb-8">
        <Seller {...props} />
        <div className="text-right">
          <p className="hd text-3xl" style={{ color: 'var(--accent)' }}>
            {props.title}
          </p>
          <p className="font-mono">{props.inv.number}</p>
          <p className="text-ink-500">
            {formatDate(props.inv.invoiceDate)} · {props.inv.sale.number}
          </p>
        </div>
      </header>
      <section className="grid gap-6 pb-8 sm:grid-cols-2">
        <BillTo {...props} />
        <Supply {...props} />
      </section>
      <Items {...props} headClass="text-ink-400" rowClass="border-t border-ink-100" />
      <section className="mt-8 grid gap-6 sm:grid-cols-[1fr_15rem]">
        <Notes {...props} />
        <Totals {...props} accentRule />
      </section>
      <Footer {...props} />
    </>
  );
}

/** Narrow till receipt: one column, items stacked. */
function Thermal({ inv, s, p, title, logo }: LayoutProps) {
  const x = inv.seller;
  const dash = 'border-t border-dashed border-ink-400';
  return (
    <div className="font-mono">
      <div className="text-center">
        {logo && <img src={logo} alt="" className="mx-auto mb-1 size-12 object-contain" />}
        <p className="font-sans text-base font-bold">{inv.brand?.name ?? x.brand ?? x.name}</p>
        {x.address && <p className="whitespace-pre-line">{x.address}</p>}
        {x.phone && <p>{x.phone}</p>}
        {x.gstin && (
          <p>
            {p.regLabel} {x.gstin}
          </p>
        )}
        {s.headerNote && <p className="italic">{s.headerNote}</p>}
        <p className="mt-2 font-sans font-bold uppercase">{title}</p>
      </div>
      <div className={cx('mt-2 pt-2', dash)}>
        <p>No: {inv.number}</p>
        <p>Date: {formatDate(inv.invoiceDate)}</p>
        <p>Customer: {inv.billTo.name}</p>
        {inv.billTo.gstin && (
          <p>
            {p.buyerRegLabel}: {inv.billTo.gstin}
          </p>
        )}
      </div>
      <div className={cx('mt-2 space-y-1.5 pt-2', dash)}>
        {p.lines.map((l) => (
          <div key={l.id}>
            <p className="font-sans font-medium">{l.productName}</p>
            <p className="flex justify-between">
              <span>
                {l.quantity} × {formatInr(l.unitPrice)}
                {s.showSku ? `  ${l.sku}` : ''}
              </span>
              <span>{formatInr(l.amount)}</span>
            </p>
          </div>
        ))}
      </div>
      <div className={cx('mt-2 space-y-0.5 pt-2', dash)}>
        {p.taxed && (
          <>
            <Line label="Taxable" value={formatInr(inv.taxableValue)} />
            {p.taxes.map((t) => (
              <Line key={t.name} label={`${t.name} ${t.rate}%`} value={formatInr(t.amount)} />
            ))}
          </>
        )}
        <p className="flex justify-between font-sans text-sm font-bold">
          <span>TOTAL</span>
          <span>{formatInr(inv.total)}</span>
        </p>
        {s.showPaymentSummary && (
          <>
            <Line label="Paid" value={formatInr(p.paid)} />
            {inv.amountDue > 0 && <Line label="Due" value={formatInr(inv.amountDue)} />}
          </>
        )}
      </div>
      {s.showAmountInWords && <p className={cx('mt-2 pt-2 italic', dash)}>{rupeesInWords(toNumber(inv.total))}</p>}
      <p className={cx('mt-2 pt-2 text-center', dash)}>
        {(s.showTerms && (s.footerNote || x.terms)) || 'Thank you! Visit again.'}
      </p>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex justify-between">
      <span>{label}</span>
      <span>{value}</span>
    </p>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'flex justify-between font-semibold text-red-700' : 'flex justify-between text-ink-700'}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
