import { formatInr, type StoreProduct } from '@jeweller/api';

/** Shows the price the way the storefront is configured to (actual, discounted or both). */
export function Price({ product, large }: { product: StoreProduct; large?: boolean }) {
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 ${large ? 'text-3xl' : 'text-[15px]'}`}>
      <span className="font-semibold tabular-nums">{formatInr(product.price)}</span>
      {product.compareAtPrice && (
        <>
          <span className={`${large ? 'text-base' : 'text-xs'} text-stone-400 tabular-nums line-through`}>
            {formatInr(product.compareAtPrice)}
          </span>
          <span className={`${large ? 'text-sm' : 'text-xs'} font-semibold text-brand`}>
            {product.discountPercent}% off
          </span>
        </>
      )}
    </p>
  );
}
