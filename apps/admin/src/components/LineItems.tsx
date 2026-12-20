import type { Product } from '@jeweller/api';
import { formatInr, toNumber } from '@jeweller/api';
import { Plus, ScanBarcode, Trash2 } from 'lucide-react';
import { type KeyboardEvent, useRef, useState } from 'react';
import { toast } from 'sonner';
import { addScanned, normaliseCode } from '../lib/scan';

export interface Line {
  key: number;
  sku: string;
  quantity: string;
  price: string;
}

let seq = 0;
export const emptyLine = (): Line => ({ key: ++seq, sku: '', quantity: '1', price: '' });

export interface SkuInfo {
  name: string;
  imageUrl?: string;
  stock: number;
  /** Price from the selected brand's list, after discount. */
  listPrice?: number;
}

/** Index of every variant SKU → product info, optionally priced for one storefront. */
export function skuIndex(products: Product[] | undefined, storefrontId?: string): Map<string, SkuInfo> {
  const map = new Map<string, SkuInfo>();
  for (const p of products ?? []) {
    const listing = storefrontId ? p.storefronts.find((l) => l.storefrontId === storefrontId) : undefined;
    const listPrice = listing
      ? Math.round(toNumber(listing.price) * (1 - toNumber(listing.discountPercent) / 100) * 100) / 100
      : undefined;
    for (const v of p.variants) {
      const attrs = Object.values(v.attributes).join(' / ');
      map.set(v.sku, {
        name: attrs ? `${p.name} · ${attrs}` : p.name,
        imageUrl: p.images[0]?.url,
        stock: v.stockQuantity,
        listPrice,
      });
    }
  }
  return map;
}

/** Editable order lines with SKU suggestions, stock hints and a running total. */
export function LineItems({
  lines,
  onChange,
  index,
  priceLabel,
  priceRequired,
  optional,
  showStock,
}: {
  lines: Line[];
  onChange: (lines: Line[]) => void;
  index: Map<string, SkuInfo>;
  priceLabel: string;
  priceRequired: boolean;
  /** Blank lines may be left empty (they are dropped on save), e.g. when the purchase only has new designs. */
  optional?: boolean;
  showStock?: boolean;
}) {
  const update = (key: number, patch: Partial<Line>) =>
    onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const unit = (l: Line) => (l.price ? Number(l.price) : (index.get(l.sku)?.listPrice ?? 0));
  const total = lines.reduce((s, l) => s + Number(l.quantity || 0) * unit(l), 0);

  const [scan, setScan] = useState('');
  const [flash, setFlash] = useState<string | null>(null);
  const scanRef = useRef<HTMLInputElement>(null);

  // Barcode guns type the code and press Enter. Enter must never submit the surrounding form.
  const onScanKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = normaliseCode(scan);
    setScan('');
    if (!code) return;
    const info = index.get(code);
    if (!info) {
      toast.error(`No item with code ${code}`);
      return;
    }
    onChange(addScanned(lines, code));
    setFlash(`${info.name} added`);
    window.setTimeout(() => setFlash(null), 1500);
  };
  const blockEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      scanRef.current?.focus();
    }
  };

  return (
    <div>
      <div className="mb-3 rounded-xl border border-dashed border-gold-300 bg-gold-50/60 p-3">
        <div className="relative">
          <ScanBarcode className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gold-600" />
          <input
            ref={scanRef}
            // biome-ignore lint/a11y/noAutofocus: the scan box must be ready for the barcode gun as soon as the form opens
            autoFocus
            className="input h-11 border-gold-200 bg-white pl-11 font-mono"
            placeholder="Scan a barcode, or type a SKU and press Enter"
            aria-label="Scan barcode"
            value={scan}
            onChange={(e) => setScan(e.target.value)}
            onKeyDown={onScanKey}
          />
        </div>
        <p className="mt-1.5 h-4 text-xs text-gold-700">
          {flash ?? 'Each scan adds one piece. Scan again to add more.'}
        </p>
      </div>
      <datalist id="sku-options">
        {[...index.entries()].map(([sku, info]) => (
          <option key={sku} value={sku}>
            {info.name}
          </option>
        ))}
      </datalist>
      <div className="space-y-3">
        {lines.map((l) => {
          const info = index.get(l.sku);
          const short = showStock && info && Number(l.quantity) > info.stock;
          return (
            <div key={l.key} className="rounded-xl border border-ink-200 bg-white p-3">
              <div className="grid grid-cols-[1fr_5rem] gap-2 sm:grid-cols-[1fr_5.5rem_8rem_auto]">
                <input
                  className="input font-mono uppercase"
                  placeholder="SKU e.g. RG001"
                  list="sku-options"
                  required={!optional || !!l.sku}
                  value={l.sku}
                  onChange={(e) => update(l.key, { sku: e.target.value.toUpperCase().trim() })}
                  onKeyDown={blockEnter}
                />
                <input
                  className="input text-center"
                  type="number"
                  min="1"
                  required
                  aria-label="Quantity"
                  value={l.quantity}
                  onChange={(e) => update(l.key, { quantity: e.target.value })}
                />
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  aria-label={priceLabel}
                  placeholder={info?.listPrice !== undefined ? String(info.listPrice) : '₹ price'}
                  required={priceRequired && info?.listPrice === undefined && (!optional || !!l.sku)}
                  value={l.price}
                  onChange={(e) => update(l.key, { price: e.target.value })}
                />
                <button
                  type="button"
                  className="btn-ghost size-10 px-0 text-ink-400 hover:text-red-600 disabled:opacity-30"
                  aria-label="Remove line"
                  disabled={lines.length === 1}
                  onClick={() => onChange(lines.filter((x) => x.key !== l.key))}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              {l.sku && (
                <p className={`mt-2 text-xs ${info ? (short ? 'text-red-600' : 'text-ink-500') : 'text-amber-600'}`}>
                  {info ? (
                    <>
                      {info.name}
                      {showStock && ` · ${info.stock} in stock`}
                      {short && ' · not enough stock'}
                    </>
                  ) : (
                    'SKU not found'
                  )}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" className="btn-secondary" onClick={() => onChange([...lines, emptyLine()])}>
          <Plus className="size-4" /> Add item
        </button>
        <p className="text-sm text-ink-500">
          Total <span className="ml-1 font-display text-xl text-ink-950">{formatInr(total)}</span>
        </p>
      </div>
    </div>
  );
}
