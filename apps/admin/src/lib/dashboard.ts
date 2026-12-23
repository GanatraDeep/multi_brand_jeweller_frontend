import type { DashboardLayout } from '@jeweller/api';

/** Cards in the order they are offered. */
export const CARDS = [
  { key: 'sales', label: 'Total Sales', about: 'Orders in the period, cancelled ones left out' },
  { key: 'purchases', label: 'Total Purchase', about: 'Purchase bills in the period' },
  { key: 'collected', label: 'Collected', about: 'Paid so far on the orders in the period' },
  { key: 'receivable', label: 'Pending Due', about: 'Everything customers still owe' },
  { key: 'stock', label: 'Total Stock Value', about: 'Pieces in stock at cost price' },
  { key: 'payable', label: 'Supplier Due', about: 'Everything you still owe suppliers' },
  { key: 'orders', label: 'Orders', about: 'Number of orders in the period' },
  { key: 'average', label: 'Average Order', about: 'Sales divided by orders' },
  { key: 'outOfStock', label: 'Out of Stock', about: 'Active SKUs at zero' },
] as const;
export type CardKey = (typeof CARDS)[number]['key'];

export const PANELS = [
  { key: 'trend', label: 'Sales and purchases', about: 'Day by day chart', wide: true },
  { key: 'brands', label: 'Sales by brand', about: 'Which brand sells most', wide: false },
  { key: 'recent', label: 'Recent orders', about: 'The latest orders and their status', wide: true },
  { key: 'dues', label: 'Biggest dues', about: 'Customers who owe the most', wide: false },
  { key: 'sellers', label: 'Best sellers', about: 'Top products in the period', wide: false },
  { key: 'low', label: 'Running low', about: 'Products with 5 pieces or fewer', wide: false },
] as const;
export type PanelKey = (typeof PANELS)[number]['key'];

export const PERIODS = [
  { value: 7, label: '7D' },
  { value: 30, label: '30D' },
  { value: 90, label: '90D' },
  { value: 365, label: '1Y' },
];

export interface Layout {
  cards: CardKey[];
  panels: PanelKey[];
  days: number;
}

export const DEFAULT_LAYOUT: Layout = {
  cards: ['sales', 'purchases', 'collected', 'receivable', 'stock'],
  panels: ['trend', 'brands', 'recent', 'dues', 'sellers', 'low'],
  days: 30,
};

const known = <K extends string>(keys: string[], all: readonly { key: K }[]) =>
  [...new Set(keys)].filter((k): k is K => all.some((a) => a.key === k));

/** The saved layout without cards or panels that no longer exist, or the default one. */
export function readLayout(saved: DashboardLayout | undefined): Layout {
  if (!saved) return DEFAULT_LAYOUT;
  return {
    cards: known(saved.cards, CARDS),
    panels: known(saved.panels, PANELS),
    days: PERIODS.find((p) => p.value === saved.days)?.value ?? DEFAULT_LAYOUT.days,
  };
}
