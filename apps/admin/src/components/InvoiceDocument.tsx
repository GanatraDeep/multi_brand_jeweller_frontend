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
import { FitBox } from './FitBox';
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
  itemsPerPage: 20,
  rules: [],
  rulesOn: 'every',
};

export const PAPER_WIDTH: Record<InvoiceTemplateSettings['paper'], string> = {
  A4: '210mm',
  A5: '148mm',
  THERMAL_80: '80mm',
};

/** Page height and margin of the sheet papers, in millimetres. */
const SHEET = { A4: { height: 297, margin: 10 }, A5: { height: 210, margin: 7 } };
/** Taken off the paper height, so rounding never spills onto a blank page. */
const TRIM_MM = 0.4;

/** CSS @page size for printing on the template's paper. Sheets carry their own margins, so what you see is what prints. */
export const pageCss = (paper: InvoiceTemplateSettings['paper']) =>
  paper === 'THERMAL_80' ? '@page { size: 80mm auto; margin: 3mm; }' : `@page { size: ${paper}; margin: 0; }`;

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
    hasDiscount: lines.some((l) => toNumber(l.discount) > 0),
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
  page: PageInfo;
}

/** The part of the invoice one sheet holds. */
interface PageInfo {
  lines: Prepared['lines'];
  /** Items on the sheets before this one. */
  before: number;
  index: number;
  count: number;
  first: boolean;
  last: boolean;
}

function paginate(lines: Prepared['lines'], perPage: number): PageInfo[] {
  const size = Math.max(1, perPage);
  const count = Math.max(1, Math.ceil(lines.length / size));
  return Array.from({ length: count }, (_, index) => ({
    lines: lines.slice(index * size, (index + 1) * size),
    before: index * size,
    index,
    count,
    first: index === 0,
    last: index === count - 1,
  }));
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
  const font = s.font === 'serif' ? '[&_.hd]:font-display' : '[&_.hd]:font-sans [&_.hd]:font-semibold';
  const style = { '--accent': s.accentColor } as CSSProperties;
  if (l === 'THERMAL') {
    return (
      <article
        style={{ ...style, maxWidth: PAPER_WIDTH[s.paper] }}
        className={cx(
          'invoice mx-auto w-full bg-white p-4 text-[11px] leading-snug text-ink-900 print:max-w-none print:p-0',
          font,
        )}
      >
        <Thermal inv={inv} s={s} p={p} title={title} logo={logo} page={paginate(p.lines, p.lines.length)[0]!} />
      </article>
    );
  }
  const paper = s.paper === 'A5' ? 'A5' : 'A4';
  const Layout = l === 'MODERN' ? Modern : l === 'MINIMAL' ? Minimal : Classic;
  return (
    <article style={style} className={cx('invoice space-y-6 text-ink-900 print:space-y-0', font)}>
      {paginate(p.lines, s.itemsPerPage).map((page) => (
        <Sheet key={page.index} paper={paper} last={page.last}>
          <Layout inv={inv} s={s} p={p} title={title} logo={logo} page={page} />
        </Sheet>
      ))}
    </article>
  );
}

/**
 * One sheet of paper at its real size. Its content is shrunk just enough to fit, so the chosen number of SKUs
 * always lands on one page however long the address, totals or rules are.
 */
function Sheet({ paper, last, children }: { paper: 'A4' | 'A5'; last: boolean; children: ReactNode }) {
  const { height, margin } = SHEET[paper];
  return (
    <div
      className={cx('mx-auto bg-white shadow-card print:shadow-none', !last && 'break-after-page')}
      style={{ width: PAPER_WIDTH[paper], minHeight: `${height - TRIM_MM}mm`, padding: `${margin}mm` }}
    >
      <FitBox
        heightMm={height - TRIM_MM - margin * 2}
        className={cx('flex flex-col leading-snug', paper === 'A5' ? 'text-[10.5px]' : 'text-[12px]')}
      >
        {children}
      </FitBox>
    </div>
  );
}

