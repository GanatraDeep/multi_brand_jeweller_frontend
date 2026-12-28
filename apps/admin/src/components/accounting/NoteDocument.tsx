import { type AccountingNoteDetail, formatInr } from '@jeweller/api';
import { dayLabel } from '../../lib/people';
import { rupeesInWords } from '../../lib/words';

/** A credit or debit note as printed on A4. */
export function NoteDocument({ note: n }: { note: AccountingNoteDetail }) {
  const credit = n.kind === 'CREDIT';
  const c = n.company;
  const to = n.billTo;
  const totals: [string, number][] = [
    ['Value before tax', n.taxableValue],
    [`CGST ${n.taxRate / 2}%`, n.cgst],
    [`SGST ${n.taxRate / 2}%`, n.sgst],
    [`IGST ${n.taxRate}%`, n.igst],
    ['Tax', n.otherTax],
  ];
  return (
    <article className="bg-white p-5 text-[13px] leading-snug text-ink-900 sm:p-8 print:p-0">
      <header className="flex items-start justify-between gap-6 border-b-2 border-ink-900 pb-4">
        <div>
          <h1 className="font-display text-2xl">{c?.legalName || c?.name || 'Purchase office'}</h1>
          {c?.address && <p className="mt-1 max-w-80 whitespace-pre-line text-ink-500">{c.address}</p>}
          <p className="text-ink-500">{[c?.state, c?.phone, c?.email].filter(Boolean).join(' · ')}</p>
          {c?.gstin && <p className="mt-1 font-medium">GSTIN {c.gstin}</p>}
        </div>
        <div className="text-right">
          <p className="font-display text-xl">{credit ? 'Credit note' : 'Debit note'}</p>
          <p className="font-medium">{n.number}</p>
          <p className="text-ink-500">{dayLabel(n.date)}</p>
        </div>
      </header>
      <div className="grid gap-6 py-4 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <p className="text-ink-500">{credit ? 'Customer' : 'Supplier'}</p>
          <p className="font-medium">{to?.name ?? n.party}</p>
          {to?.address && <p className="whitespace-pre-line">{to.address}</p>}
          {to?.phone && <p>{to.phone}</p>}
          {to?.gstin && <p>GSTIN {to.gstin}</p>}
        </div>
        <div>
          <p className="text-ink-500">Against</p>
          <p className="font-medium">
            {credit
              ? `Invoice ${n.document.invoice ?? ''}`
              : n.document.invoice
                ? `Bill ${n.document.invoice}`
                : `Purchase ${n.document.number}`}
          </p>
          {credit && <p>Order {n.document.number}</p>}
          <p className="mt-2 text-ink-500">Reason</p>
          <p>{n.reason}</p>
        </div>
      </div>
      <table className="w-full border border-ink-200 text-left">
        <thead className="border-b border-ink-200">
          <tr>
            <th className="px-3 py-1.5 font-medium">Item</th>
            <th className="px-3 py-1.5 text-right font-medium">Pieces</th>
            <th className="px-3 py-1.5 text-right font-medium">Amount with tax</th>
          </tr>
        </thead>
        <tbody>
          {n.items.map((i) => (
            <tr key={i.itemId}>
              <td className="px-3 py-1.5">
                {i.name} <span className="text-ink-500">{i.sku}</span>
              </td>
              <td className="px-3 py-1.5 text-right tabular-nums">{i.quantity}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{formatInr(i.amount)}</td>
            </tr>
          ))}
          {n.otherAmount > 0 && (
            <tr>
              <td className="px-3 py-1.5">{n.isCancellation ? 'Whole invoice, order cancelled' : 'Amount off'}</td>
              <td />
              <td className="px-3 py-1.5 text-right tabular-nums">{formatInr(n.otherAmount)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <div className="mt-4 flex justify-end">
        <dl className="w-72 space-y-1">
          {totals
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-ink-500">{k}</dt>
                <dd className="tabular-nums">{formatInr(v)}</dd>
              </div>
            ))}
          <div className="flex justify-between border-t border-ink-900 pt-1.5 text-base font-medium">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatInr(n.total)}</dd>
          </div>
        </dl>
      </div>
      <p className="mt-3">{rupeesInWords(n.total)}</p>
      <p className="mt-16 ml-auto w-48 border-t border-ink-400 pt-1 text-center text-ink-500">Authorised signatory</p>
    </article>
  );
}
