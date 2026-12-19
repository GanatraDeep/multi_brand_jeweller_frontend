import type { StoreProduct } from '@jeweller/api';
import Link from 'next/link';
import { Price } from './Price';

export function ProductCard({ product, showMoq }: { product: StoreProduct; showMoq: boolean }) {
  const [first, second] = product.images;
  return (
    <Link href={`/products/${product.sku}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-gradient-to-br from-stone-100 to-stone-200">
        {first && (
          <img
            src={first.url}
            alt={first.alt}
            className="absolute inset-0 size-full object-cover transition duration-700 ease-out group-hover:scale-105"
          />
        )}
        {second && (
          <img
            src={second.url}
            alt=""
            className="absolute inset-0 size-full object-cover opacity-0 transition duration-700 group-hover:opacity-100"
          />
        )}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {product.isNew && (
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] uppercase backdrop-blur">
              New
            </span>
          )}
          {product.discountPercent > 0 && (
            <span className="rounded-full bg-brand px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white">
              −{product.discountPercent}%
            </span>
          )}
        </div>
        {!product.inStock && (
          <span className="absolute inset-x-3 bottom-3 rounded-full bg-stone-950/75 py-1.5 text-center text-[11px] font-medium tracking-wide text-white backdrop-blur">
            Sold out
          </span>
        )}
      </div>
      <div className="mt-3 px-0.5">
        <p className="text-[11px] tracking-[0.14em] text-stone-400 uppercase">{product.category.name}</p>
        <p className="mt-1 line-clamp-1 font-display text-base text-stone-900 sm:text-lg">{product.name}</p>
        <div className="mt-1">
          <Price product={product} />
        </div>
        {showMoq && <p className="mt-1 text-xs text-stone-500">Min. {product.moq} pcs</p>}
      </div>
    </Link>
  );
}
