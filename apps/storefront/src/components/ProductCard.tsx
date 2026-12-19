import type { StoreProduct } from '@jeweller/api';
import Link from 'next/link';
import { Price } from './Price';

export function ProductCard({ product, showMoq }: { product: StoreProduct; showMoq: boolean }) {
  const image = product.images[0];
  return (
    <Link href={`/products/${product.sku}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-stone-200">
        {image && (
          <img
            src={image.url}
            alt={image.alt}
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        )}
        {product.isNew && <span className="absolute left-2 top-2 rounded bg-white px-2 py-0.5 text-xs">New</span>}
        {!product.inStock && (
          <span className="absolute inset-x-0 bottom-0 bg-stone-900/70 py-1 text-center text-xs text-white">
            Out of stock
          </span>
        )}
      </div>
      <p className="mt-2 text-sm">{product.name}</p>
      <Price product={product} />
      {showMoq && <p className="text-xs text-stone-500">MOQ {product.moq} pcs</p>}
    </Link>
  );
}
