import { type CommissionType, formatRate } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { IconBtn } from '../studio/fields';
import { ProductPicker } from '../studio/ProductPicker';
import { Card, ErrorText, Field, Segmented, Skeleton, Spinner } from '../ui';
import { RateInput } from './shared';

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: api.categories.list });

export const targetName = (t: { product: { name: string; sku: string } | null; category: { name: string } | null }) =>
  t.product ? `${t.product.name} (${t.product.sku})` : (t.category?.name ?? '');

/** Special commission for products or categories: one affiliate's, or everyone's without `affiliateId`. */
export function Rates({
  storefrontId,
  affiliateId,
  canEdit = true,
}: {
  storefrontId: string;
  affiliateId?: string;
  canEdit?: boolean;
}) {
  const qc = useQueryClient();
  const key = ['affiliate-rates', storefrontId, affiliateId ?? null];
  const q = useQuery({ queryKey: key, queryFn: () => api.affiliates.rates(storefrontId, affiliateId) });
  const categories = useCategories();
  const [by, setBy] = useState<'category' | 'product'>('category');
  const [categoryId, setCategoryId] = useState('');
  const [skus, setSkus] = useState<string[]>([]);
  const [type, setType] = useState<CommissionType>('PERCENT');
  const [value, setValue] = useState<number>();

  const add = useMutation({
    mutationFn: () =>
      api.affiliates.setRate(storefrontId, {
        affiliateId: affiliateId ?? null,
        ...(by === 'category' ? { categoryId } : { productSku: skus[0] }),
        type,
        value: value!,
      }),
    onSuccess: (list) => {
      qc.setQueryData(key, list);
      setSkus([]);
      setCategoryId('');
      setValue(undefined);
      toast.success('Rate saved');
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.affiliates.removeRate(storefrontId, id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
  });
  const ready = value !== undefined && (by === 'category' ? !!categoryId : skus.length > 0);

  return (
    <div className="space-y-6">
      {canEdit && (
        <Card title="Add a special rate">
          <div className="space-y-4">
            <Segmented
              value={by}
              onChange={setBy}
              options={[
                { value: 'category', label: 'A category' },
                { value: 'product', label: 'One product' },
              ]}
            />
            {by === 'category' ? (
              <Field label="Category">
                <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Choose a category</option>
                  {categories.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <ProductPicker skus={skus} onChange={setSkus} max={1} />
            )}
            <div className="max-w-sm">
              <p className="label">Commission</p>
              <RateInput
                type={type}
                value={value}
                onChange={(t, v) => {
                  setType(t);
                  setValue(v);
                }}
              />
            </div>
            <button
              type="button"
              className="btn-primary"
              disabled={!ready || add.isPending}
              onClick={() => add.mutate()}
            >
              {add.isPending && <Spinner />} Save rate
            </button>
            <ErrorText error={add.error} />
          </div>
        </Card>
      )}
      <Card title={affiliateId ? 'Rates only this affiliate gets' : 'Rates every affiliate gets'}>
        {q.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : !q.data?.length ? (
          <p className="text-sm text-ink-500">No special rates. The default commission applies to everything.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {q.data.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{targetName(r)}</p>
                  <p className="text-xs text-ink-500">{r.product ? 'Product' : 'Category'}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-medium tabular-nums">{formatRate(r)}</span>
                  {canEdit && (
                    <IconBtn label="Remove rate" danger onClick={() => remove.mutate(r.id)}>
                      <Trash2 className="size-3.5" />
                    </IconBtn>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <ErrorText error={q.error ?? remove.error} />
      </Card>
    </div>
  );
}
