import { formatInr, type SaleQuote } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { ClipboardPaste, Plus, ScanBarcode, Trash2 } from 'lucide-react';
import { type KeyboardEvent, useDeferredValue, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { addCode, blankLine, type OrderLine, parsePasted } from '../../lib/orderLines';
import { normaliseCode } from '../../lib/scan';
import { Pager } from '../ListControls';
import { cx, Thumb } from '../ui';

/** Lines shown at once, so orders of a few thousand SKUs stay quick to type in. */
const PER_PAGE = 25;

/**
 * Order lines: scan, type or paste SKUs, with a discount on any line. Names, prices, stock and problems come
 * from the server's quote, so every SKU in the catalogue works however large it is.
 */
export function OrderLines({
  lines,
  onChange,
  info,
}: {
  lines: OrderLine[];
  onChange: (lines: OrderLine[]) => void;
  info: Map<number, SaleQuote['lines'][number]>;
}) {
  const [scan, setScan] = useState('');
  const [page, setPage] = useState(1);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const scanRef = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState('');
  const search = useDeferredValue(typed);
  const matches = useQuery({
    queryKey: ['order-sku-search', search],
    queryFn: () => api.products.list({ search, status: 'ACTIVE', pageSize: 10 }),
    enabled: search.length >= 2,
    staleTime: 60_000,
  });

  const pages = Math.max(1, Math.ceil(lines.length / PER_PAGE));
  const at = Math.min(page, pages);
  const shown = lines.slice((at - 1) * PER_PAGE, at * PER_PAGE);
  const problems = lines.filter((l) => info.get(l.key)?.issue).length;
  const firstProblem = lines.findIndex((l) => info.get(l.key)?.issue);
  const update = (key: number, patch: Partial<OrderLine>) =>
    onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // Barcode guns type the code and press Enter, which must never submit the form.
  const onScan = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = normaliseCode(scan);
    setScan('');
    if (!code) return;
    onChange(addCode(lines, code));
    setPage(1);
  };
  const toScan = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    scanRef.current?.focus();
  };
  const addPasted = () => {
    const { lines: more, skipped } = parsePasted(pasted);
    if (!more.length) {
      toast.error('No SKUs found. Put one SKU and quantity on each row.');
      return;
    }
    onChange([...lines.filter((l) => l.sku), ...more]);
    setPasted('');
    setPasting(false);
    toast.success(`${more.length} lines added${skipped ? `, ${skipped} rows could not be read` : ''}`);
  };

  return (
    <div>
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <ScanBarcode className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gold-600" />
          <input
            ref={scanRef}
            // biome-ignore lint/a11y/noAutofocus: the scan box must be ready for the barcode gun as soon as the form opens
            autoFocus
            className="input h-11 pl-11 font-mono"
            placeholder="Scan, or type a SKU and press Enter"
            aria-label="Scan barcode"
            list="order-skus"
            value={scan}
            onChange={(e) => {
              setScan(e.target.value);
              setTyped(e.target.value.trim());
            }}
            onKeyDown={onScan}
          />
        </div>
        <button type="button" className="btn-secondary h-11" onClick={() => setPasting((v) => !v)}>
          <ClipboardPaste className="size-4" /> Paste list
        </button>
      </div>
      <datalist id="order-skus">
        {matches.data?.items.flatMap((p) =>
          p.variants.map((v) => (
            <option key={v.sku} value={v.sku}>
              {[p.name, ...Object.values(v.attributes)].join(' · ')}
            </option>
          )),
        )}
      </datalist>

      {pasting && (
        <div className="mb-3 rounded-xl border border-ink-200 bg-white p-3">
          <textarea
            className="input font-mono text-xs"
            rows={6}
            aria-label="SKUs to paste"
            placeholder={'Copy from Excel: SKU, quantity, price (optional)\nRG001\t12\t180\nRG002\t24'}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" className="btn-ghost h-9" onClick={() => setPasting(false)}>
              Close
            </button>
            <button type="button" className="btn-primary h-9" disabled={!pasted.trim()} onClick={addPasted}>
              Add lines
            </button>
          </div>
        </div>
      )}

      {problems > 0 && (
        <button
          type="button"
          className="mb-3 w-full rounded-xl bg-red-50 px-3 py-2 text-left text-sm text-red-700"
          onClick={() => setPage(Math.floor(firstProblem / PER_PAGE) + 1)}
        >
          {problems} line{problems === 1 ? ' needs' : 's need'} fixing before the order can be saved.
          {pages > 1 && <span className="ml-1 font-medium underline">Show the first</span>}
        </button>
      )}

      <div className="divide-y divide-ink-100 rounded-xl border border-ink-200 bg-white">
        {shown.map((l) => {
          const i = info.get(l.key);
          const short = i && i.stock !== null && Number(l.quantity) > i.stock;
          const attrs = i ? Object.values(i.attributes).join(' / ') : '';
          return (
            <div key={l.key} className="p-3">
              <div className="grid grid-cols-[1fr_4.5rem_2.5rem] gap-2 sm:grid-cols-[1fr_4.5rem_6.5rem_8.5rem_2.5rem]">
                <input
                  className="input font-mono uppercase"
                  placeholder="SKU"
                  aria-label="SKU"
                  list="order-skus"
                  required
                  value={l.sku}
                  onChange={(e) => {
                    update(l.key, { sku: normaliseCode(e.target.value) });
                    setTyped(e.target.value.trim());
                  }}
                  onKeyDown={toScan}
                />
                <input
                  className="input px-2 text-center"
                  type="number"
                  min="1"
                  required
                  aria-label="Quantity"
                  value={l.quantity}
                  onChange={(e) => update(l.key, { quantity: e.target.value })}
                  onKeyDown={toScan}
                />
                <input
                  className="input max-sm:order-1"
                  type="number"
                  min="0"
                  step="0.01"
                  aria-label="Unit price"
                  placeholder={i?.listPrice != null ? String(i.listPrice) : '₹ price'}
                  value={l.price}
                  onChange={(e) => update(l.key, { price: e.target.value })}
                  onKeyDown={toScan}
                />
                <div className="flex max-sm:order-2 max-sm:col-span-2">
                  <input
                    className="input rounded-r-none border-r-0"
                    type="number"
                    min="0"
                    max={l.discountType === 'PERCENT' ? 100 : undefined}
                    step="0.01"
                    aria-label="Line discount"
                    placeholder="Discount"
                    value={l.discount}
                    onChange={(e) => update(l.key, { discount: e.target.value })}
                    onKeyDown={toScan}
                  />
                  <button
                    type="button"
                    className="w-9 shrink-0 rounded-r-xl border border-ink-200 bg-ivory text-sm font-medium text-ink-700"
                    aria-label={l.discountType === 'PERCENT' ? 'Discount in percent' : 'Discount in rupees'}
                    title="Switch between % and ₹"
                    onClick={() => update(l.key, { discountType: l.discountType === 'PERCENT' ? 'FIXED' : 'PERCENT' })}
                  >
                    {l.discountType === 'PERCENT' ? '%' : '₹'}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-ghost size-10 px-0 text-ink-400 hover:text-red-600"
                  aria-label="Remove line"
                  onClick={() => {
                    const rest = lines.filter((x) => x.key !== l.key);
                    onChange(rest.length ? rest : [blankLine()]);
                  }}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              {l.sku && i && (
                <div className="mt-2 flex items-center gap-2 text-xs">
                  {i.name && <Thumb url={i.imageUrl} className="size-7 rounded-md" />}
                  <span className={cx('min-w-0 flex-1', i.issue || short ? 'text-red-600' : 'text-ink-500')}>
                    {i.name && [i.name, attrs].filter(Boolean).join(' · ')}
                    {i.name && i.stock !== null && ` · ${i.stock} in stock`}
                    {short && ', not enough'}
                    {i.issue && (i.name ? ` · ${i.issue}` : 'No item with this SKU')}
                  </span>
                  {!i.issue && (
                    <span className="tabular-nums text-ink-700">
                      {i.discount > 0 && <span className="text-emerald-700">−{formatInr(i.discount)} · </span>}
                      <span className="font-medium">{formatInr(i.lineTotal)}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Pager page={at} pages={pages} total={lines.length} onPage={setPage} />
      <button
        type="button"
        className="btn-secondary mt-3"
        onClick={() => {
          onChange([...lines, blankLine()]);
          setPage(Math.ceil((lines.length + 1) / PER_PAGE));
        }}
      >
        <Plus className="size-4" /> Add line
      </button>
    </div>
  );
}
