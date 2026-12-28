import type { PriceRule, Pricing } from './types';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * One calculated price: the steps of the band the base price falls in, then rounding. The API does the same
 * for Excel imports (src/catalog/price-rules.ts in the backend); keep the two in step.
 */
export function applyPriceRule(rule: PriceRule, base: number): number {
  const band = rule.bands.find((b) => b.upTo === null || base <= b.upTo);
  let price = base;
  for (const { op, value } of band?.steps ?? []) {
    if (op === 'ADD') price += value;
    else if (op === 'SUBTRACT') price -= value;
    else if (op === 'ADD_PERCENT') price *= 1 + value / 100;
    else price *= 1 - value / 100;
  }
  price = round2(Math.max(0, price));
  const { to, mode } = rule.round;
  if (to > 0) {
    // Clears binary noise first, so an exact multiple is never rounded up a whole step.
    const units = Number((price / to).toFixed(6));
    price = (mode === 'UP' ? Math.ceil(units) : mode === 'DOWN' ? Math.floor(units) : Math.round(units)) * to;
  }
  return round2(price);
}

/** Purchase price and the other brands' sale prices for one base sale price. Prices without a rule are left out. */
export function calculatePrices(pricing: Pricing, categoryId: string | undefined, base: number) {
  const rules = pricing.categories.find((c) => c.categoryId === categoryId)?.rules ?? pricing.rules;
  const brands: Record<string, number> = {};
  for (const [storefrontId, rule] of Object.entries(rules.brands)) {
    if (storefrontId !== pricing.baseStorefrontId) brands[storefrontId] = applyPriceRule(rule, base);
  }
  return { cost: rules.cost ? applyPriceRule(rules.cost, base) : undefined, brands };
}
