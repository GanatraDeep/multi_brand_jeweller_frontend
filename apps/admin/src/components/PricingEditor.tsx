import { calculatePrices, formatInr, type Product, type Storefront, toNumber } from '@jeweller/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calculator, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { titleCase } from '../lib/format';
import { api } from '../lib/api';
import { useCatalogueSettings } from '../lib/catalogue';
import { BrandDot, Spinner } from './ui';

/** One row per brand: price, discount, MOQ and visibility, each saved independently (PRD §30–34). */
export function PricingEditor({ product, storefronts }: { product: Product; storefronts: Storefront[] }) {
  const { pricing } = useCatalogueSettings();
  const base = storefronts.find((s) => s.id === pricing.baseStorefrontId);
  const current = product.storefronts.find((l) => l.storefrontId === base?.id);
  const [typed, setTyped] = useState<string>();
  const basePrice = typed ?? (current ? String(toNumber(current.price)) : '');
  /** Calculated prices put in the boxes below, to check and save brand by brand. */
  const [filled, setFilled] = useState<Record<string, number>>({});
  const rules = pricing.categories.find((c) => c.categoryId === product.category.id)?.rules ?? pricing.rules;
  const hasRules = storefronts.some((s) => s.id !== base?.id && rules.brands[s.id]);
  return (
    <div className="space-y-3">
      {base && hasRules && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl bg-ivory p-4">
          <label className="min-w-40 flex-1">
            <span className="label">{base.name} sale price ₹</span>
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={basePrice}
              onChange={(e) => setTyped(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn-secondary"
            disabled={!basePrice}
            onClick={() => {
              const n = Number(basePrice);
              setFilled({ ...calculatePrices(pricing, product.category.id, n).brands, [base.id]: n });
              toast.info('Prices filled in from your rules. Check each brand and save it.');
            }}
          >
            <Calculator className="size-4" /> Fill in every brand
          </button>
        </div>
      )}
      {storefronts.map((sf) => (
        <PricingRow key={sf.id} product={product} storefront={sf} filled={filled} />
      ))}
    </div>
  );
}

function PricingRow({
  product,
  storefront,
  filled,
}: {
  product: Product;
  storefront: Storefront;
  filled: Record<string, number>;
}) {
  const qc = useQueryClient();
  const listing = product.storefronts.find((l) => l.storefrontId === storefront.id);
  const [price, setPrice] = useState(listing ? String(toNumber(listing.price)) : '');
  useEffect(() => {
    if (filled[storefront.id] !== undefined) setPrice(String(filled[storefront.id]));
  }, [filled, storefront.id]);
  const [discount, setDiscount] = useState(listing ? String(toNumber(listing.discountPercent)) : '0');
  const [moq, setMoq] = useState(listing?.moq ? String(listing.moq) : '');
  const [visible, setVisible] = useState(listing?.isVisible ?? true);
  const final = price ? Number(price) * (1 - Number(discount || 0) / 100) : 0;
  const cost = toNumber(product.costPrice);
  const margin = final > 0 && cost > 0 ? Math.round(((final - cost) / final) * 100) : null;
  const dirty =
    !listing ||
    String(toNumber(listing.price)) !== price ||
    String(toNumber(listing.discountPercent)) !== discount ||
    (listing.moq ? String(listing.moq) : '') !== moq ||
    listing.isVisible !== visible;

  const save = useMutation({
    mutationFn: () =>
      api.products.setListing(product.id, {
        storefrontId: storefront.id,
        price: Number(price),
        discountPercent: Number(discount || 0),
        moq: moq ? Number(moq) : null,
        isVisible: visible,
      }),
    onSuccess: (p) => {
      qc.setQueryData(['product', product.id], p);
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(`${storefront.name} pricing saved`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
  });

  return (
    <div className="rounded-xl border border-ink-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-medium">
          <BrandDot color={storefront.theme.colors?.primary} />
          {storefront.name}
          <span className="text-xs font-normal text-ink-400">{titleCase(storefront.businessModel)}</span>
        </p>
        {listing ? (
          <span className="text-xs text-ink-500">
            Customers see <span className="font-semibold text-ink-900">{formatInr(final)}</span>
            {margin !== null && (
              <span className={margin < 0 ? 'text-red-600' : 'text-emerald-700'}> · {margin}% margin</span>
            )}
          </span>
        ) : (
          <span className="text-xs text-ink-400">Not listed on this brand</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto_auto] sm:items-end">
        <label>
          <span className="label">Price ₹</span>
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Discount %</span>
          <input
            className="input"
            type="number"
            min="0"
            max="100"
            step="0.5"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
          />
        </label>
        <label>
          <span className="label">MOQ</span>
          <input
            className="input"
            type="number"
            min="1"
            placeholder={`${storefront.defaultMoq} (default)`}
            value={moq}
            onChange={(e) => setMoq(e.target.value)}
          />
        </label>
        <label className="flex h-10 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-gold-500"
            checked={visible}
            onChange={(e) => setVisible(e.target.checked)}
          />
          Visible
        </label>
        <button
          type="button"
          className="btn-primary col-span-2 sm:col-span-1"
          disabled={!price || !dirty || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? <Spinner /> : <Check className="size-4" />} {listing ? 'Save' : 'List'}
        </button>
      </div>
    </div>
  );
}
