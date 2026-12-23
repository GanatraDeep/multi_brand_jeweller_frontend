import type { Sticker, StickerBlock, StickerBlockKey, StickerConfig, StickerTemplate } from '@jeweller/api';

export const BLOCK_LABELS: Record<StickerBlockKey, { label: string; note: string }> = {
  brand: { label: 'Brand', note: 'Logo and name of the brand' },
  to: { label: 'Deliver to', note: 'Name, address, PIN code and phone' },
  from: { label: 'Return address', note: 'Your company, or an address you type' },
  payment: { label: 'COD or prepaid', note: 'Cash to collect at the door' },
  order: { label: 'Order', note: 'Order number and date' },
  barcode: { label: 'Barcode', note: 'Tracking or order number' },
  courier: { label: 'Courier', note: 'Courier and tracking number' },
  items: { label: 'Contents', note: 'SKUs and pieces inside' },
  parcel: { label: 'Parcel', note: 'Weight and parcel 1 of 2' },
  text: { label: 'Your text', note: 'Any words, with order details filled in' },
};

export const STICKER_SIZES: {
  label: string;
  config: Pick<StickerConfig, 'widthMm' | 'heightMm' | 'sheet' | 'columns'>;
}[] = [
  { label: '100 × 150 mm roll (4 × 6 in)', config: { widthMm: 100, heightMm: 150, sheet: 'roll', columns: 1 } },
  { label: '100 × 100 mm roll', config: { widthMm: 100, heightMm: 100, sheet: 'roll', columns: 1 } },
  { label: '75 × 100 mm roll', config: { widthMm: 75, heightMm: 100, sheet: 'roll', columns: 1 } },
  { label: 'A5 page', config: { widthMm: 148, heightMm: 210, sheet: 'roll', columns: 1 } },
  { label: 'A4 sheet, 4 stickers', config: { widthMm: 98, heightMm: 140, sheet: 'a4', columns: 2 } },
  { label: 'A4 sheet, 8 stickers', config: { widthMm: 98, heightMm: 69, sheet: 'a4', columns: 2 } },
];

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Words staff can put in a text block, replaced with the order's details. */
export const PLACEHOLDERS: Record<string, (s: Sticker) => string> = {
  order: (s) => s.number,
  date: (s) => new Date(s.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
  brand: (s) => s.brand.name,
  customer: (s) => s.to.name,
  phone: (s) => s.to.phone ?? '',
  city: (s) => s.to.city,
  pincode: (s) => s.to.pincode,
  cod: (s) => inr(s.collect),
  total: (s) => inr(s.total),
  courier: (s) => s.courier ?? '',
  tracking: (s) => s.trackingNumber ?? '',
  pieces: (s) => String(s.pieces),
};

export const fillText = (text: string, s: Sticker) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => PLACEHOLDERS[key]?.(s) ?? whole);

/** The design an order prints with: the one tied to its brand, or the default. */
export const templateFor = (templates: StickerTemplate[], s: Sticker) =>
  templates.find((t) => s.storefrontId && t.storefrontIds.includes(s.storefrontId)) ??
  templates.find((t) => t.isDefault) ??
  templates[0]!;

/** Consecutive half-width blocks share a row. */
export function toRows(blocks: StickerBlock[]): StickerBlock[][] {
  const rows: StickerBlock[][] = [];
  for (const b of blocks) {
    const last = rows.at(-1);
    if (b.half && last?.length === 1 && last[0]!.half) last.push(b);
    else rows.push([b]);
  }
  return rows;
}

export interface PrintJob {
  sticker: Sticker;
  parcel: number;
}
/** One sticker per parcel. */
export const parcelsOf = (s: Sticker): PrintJob[] =>
  Array.from({ length: s.packageCount }, (_, i) => ({ sticker: s, parcel: i + 1 }));

export const SAMPLE_STICKER: Sticker = {
  id: 'sample',
  companyId: 'sample',
  number: 'SO-01042',
  date: '2026-12-23T06:30:00.000Z',
  status: 'PACKED',
  storefrontId: null,
  brand: { name: 'Your brand', logoUrl: null },
  to: {
    name: 'Priya Mehta',
    phone: '98250 12345',
    line1: '204, Shanti Residency, Kalawad Road',
    line2: 'Near Crystal Mall',
    landmark: 'Opposite City Bank',
    city: 'Rajkot',
    state: 'Gujarat',
    pincode: '360005',
  },
  from: {
    name: 'Your Company LLP',
    address: '12, Soni Bazaar, Rajkot 360001',
    state: 'Gujarat',
    phone: '98250 00000',
    gstin: null,
  },
  isCod: true,
  total: 2450,
  due: 1950,
  collect: 1950,
  courier: 'Delhivery',
  trackingNumber: '1490812345678',
  packageCount: 1,
  packageWeight: 0.45,
  items: [
    { sku: 'NK0142', name: 'Kundan choker set', quantity: 1 },
    { sku: 'ER0318', name: 'Pearl jhumka earrings', quantity: 2 },
  ],
  skus: 2,
  pieces: 3,
  printedAt: null,
};
