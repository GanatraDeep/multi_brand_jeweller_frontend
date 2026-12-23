import type { SaleInput } from '@jeweller/api';

export interface OrderLine {
  key: number;
  sku: string;
  quantity: string;
  /** Empty = the brand's list price. */
  price: string;
  discount: string;
  discountType: 'PERCENT' | 'FIXED';
}

let seq = 0;
export const blankLine = (patch: Partial<OrderLine> = {}): OrderLine => ({
  key: ++seq,
  sku: '',
  quantity: '1',
  price: '',
  discount: '',
  discountType: 'PERCENT',
  ...patch,
});

/** Adds one piece: a repeat scan raises the quantity, a new item goes on top where it can be seen. */
export function addCode(lines: OrderLine[], sku: string): OrderLine[] {
  const same = lines.find((l) => l.sku === sku);
  if (same) return lines.map((l) => (l === same ? { ...l, quantity: String(Number(l.quantity || 0) + 1) } : l));
  return [blankLine({ sku }), ...lines.filter((l) => l.sku)];
}

/** Rows copied from Excel or typed one per line: SKU, quantity, then an optional price. */
export function parsePasted(text: string): { lines: OrderLine[]; skipped: number } {
  const lines: OrderLine[] = [];
  let skipped = 0;
  text.split(/\r?\n/).forEach((row, i) => {
    if (!row.trim()) return;
    // Tabs come from Excel, where a price may hold commas of its own.
    const cells = (row.includes('\t') ? row.split('\t') : row.split(/[,;\s]+/)).map((c) => c.trim());
    const [sku = '', qty = '1', price = ''] = cells;
    const quantity = Number((qty || '1').replace(/,/g, ''));
    const amount = price.replace(/[₹,\s]/g, '');
    if (!sku || !Number.isInteger(quantity) || quantity < 1 || (amount && Number.isNaN(Number(amount)))) {
      // A heading row such as "SKU, Qty, Rate" is not a mistake.
      if (i > 0) skipped++;
      return;
    }
    lines.push(blankLine({ sku: sku.toUpperCase(), quantity: String(quantity), price: amount }));
  });
  return { lines, skipped };
}

/** Lines complete enough to price. */
export const readyLines = (lines: OrderLine[]) => lines.filter((l) => l.sku && Number(l.quantity) >= 1);

export function toItems(lines: OrderLine[]): SaleInput['items'] {
  return lines.map((l) => ({
    sku: l.sku,
    quantity: Number(l.quantity),
    unitPrice: l.price ? Number(l.price) : undefined,
    ...(Number(l.discount) > 0 &&
      (l.discountType === 'PERCENT'
        ? { discountPercent: Math.min(100, Number(l.discount)) }
        : { discount: Number(l.discount) })),
  }));
}
