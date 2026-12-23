import { describe, expect, it } from 'vitest';
import { applyPriceRule, calculatePrices } from './priceRules';
import type { PriceRule, PriceStep, Pricing } from './types';

const rule = (steps: PriceStep[], round: PriceRule['round'] = { to: 0, mode: 'NEAREST' }): PriceRule => ({
  bands: [{ upTo: null, steps }],
  round,
});

describe('applyPriceRule', () => {
  it('runs the steps in order, then rounds', () => {
    const steps: PriceStep[] = [
      { op: 'ADD_PERCENT', value: 50 },
      { op: 'ADD', value: 3 },
    ];
    expect(applyPriceRule(rule(steps), 120)).toBe(183);
    expect(applyPriceRule(rule(steps, { to: 10, mode: 'UP' }), 120)).toBe(190);
    expect(applyPriceRule(rule([{ op: 'ADD_PERCENT', value: 10 }], { to: 10, mode: 'UP' }), 100)).toBe(110);
  });

  it('uses the band the base price falls in and never goes below zero', () => {
    const banded: PriceRule = {
      bands: [
        { upTo: 100, steps: [{ op: 'SUBTRACT', value: 150 }] },
        { upTo: null, steps: [{ op: 'SUBTRACT_PERCENT', value: 10 }] },
      ],
      round: { to: 0, mode: 'NEAREST' },
    };
    expect(applyPriceRule(banded, 100)).toBe(0);
    expect(applyPriceRule(banded, 200)).toBe(180);
  });
});

describe('calculatePrices', () => {
  const pricing: Pricing = {
    baseStorefrontId: 'fezy',
    rules: {
      cost: rule([{ op: 'SUBTRACT', value: 20 }]),
      brands: { two: rule([{ op: 'ADD', value: 80 }]), three: rule([{ op: 'ADD', value: 105 }]) },
    },
    categories: [{ categoryId: 'rings', rules: { cost: null, brands: { two: rule([]) } } }],
  };

  it("matches the client's example: 120 gives 100, 200 and 225", () => {
    expect(calculatePrices(pricing, undefined, 120)).toEqual({ cost: 100, brands: { two: 200, three: 225 } });
  });

  it("uses a category's own rules instead", () => {
    expect(calculatePrices(pricing, 'rings', 120)).toEqual({ cost: undefined, brands: { two: 120 } });
  });
});
