import { type ProductStatus, toNumber } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Printer } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { ImageGalleryEditor } from '../components/ImageUploader';
import { PricingEditor } from '../components/PricingEditor';
import { Badge, Card, ErrorText, Field, PageHeader, Skeleton, Spinner, Toggle } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, titleCase } from '../lib/format';
import { useSession } from '../lib/session';

export function ProductDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { storefronts } = useSession();
  const navigate = useNavigate();
  const product = useQuery({ queryKey: ['product', id], queryFn: () => api.products.get(id!) });
  const p = product.data;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProductStatus>('ACTIVE');
  const [costPrice, setCostPrice] = useState('');
  const [weight, setWeight] = useState('');
  const [image, setImage] = useState(0);
  useEffect(() => {
    if (!p) return;
    setName(p.name);
    setDescription(p.description ?? '');
    setStatus(p.status);
    setCostPrice(String(toNumber(p.costPrice)));
    setWeight(p.weightGrams ? String(toNumber(p.weightGrams)) : '');
  }, [p]);

  const save = useMutation({
    mutationFn: () =>
      api.products.update(id!, {
        name,
        description,
        status,
        costPrice: Number(costPrice || 0),
        weightGrams: weight ? Number(weight) : null,
      }),
    onSuccess: (updated) => {
      qc.setQueryData(['product', id], updated);
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product saved');
    },
  });

  const saveTracking = useMutation({
    mutationFn: (trackStock: boolean) => api.products.update(id!, { trackStock }),
    onSuccess: (updated) => {
      qc.setQueryData(['product', id], updated);
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(updated.trackStock ? 'Stock tracking turned on' : 'Stock tracking turned off');
    },
  });

  const saveImages = useMutation({
    mutationFn: (urls: string[]) =>
      api.products.setImages(
        id!,
        urls.map((url) => ({ url })),
      ),
    onSuccess: (updated) => {
      qc.setQueryData(['product', id], updated);
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast.success('Images updated');
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  if (!p) {
    return (
      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <Skeleton className="aspect-square" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <>
      <Link to="/products" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <PageHeader
        title={p.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{p.sku}</span> · {p.category.name} · added {formatDate(p.createdAt)}
            {p.trackStock ? (
              <Badge tone={p.stockQuantity > 0 ? 'good' : 'bad'}>{p.stockQuantity} in stock</Badge>
            ) : (
              <Badge>Stock not tracked</Badge>
            )}
          </span>
        }
        actions={
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              navigate('/labels', { state: { items: p.variants.map((v) => ({ sku: v.sku, pieces: 1 })) } })
            }
          >
            <Printer className="size-4" /> Print labels
          </button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="aspect-square bg-gradient-to-br from-gold-50 to-ink-100">
              {p.images[image] && <img src={p.images[image].url} alt={p.name} className="size-full object-cover" />}
            </div>
            {p.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-3">
                {p.images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setImage(i)}
                    className={`size-14 shrink-0 overflow-hidden rounded-lg ring-2 ${i === image ? 'ring-gold-400' : 'ring-transparent'}`}
                  >
                    <img src={img.url} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <Card title="Manage images">
            <ImageGalleryEditor
              images={p.images.map((i) => i.url)}
              onChange={(urls) => {
                setImage(0);
                saveImages.mutate(urls);
              }}
            />
            {saveImages.isPending && <p className="mt-2 text-xs text-ink-400">Saving…</p>}
            <ErrorText error={saveImages.error} />
          </Card>
          <Card title="Variants and stock">
            <div className="mb-3 rounded-xl bg-ivory p-3">
              <Toggle
                checked={p.trackStock}
                disabled={saveTracking.isPending}
                onChange={(v) => saveTracking.mutate(v)}
                label="Track stock"
                hint={
                  p.trackStock
                    ? 'Purchases add stock and orders take it away.'
                    : 'Always shown as available. Purchases and orders leave the count alone.'
                }
              />
              <ErrorText error={saveTracking.error} />
            </div>
            {Object.keys(p.options ?? {}).length > 0 && (
              <div className="mb-3 space-y-1.5">
                <p className="text-xs text-ink-500">One stock count; customers choose from:</p>
                {Object.entries(p.options).map(([k, values]) => (
                  <div key={k} className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-medium text-ink-700">{k}</span>
                    {values.map((v) => (
                      <span key={v} className="rounded-md bg-white px-2 py-0.5 ring-1 ring-ink-200">
                        {v}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
            <ul className="divide-y divide-ink-100">
              {p.variants.map((v) => (
                <li key={v.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <p className="font-mono text-xs">{v.sku}</p>
                    <p className="text-ink-500">
                      {Object.entries(v.attributes)
                        .map(([k, val]) => `${k}: ${val}`)
                        .join(' · ') || 'Standard'}
                    </p>
                  </div>
                  {p.trackStock ? (
                    <Badge tone={v.stockQuantity > 5 ? 'good' : v.stockQuantity > 0 ? 'warn' : 'bad'}>
                      {v.stockQuantity}
                    </Badge>
                  ) : (
                    <span className="text-xs text-ink-400">Not tracked</span>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-400">
              Stock changes through purchases and orders, so every movement is recorded.
            </p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Details">
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" className="sm:col-span-2">
                <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Status">
                <select className="input" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)}>
                  {(['ACTIVE', 'DRAFT', 'ARCHIVED'] as const).map((s) => (
                    <option key={s} value={s}>
                      {titleCase(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Purchase cost per piece (₹)">
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                />
              </Field>
              <Field label="Weight per piece (g)">
                <input
                  className="input"
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <textarea
                  className="input"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
              <div className="sm:col-span-2">
                <button type="submit" className="btn-primary" disabled={save.isPending}>
                  {save.isPending ? <Spinner /> : <Check className="size-4" />} Save details
                </button>
                <ErrorText error={save.error} />
              </div>
            </form>
          </Card>
          <Card
            title="Brand pricing"
            action={<span className="text-xs text-ink-400">Each brand is priced independently</span>}
          >
            <PricingEditor product={p} storefronts={storefronts} />
          </Card>
        </div>
      </div>
    </>
  );
}
