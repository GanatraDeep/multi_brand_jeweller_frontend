import { formatInr, type InvoiceDetail, toNumber } from '@jeweller/api';
import { formatDate, titleCase } from '../lib/format';
import { rupeesInWords } from '../lib/words';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** The printable A4 tax invoice. Prices include GST; each line shows its taxable value and tax. */
export function InvoiceDocument({ invoice: inv }: { invoice: InvoiceDetail }) {
  const rate = toNumber(inv.taxRate);
  const s = inv.seller;
  const b = inv.billTo;
  const taxed = rate > 0;
  const lines = inv.sale.items.map((i) => {
    const amount = toNumber(i.lineTotal);
    const taxable = taxed ? r2((amount * 100) / (100 + rate)) : amount;
    return { ...i, amount, taxable, tax: r2(amount - taxable) };
  });
  const qty = lines.reduce((a, l) => a + l.quantity, 0);
  const paid = toNumber(inv.sale.amountPaid);

  return (
    <article className="invoice mx-auto w-full max-w-[210mm] bg-white p-8 text-[13px] leading-relaxed text-ink-900 sm:p-10 print:max-w-none print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-ink-900 pb-5">
        <div className="min-w-0">
          <p className="font-display text-2xl">{s.name}</p>
          {s.brand && s.brand !== s.name && <p className="text-ink-500">{s.brand}</p>}
          {s.address && <p className="mt-1 whitespace-pre-line text-ink-600">{s.address}</p>}
          <p className="text-ink-600">{[s.state, s.phone, s.email].filter(Boolean).join(' · ')}</p>
          {s.gstin && (
            <p className="mt-1 font-medium">
              GSTIN <span className="font-mono">{s.gstin}</span>
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold tracking-[0.2em] text-gold-700 uppercase">
            {taxed ? 'Tax invoice' : 'Bill of supply'}
          </p>
          <p className="mt-1 font-mono text-lg font-medium">{inv.number}</p>
          <p className="text-ink-600">Date {formatDate(inv.invoiceDate)}</p>
          <p className="text-ink-600">Order {inv.sale.number}</p>
        </div>
      </header>

      <section className="grid gap-6 border-b border-ink-200 py-5 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-semibold tracking-widest text-ink-500 uppercase">Bill to</p>
          <p className="mt-1 font-medium">{b.name}</p>
          {b.address && <p className="whitespace-pre-line text-ink-600">{b.address}</p>}
          <p className="text-ink-600">{[b.phone, b.email].filter(Boolean).join(' · ')}</p>
          {b.gstin && (
            <p className="mt-1">
              GSTIN <span className="font-mono">{b.gstin}</span>
            </p>
          )}
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-semibold tracking-widest text-ink-500 uppercase">Place of supply</p>
          <p className="mt-1 font-medium">{inv.placeOfSupply ?? '—'}</p>
          {taxed && (
            <p className="text-ink-600">{inv.interState ? `IGST ${rate}%` : `CGST ${rate / 2}% + SGST ${rate / 2}%`}</p>
          )}
        </div>
      </section>

      <table className="mt-5 w-full border-collapse">
        <thead>
          <tr className="border-b border-ink-300 text-left text-[11px] tracking-wider text-ink-500 uppercase">
            <th className="py-2 pr-2 font-semibold">#</th>
            <th className="py-2 pr-2 font-semibold">Item</th>
            <th className="py-2 pr-2 font-semibold">HSN</th>
            <th className="py-2 pr-2 text-right font-semibold">Qty</th>
            <th className="py-2 pr-2 text-right font-semibold">Rate</th>
            {taxed && <th className="py-2 pr-2 text-right font-semibold">Taxable</th>}
            {taxed && <th className="py-2 pr-2 text-right font-semibold">GST</th>}
            <th className="py-2 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, n) => (
            <tr key={l.id} className="border-b border-ink-100 align-top">
              <td className="py-2 pr-2 text-ink-500">{n + 1}</td>
              <td className="py-2 pr-2">
                <p className="font-medium">{l.productName}</p>
                <p className="font-mono text-[11px] text-ink-500">{l.sku}</p>
              </td>
              <td className="py-2 pr-2 font-mono text-[12px]">{s.hsnCode}</td>
              <td className="py-2 pr-2 text-right tabular-nums">{l.quantity}</td>
              <td className="py-2 pr-2 text-right tabular-nums">{formatInr(l.unitPrice)}</td>
              {taxed && <td className="py-2 pr-2 text-right tabular-nums">{formatInr(l.taxable)}</td>}
              {taxed && <td className="py-2 pr-2 text-right tabular-nums">{formatInr(l.tax)}</td>}
              <td className="py-2 text-right font-medium tabular-nums">{formatInr(l.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-5 grid gap-6 sm:grid-cols-[1fr_16rem]">
        <div className="space-y-3">
          <p className="text-ink-600">
            {qty} piece{qty === 1 ? '' : 's'} · <span className="italic">{rupeesInWords(toNumber(inv.total))}</span>
          </p>
          {s.bankDetails && (
            <div>
              <p className="text-[11px] font-semibold tracking-widest text-ink-500 uppercase">Pay to</p>
              <p className="whitespace-pre-line">{s.bankDetails}</p>
            </div>
          )}
          {inv.notes && <p className="whitespace-pre-line text-ink-600">{inv.notes}</p>}
        </div>
        <dl className="space-y-1 tabular-nums">
          {taxed && (
            <>
              <Row label="Taxable value" value={formatInr(inv.taxableValue)} />
              {inv.interState ? (
                <Row label={`IGST ${rate}%`} value={formatInr(inv.igst)} />
              ) : (
                <>
                  <Row label={`CGST ${rate / 2}%`} value={formatInr(inv.cgst)} />
                  <Row label={`SGST ${rate / 2}%`} value={formatInr(inv.sgst)} />
                </>
              )}
            </>
          )}
          <div className="flex justify-between border-t-2 border-ink-900 pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatInr(inv.total)}</dd>
          </div>
          <Row
            label={`Paid${paid > 0 && inv.sale.paymentMethod ? ` (${titleCase(inv.sale.paymentMethod)})` : ''}`}
            value={formatInr(paid)}
          />
          <Row label="Balance due" value={formatInr(inv.amountDue)} strong={inv.amountDue > 0} />
        </dl>
      </section>

      <footer className="mt-10 flex flex-wrap items-end justify-between gap-6 border-t border-ink-200 pt-5 text-[12px] text-ink-500">
        <p className="max-w-md whitespace-pre-line">{s.terms ?? 'Thank you for your business.'}</p>
        <div className="text-right">
          <div className="mb-1 h-10" />
          <p className="border-t border-ink-300 pt-1 font-medium text-ink-700">For {s.name}</p>
          <p>Authorised signatory</p>
        </div>
      </footer>
    </article>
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
