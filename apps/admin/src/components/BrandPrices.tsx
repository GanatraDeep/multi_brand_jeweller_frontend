import { RotateCcw } from 'lucide-react';
import type { PriceDraft, ResolvedPrices } from '../lib/catalogue';
import { BrandDot } from './ui';

/** The other brands' sale prices: filled in by the price rules, and open to change by hand. */
export function BrandPrices({
  resolved,
  brandPrices,
  onChange,
  placeholder,
}: {
  resolved: ResolvedPrices;
  brandPrices: PriceDraft['brandPrices'];
  onChange: (brandPrices: PriceDraft['brandPrices']) => void;
  /** Shown in an empty box, e.g. the price the product sells at now. */
  placeholder?: (storefrontId: string) => string;
}) {
  const reset = (id: string) => {
    const { [id]: _dropped, ...rest } = brandPrices;
    onChange(rest);
  };
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {resolved.brands.map(({ storefront: s, value, auto }) => (
        <label key={s.id} className="block">
          <span className="mb-1 flex h-4 items-center gap-1.5 text-xs text-ink-500">
            <BrandDot color={s.theme.colors?.primary} />
            <span className="truncate">{s.name}</span>
            {auto && <span className="ml-auto text-[10px] font-medium text-gold-700">Auto</span>}
            {brandPrices[s.id] !== undefined && (
              <button
                type="button"
                className="ml-auto text-ink-400 hover:text-gold-700"
                title="Back to the calculated price"
                aria-label={`Back to the calculated price for ${s.name}`}
                onClick={(e) => {
                  e.preventDefault();
                  reset(s.id);
                }}
              >
                <RotateCcw className="size-3" />
              </button>
            )}
          </span>
          <input
            className="input h-9"
            type="number"
            min="0"
            step="0.01"
            aria-label={`${s.name} price`}
            placeholder={placeholder?.(s.id) ?? 'Not sold here'}
            value={value}
            onChange={(e) => onChange({ ...brandPrices, [s.id]: e.target.value })}
          />
        </label>
      ))}
    </div>
  );
}
