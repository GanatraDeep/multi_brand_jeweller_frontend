import type { StickerBlock, StickerTemplate } from '@jeweller/api';
import { describe, expect, it } from 'vitest';
import { fillText, parcelsOf, SAMPLE_STICKER, templateFor, toRows } from './stickers';

const block = (id: string, half: boolean) => ({ id, half }) as StickerBlock;
const template = (id: string, isDefault: boolean, storefrontIds: string[] = []) =>
  ({ id, isDefault, storefrontIds }) as StickerTemplate;

describe('stickers', () => {
  it('pairs half-width blocks and leaves the rest on their own row', () => {
    const rows = toRows([block('a', true), block('b', true), block('c', true), block('d', false), block('e', true)]);
    expect(rows.map((r) => r.map((b) => b.id).join(''))).toEqual(['ab', 'c', 'd', 'e']);
  });

  it('fills order details into text and leaves unknown words alone', () => {
    expect(fillText('{order} for {customer}, collect {cod} {other}', SAMPLE_STICKER)).toBe(
      'SO-01042 for Priya Mehta, collect ₹1,950 {other}',
    );
  });

  it("uses the brand's design, or the default", () => {
    const all = [template('std', true), template('yami', false, ['b1'])];
    expect(templateFor(all, { ...SAMPLE_STICKER, storefrontId: 'b1' }).id).toBe('yami');
    expect(templateFor(all, { ...SAMPLE_STICKER, storefrontId: 'b2' }).id).toBe('std');
  });

  it('prints one sticker per parcel', () => {
    expect(parcelsOf({ ...SAMPLE_STICKER, packageCount: 3 }).map((j) => j.parcel)).toEqual([1, 2, 3]);
  });
});