function Seller({ inv, s, p, logo, compact }: LayoutProps & { compact?: boolean }) {
  const x = inv.seller;
  return (
    <div className="flex min-w-0 gap-3">
      {logo && (
        <img src={logo} alt="" className={cx('shrink-0 rounded-lg object-contain', compact ? 'size-10' : 'size-12')} />
      )}
      <div className="min-w-0">
        <p className={cx('hd leading-tight', compact ? 'text-lg' : 'text-xl')}>{x.name}</p>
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
    <div className="text-right">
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

function Items({ inv, s, p, page, headClass, rowClass }: LayoutProps & { headClass?: string; rowClass?: string }) {
  const cols = s.showTaxColumns && p.taxed;
  const discount = s.showDiscount || p.hasDiscount;
  const num = 'py-[5px] pr-2 text-right whitespace-nowrap tabular-nums';
  const labels = 3 + (s.showSku ? 1 : 0) + (s.showHsn ? 1 : 0);
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className={cx('text-left text-[10px] tracking-wider whitespace-nowrap uppercase', headClass)}>
          <th className="py-1.5 pr-2 pl-1 font-semibold">#</th>
          {s.showSku && <th className="py-1.5 pr-2 font-semibold">SKU</th>}
          <th className="w-full py-1.5 pr-2 font-semibold">Item</th>
          {s.showHsn && <th className="py-1.5 pr-2 font-semibold">HSN</th>}
          <th className="py-1.5 pr-2 text-right font-semibold">Qty</th>
          <th className="py-1.5 pr-2 text-right font-semibold">Rate</th>
          {discount && <th className="py-1.5 pr-2 text-right font-semibold">Disc.</th>}
          {cols && <th className="py-1.5 pr-2 text-right font-semibold">Taxable</th>}
          {cols && <th className="py-1.5 pr-2 text-right font-semibold">Tax</th>}
          <th className="py-1.5 pr-1 text-right font-semibold">Amount</th>
        </tr>
      </thead>
      <tbody>
        {page.lines.map((l, n) => (
          <tr key={l.id} className={rowClass ?? 'border-b border-ink-100'}>
            <td className="py-[5px] pr-2 pl-1 text-ink-500 tabular-nums">{page.before + n + 1}</td>
            {s.showSku && <td className="py-[5px] pr-2 font-mono text-[11px] whitespace-nowrap">{l.sku}</td>}
            <td className="max-w-0 truncate py-[5px] pr-2 font-medium">{l.productName}</td>
            {s.showHsn && <td className="py-[5px] pr-2 font-mono text-[11px]">{inv.seller.hsnCode}</td>}
            <td className={num}>{l.quantity}</td>
            <td className={num}>{formatInr(l.unitPrice)}</td>
            {discount && <td className={num}>{toNumber(l.discount) > 0 ? formatInr(l.discount) : '—'}</td>}
            {cols && <td className={num}>{formatInr(l.taxable)}</td>}
            {cols && <td className={num}>{formatInr(l.tax)}</td>}
            <td className={cx(num, 'pr-1 font-medium')}>{formatInr(l.amount)}</td>
          </tr>
        ))}
      </tbody>
      {page.count > 1 && (
        <tfoot>
          <tr className="border-t border-ink-300 text-ink-700">
            <td className="py-1.5 pl-1" colSpan={labels - 1}>
              {page.last ? 'This page' : `This page, continued on page ${page.index + 2}`}
            </td>
            <td className={cx(num, 'font-medium')}>{page.lines.reduce((a, l) => a + l.quantity, 0)}</td>
            <td className={cx(num, 'pr-1 font-medium')} colSpan={2 + (discount ? 1 : 0) + (cols ? 2 : 0)}>
              {formatInr(page.lines.reduce((a, l) => a + l.amount, 0))}
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}

function Totals({ inv, s, p, accentRule }: LayoutProps & { accentRule?: boolean }) {
  const discount = toNumber(inv.sale.discountTotal);
  const delivery = toNumber(inv.sale.shippingTotal ?? 0);
  return (
    <dl className="space-y-1 tabular-nums">
      {(discount > 0 || delivery > 0) && (
        <>
          <Row label="Items" value={formatInr(inv.sale.subtotal)} />
          {discount > 0 && <Row label="Discount" value={`−${formatInr(discount)}`} />}
          {delivery > 0 && <Row label="Delivery" value={formatInr(delivery)} />}
        </>
      )}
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
          <Row
            label={inv.sale.isCod && inv.amountDue > 0 ? 'Pay on delivery' : 'Balance due'}
            value={formatInr(inv.amountDue)}
            strong={inv.amountDue > 0}
          />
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

/** Rules on each sheet, terms and signature after the last item, and the page number. */
function Footer({ inv, s, page }: LayoutProps) {
  const terms = s.footerNote || inv.seller.terms;
  const rules = s.rules.filter((r) => r.show && (r.title || r.text));
  return (
    <div className="mt-auto pt-5 text-[11px]">
      {rules.length > 0 && (page.last || s.rulesOn === 'every') && (
        <section
          className={cx(
            'grid gap-x-6 gap-y-2 rounded-lg border border-ink-300 px-3 py-2.5',
            rules.length > 1 && 'grid-cols-2',
          )}
        >
          {rules.map((r, i) => (
            <div key={i} className="break-words">
              {r.title && <p className="font-semibold">{r.title}</p>}
              {r.text && <p className="whitespace-pre-line text-ink-700">{r.text}</p>}
            </div>
          ))}
        </section>
      )}
      {page.last && (s.showTerms || s.showSignature) && (
        <footer className="mt-3 flex items-end justify-between gap-6 text-ink-500">
          <p className="max-w-md whitespace-pre-line">{s.showTerms ? (terms ?? 'Thank you for your business.') : ''}</p>
          {s.showSignature && (
            <div className="shrink-0 text-right">
              <div className="h-9" />
              <p className="border-t border-ink-300 pt-1 font-medium text-ink-700">For {inv.seller.name}</p>
              <p>{s.signatureLabel}</p>
            </div>
          )}
        </footer>
      )}
      {page.count > 1 && (
        <p className="mt-2 flex justify-between border-t border-ink-200 pt-1.5 text-[10px] text-ink-500">
          <span>{inv.number}</span>
          <span>
            Page {page.index + 1} of {page.count}
          </span>
        </p>
      )}
    </div>
  );
}

/** The short heading on every sheet after the first. */
function RunningHead({ inv, title, page }: LayoutProps) {
  return (
    <header className="flex items-end justify-between gap-6 border-b-2 pb-2" style={{ borderColor: 'var(--accent)' }}>
      <p>
        <span className="hd text-base">{inv.seller.name}</span>
        <span className="block text-ink-600">Bill to {inv.billTo.name}</span>
      </p>
      <p className="text-right">
        <span className="font-mono font-medium">{inv.number}</span>
        <span className="block text-ink-600">
          {title} · {formatDate(inv.invoiceDate)} · Page {page.index + 1} of {page.count}
        </span>
      </p>
    </header>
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
  const { first, last } = props.page;
  return (
    <>
      {first ? (
        <>
          <header className="flex items-start justify-between gap-6 border-b-2 border-ink-900 pb-3">
            <Seller {...props} />
            <Meta {...props} right />
          </header>
          <section className="grid grid-cols-2 gap-6 border-b border-ink-200 py-3">
            <BillTo {...props} />
            <Supply {...props} />
          </section>
        </>
      ) : (
        <RunningHead {...props} />
      )}
      <div className="mt-2">
        <Items {...props} headClass="border-b border-ink-300 text-ink-500" />
      </div>
      {last && (
        <section className="mt-3 grid grid-cols-[1fr_16rem] gap-6">
          <Notes {...props} />
          <Totals {...props} />
        </section>
      )}
      <Footer {...props} />
    </>
  );
}

function Modern(props: LayoutProps) {
  const { first, last } = props.page;
  return (
    <>
      {first ? (
        <>
          <header
            className="flex items-start justify-between gap-6 rounded-xl px-5 py-4 text-white"
            style={{ background: 'var(--accent)', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
          >
            <Seller {...props} />
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase opacity-80">{props.title}</p>
              <p className="mt-1 font-mono text-lg font-medium">{props.inv.number}</p>
              <p className="opacity-80">{formatDate(props.inv.invoiceDate)}</p>
            </div>
          </header>
          <section className="grid grid-cols-3 gap-6 py-3">
            <BillTo {...props} />
            <div>
              <Caption>Order</Caption>
              <p className="mt-1 font-medium">{props.inv.sale.number}</p>
              {props.inv.brand && <p className="text-ink-600">{props.inv.brand.name}</p>}
            </div>
            <Supply {...props} />
          </section>
        </>
      ) : (
        <div className="mb-3">
          <RunningHead {...props} />
        </div>
      )}
      <div className="overflow-hidden rounded-xl ring-1 ring-ink-100">
        <Items
          {...props}
          headClass="text-white [print-color-adjust:exact] bg-[var(--accent)]"
          rowClass="border-b border-ink-100 last:border-0 even:bg-ink-50/60"
        />
      </div>
      {last && (
        <section className="mt-3 grid grid-cols-[1fr_17rem] gap-6">
          <Notes {...props} />
          <div className="rounded-xl bg-ink-50 p-3 [print-color-adjust:exact]">
            <Totals {...props} accentRule />
          </div>
        </section>
      )}
      <Footer {...props} />
    </>
  );
}

function Minimal(props: LayoutProps) {
  const { first, last } = props.page;
  return (
    <>
      {first ? (
        <>
          <header className="flex items-end justify-between gap-6 pb-4">
            <Seller {...props} />
            <div className="shrink-0 text-right">
              <p className="hd text-2xl" style={{ color: 'var(--accent)' }}>
                {props.title}
              </p>
              <p className="font-mono">{props.inv.number}</p>
              <p className="text-ink-500">
                {formatDate(props.inv.invoiceDate)} · {props.inv.sale.number}
              </p>
            </div>
          </header>
          <section className="grid grid-cols-2 gap-6 pb-4">
            <BillTo {...props} />
            <Supply {...props} />
          </section>
        </>
      ) : (
        <div className="mb-3">
          <RunningHead {...props} />
        </div>
      )}
      <Items {...props} headClass="text-ink-400" rowClass="border-t border-ink-100" />
      {last && (
        <section className="mt-4 grid grid-cols-[1fr_15rem] gap-6">
          <Notes {...props} />
          <Totals {...props} accentRule />
        </section>
      )}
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
        {toNumber(inv.sale.discountTotal) > 0 && (
          <Line label="Discount" value={`−${formatInr(inv.sale.discountTotal)}`} />
        )}
        {toNumber(inv.sale.shippingTotal ?? 0) > 0 && (
          <Line label="Delivery" value={formatInr(inv.sale.shippingTotal)} />
        )}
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
      {s.rules
        .filter((x) => x.show && (x.title || x.text))
        .map((x, i) => (
          <div key={i} className={cx('mt-2 pt-2 text-center', dash)}>
            <p className="font-sans font-bold">{x.title}</p>
            <p className="whitespace-pre-line">{x.text}</p>
          </div>
        ))}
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
