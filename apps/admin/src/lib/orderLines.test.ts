import { describe, expect, it } from 'vitest';
import { addCode, blankLine, parsePasted } from './orderLines';

describe('order lines', () => {
  it('reads rows pasted from Excel, skipping a heading row', () => {
    const { lines, skipped } = parsePasted('SKU\tQty\tRate\nrg001\t12\t₹1,250.50\nRG002, 3\n\nRG003 abc');
    expect(lines.map((l) => [l.sku, l.quantity, l.price])).toEqual([
      ['RG001', '12', '1250.50'],
      ['RG002', '3', ''],
    ]);
    expect(skipped).toBe(1);
  });

  it('bumps the quantity on a repeat scan and puts new items on top', () => {
    let lines = addCode([blankLine()], 'RG001');
    lines = addCode(lines, 'RG002');
    lines = addCode(lines, 'RG001');
    expect(lines.map((l) => [l.sku, l.quantity])).toEqual([
      ['RG002', '1'],
      ['RG001', '2'],
    ]);
  });
});
