/** Decimal strings from the API → number. */
export const toNumber = (v: string | number | null | undefined): number => (v == null ? 0 : Number(v));

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

/** ₹1,23,456.50 (Indian digit grouping). */
export const formatInr = (v: string | number | null | undefined): string => inr.format(toNumber(v));
