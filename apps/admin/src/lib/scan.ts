import type { Line } from '../components/LineItems';
import { emptyLine } from '../components/LineItems';

/** Normalises what a scanner or a person typed into a SKU. */
export const normaliseCode = (raw: string) => raw.trim().toUpperCase();

/**
 * Adds one piece of `sku` to the lines: bumps the quantity when the item is already
 * there, fills the first empty line, or appends a new line.
 */
export function addScanned(lines: Line[], sku: string): Line[] {
  const existing = lines.find((l) => l.sku === sku);
  if (existing) return lines.map((l) => (l === existing ? { ...l, quantity: String(Number(l.quantity || 0) + 1) } : l));
  const blank = lines.find((l) => !l.sku);
  if (blank) return lines.map((l) => (l === blank ? { ...l, sku, quantity: '1' } : l));
  return [...lines, { ...emptyLine(), sku, quantity: '1' }];
}
