import { formatInr, type StoreProduct } from '@jeweller/api';

/** Shows the price the way the storefront is configured to (actual, discounted or both). */
export function Price({ product, large }: { product: StoreProduct; large?: boolean }) {
  return (
    <p className={`flex items-baseline gap-2 ${large ? 'text-2xl' : 'text-base'}`}>
      <span className="font-semibold">{formatInr(product.price)}</span>
      {product.compareAtPrice && (
        <>
          <span className="text-sm text-stone-500 line-through">{formatInr(product.compareAtPrice)}</span>
          <span className="text-sm font-medium text-brand">{product.discountPercent}% off</span>
        </>
      )}
    </p>
  );
}
