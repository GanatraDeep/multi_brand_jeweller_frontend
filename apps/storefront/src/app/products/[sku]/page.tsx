import { ApiError } from '@jeweller/api';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Price } from '@/components/Price';
import { getStoreApi, getStoreConfig, isB2B } from '@/lib/store';

type Params = Promise<{ sku: string }>;

async function loadProduct(sku: string) {
  try {
    return await (await getStoreApi()).store.product(sku);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const product = await loadProduct((await params).sku);
  return { title: product.name, description: product.description ?? undefined };
}

export default async function ProductPage({ params }: { params: Params }) {
  const config = await getStoreConfig();
  if (!config) return null;
  const product = await loadProduct((await params).sku);

  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div className="grid gap-3">
        {product.images.length === 0 && <div className="aspect-square rounded-lg bg-stone-200" />}
        {product.images.map((img) => (
          <img key={img.url} src={img.url} alt={img.alt} className="w-full rounded-lg object-cover" />
        ))}
      </div>
      <div>
        <p className="text-sm uppercase tracking-wide text-stone-500">{product.category.name}</p>
        <h1 className="mt-1 text-3xl">{product.name}</h1>
        <p className="mt-1 font-mono text-xs text-stone-500">{product.sku}</p>
        <div className="mt-4">
          <Price product={product} large />
        </div>
        {isB2B(config) && <p className="mt-2 text-sm">Minimum order: {product.moq} pieces</p>}
        <p className={`mt-2 text-sm ${product.inStock ? 'text-green-700' : 'text-red-700'}`}>
          {product.inStock ? 'In stock' : 'Out of stock'}
        </p>
        {product.variants.length > 1 && (
          <ul className="mt-4 flex flex-wrap gap-2 text-sm">
            {product.variants.map((v) => (
              <li key={v.sku} className={`rounded border px-3 py-1 ${v.inStock ? '' : 'text-stone-400 line-through'}`}>
                {Object.values(v.attributes).join(' / ') || v.sku}
              </li>
            ))}
          </ul>
        )}
        {product.description && <p className="mt-6 whitespace-pre-line text-stone-700">{product.description}</p>}
        <button type="button" disabled className="mt-8 w-full rounded-md bg-brand py-3 text-white opacity-60">
          Cart and checkout arrive in Phase 4
        </button>
      </div>
    </div>
  );
}
