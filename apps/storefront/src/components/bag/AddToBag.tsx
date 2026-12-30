'use client';

import type { StoreProduct } from '@jeweller/api';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useBag } from './BagProvider';

const label = (attrs: Record<string, string>) => Object.values(attrs).join(' / ');

/** Choose a variant and quantity, then add to the bag or buy straight away. */
export function AddToBag({ product }: { product: StoreProduct }) {
  const bag = useBag();
  const router = useRouter();
  const choices = product.variants.length > 1 ? product.variants : [];
  const firstInStock = product.variants.find((v) => v.inStock) ?? product.variants[0];
  const [sku, setSku] = useState(firstInStock?.sku ?? product.sku);
  const [qty, setQty] = useState(product.moq);
  const variant = product.variants.find((v) => v.sku === sku);
  const available = variant ? variant.inStock : product.inStock;

  const add = () =>
    bag.add({
      sku,
      productSku: product.sku,
      name: product.name,
      imageUrl: product.images[0]?.url ?? null,
      price: product.finalPrice,
      variant: variant ? label(variant.attributes) : '',
      quantity: qty,
      moq: product.moq,
    });

  return (
    <div className="space-y-5">
      {choices.length > 0 && (
        <fieldset>
          <legend className="text-xs font-semibold tracking-[0.18em] text-stone-500 uppercase">Choose</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {choices.map((v) => (
              <button
                key={v.sku}
                type="button"
                disabled={!v.inStock}
                aria-pressed={v.sku === sku}
                onClick={() => setSku(v.sku)}
                className={`rounded-full px-4 py-2 text-sm ring-1 transition ${
                  v.sku === sku
                    ? 'bg-brand text-white ring-brand'
                    : v.inStock
                      ? 'bg-white ring-stone-300 hover:ring-brand'
                      : 'cursor-not-allowed text-stone-400 line-through ring-stone-200'
                }`}
              >
                {label(v.attributes) || v.sku}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex items-center gap-3">
        <div className="flex h-14 items-center rounded-full ring-1 ring-stone-300">
          <button
            type="button"
            aria-label="Fewer"
            className="size-14 text-lg disabled:opacity-30"
            disabled={qty <= product.moq}
            onClick={() => setQty((q) => Math.max(product.moq, q - 1))}
          >
            −
          </button>
          <span className="w-8 text-center tabular-nums" aria-live="polite">
            {qty}
          </span>
          <button
            type="button"
            aria-label="More"
            className="size-14 text-lg"
            onClick={() => setQty((q) => Math.min(999, q + 1))}
          >
            +
          </button>
        </div>
        <button type="button" disabled={!available} onClick={add} className="btn-store h-14 flex-1 disabled:opacity-40">
          {available ? 'Add to bag' : 'Sold out'}
        </button>
      </div>
      {available && (
        <button
          type="button"
          onClick={() => {
            add();
            router.push('/checkout');
          }}
          className="h-14 w-full rounded-full border border-stone-900 text-sm font-semibold tracking-wide transition hover:bg-stone-900 hover:text-white"
        >
          {bag.requestOnly ? 'Request this now' : 'Buy now'}
        </button>
      )}
    </div>
  );
}
