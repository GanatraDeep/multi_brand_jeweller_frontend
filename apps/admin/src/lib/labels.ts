import type { LabelConfig, LabelField, LabelFieldKey, LabelItemDto, Product } from '@jeweller/api';
import { toNumber } from '@jeweller/api';

export const FIELD_LABELS: Record<LabelFieldKey, string> = {
  barcode: 'Barcode',
  name: 'Product name',
  sku: 'SKU',
  variant: 'Size / colour',
  price: 'Selling price',
  mrp: 'MRP (before discount)',
  category: 'Category',
  brand: 'Brand name',
  text: 'Custom text',
};

export const SIZE_PRESETS: {
  label: string;
  widthMm: number;
  heightMm: number;
  sheet: LabelConfig['sheet'];
  columns: number;
}[] = [
  { label: '50 × 25 mm roll', widthMm: 50, heightMm: 25, sheet: 'roll', columns: 1 },
  { label: '38 × 25 mm roll', widthMm: 38, heightMm: 25, sheet: 'roll', columns: 1 },
  { label: '50 × 38 mm roll', widthMm: 50, heightMm: 38, sheet: 'roll', columns: 1 },
  { label: '100 × 50 mm roll', widthMm: 100, heightMm: 50, sheet: 'roll', columns: 1 },
  { label: 'Jewellery tag 60 × 15 mm', widthMm: 60, heightMm: 15, sheet: 'roll', columns: 1 },
  { label: 'A4 sheet, 3 × 8 (70 × 37 mm)', widthMm: 70, heightMm: 37, sheet: 'a4', columns: 3 },
  { label: 'A4 sheet, 4 × 10 (48 × 25 mm)', widthMm: 48, heightMm: 25, sheet: 'a4', columns: 4 },
];

/** What one label can print about one variant. */
export interface LabelItem {
  sku: string;
  name: string;
  variant: string;
  category: string;
  imageUrl?: string;
  stock: number;
  /** Selling price and MRP per storefront id. */
  prices: Map<string, { price: number; mrp: number }>;
}

export function labelIndex(products: Product[] | undefined): Map<string, LabelItem> {
  const map = new Map<string, LabelItem>();
  for (const p of products ?? []) {
    const prices = new Map<string, { price: number; mrp: number }>();
    for (const l of p.storefronts) {
      const mrp = toNumber(l.price);
      prices.set(l.storefrontId, { mrp, price: Math.round(mrp * (1 - toNumber(l.discountPercent) / 100) * 100) / 100 });
    }
    for (const v of p.variants) {
      map.set(v.sku, {
        sku: v.sku,
        name: p.name,
        variant: Object.values(v.attributes).join(' / '),
        category: p.category.name,
        imageUrl: p.images[0]?.url,
        stock: v.stockQuantity,
        prices,
      });
    }
  }
  return map;
}

export function toLabelItem(d: LabelItemDto): LabelItem {
  return { ...d, prices: new Map(d.prices.map((p) => [p.storefrontId, { price: p.price, mrp: p.mrp }])) };
}

export const SAMPLE_ITEM: LabelItem = {
  sku: 'RG001-02',
  name: 'Kundan Floral Ring',
  variant: '7',
  category: 'Rings',
  stock: 10,
  prices: new Map(),
};

/** Fields the saved config lacks (e.g. added in a later version) are appended hidden. */
export function withAllFields(config: LabelConfig): LabelConfig {
  const keys = new Set(config.fields.map((f) => f.key));
  const missing: LabelField[] = (Object.keys(FIELD_LABELS) as LabelFieldKey[])
    .filter((k) => !keys.has(k))
    .map((key) => ({ key, show: false, size: key === 'barcode' ? 9 : 7, bold: false }));
  return { ...config, fields: [...config.fields, ...missing] };
}
