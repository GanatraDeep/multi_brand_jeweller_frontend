import type { Category } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Shapes, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, PageHeader, Skeleton, Spinner } from '../components/ui';
import { SingleImageField } from '../components/ImageUploader';
import { api } from '../lib/api';

interface AttrDraft {
  key: number;
  name: string;
  values: string;
}

let seq = 0;
const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function CategoriesPage() {
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const [editing, setEditing] = useState<Category | 'new' | null>(null);

  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="Each category owns its SKU series (RG001, RG002…) and the variations its products can have."
        actions={
          <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> New category
          </button>
        }
      />
      {categories.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : !categories.data?.length ? (
        <Card>
          <EmptyState icon={<Shapes className="size-5" />} title="No categories yet">
            Create Rings, Necklaces, Earrings… before adding products.
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.data.map((c) => (
            <Card key={c.id} className="group relative transition hover:shadow-pop">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {c.imageUrl ? (
                    <img src={c.imageUrl} alt="" className="size-12 rounded-2xl object-cover ring-1 ring-ink-200" />
                  ) : (
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-100 to-gold-50 font-display text-lg text-gold-700">
                      {c.skuPrefix}
                    </span>
                  )}
                  <div>
                    <p className="font-display text-lg">{c.name}</p>
                    <p className="text-xs text-ink-400">{c._count?.products ?? 0} products</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost size-9 p-0"
                  onClick={() => setEditing(c)}
                  aria-label={`Edit ${c.name}`}
                >
                  <Pencil className="size-4" />
                </button>
              </div>
              <p className="mt-4 text-sm text-ink-500">
                Next SKU{' '}
                <span className="font-mono text-ink-900">{`${c.skuPrefix}${String(c.nextSkuNumber).padStart(c.skuPadding, '0')}`}</span>
              </p>
              {c.attributes.length > 0 && (
                <div className="mt-3 space-y-2">
                  {c.attributes.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-medium text-ink-500">{a.name}</span>
                      {a.values.slice(0, 6).map((v) => (
                        <Badge key={v}>{v}</Badge>
                      ))}
                      {a.values.length > 6 && <span className="text-xs text-ink-400">+{a.values.length - 6}</span>}
                      {!a.values.length && <span className="text-xs text-ink-400">free text</span>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      <CategoryDrawer category={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function CategoryDrawer({ category, onClose }: { category: Category | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient();
  const existing = category && category !== 'new' ? category : null;
  const [name, setName] = useState('');
  const [skuPrefix, setSkuPrefix] = useState('');
  const [skuPadding, setSkuPadding] = useState('3');
  const [attrs, setAttrs] = useState<AttrDraft[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!category) return;
    setName(existing?.name ?? '');
    setSkuPrefix(existing?.skuPrefix ?? '');
    setSkuPadding(String(existing?.skuPadding ?? 3));
    setImageUrl(existing?.imageUrl ?? null);
    setAttrs(
      existing?.attributes.map((a) => ({ key: ++seq, name: a.name, values: a.values.join(', ') })) ?? [
        { key: ++seq, name: 'Size', values: '' },
      ],
    );
  }, [category, existing]);

  const save = useMutation({
    mutationFn: () => {
      const attributes = attrs
        .filter((a) => a.name.trim())
        .map((a, i) => ({
          name: a.name.trim(),
          values: a.values
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
          sortOrder: i,
        }));
      const body = {
        name,
        slug: existing?.slug ?? slugify(name),
        skuPrefix,
        skuPadding: Number(skuPadding),
        imageUrl,
        attributes,
      };
      return existing ? api.categories.update(existing.id, body) : api.categories.create(body);
    },
    onSuccess: (c) => {
      void qc.invalidateQueries({ queryKey: ['categories'] });
      toast.success(existing ? `${c.name} updated` : `${c.name} created`);
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const preview = skuPrefix
    ? `${skuPrefix.toUpperCase()}${String(existing?.nextSkuNumber ?? 1).padStart(Number(skuPadding) || 1, '0')}`
    : '—';

  return (
    <Drawer
      open={!!category}
      onClose={onClose}
      title={existing ? `Edit ${existing.name}` : 'New category'}
      subtitle={`First SKU: ${preview}`}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="category-form" className="btn-gold" disabled={save.isPending}>
            {save.isPending ? <Spinner /> : 'Save category'}
          </button>
        </div>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-5">
        <Field label="Name">
          <input
            className="input"
            required
            placeholder="e.g. Rings"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <div>
          <p className="label">Cover image</p>
          <SingleImageField value={imageUrl} onChange={setImageUrl} />
          <p className="mt-1.5 text-xs text-ink-400">Shown on the storefront's "Shop by category" tiles.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="SKU prefix" hint="1 to 6 letters">
            <input
              className="input font-mono uppercase"
              required
              pattern="[A-Za-z]{1,6}"
              maxLength={6}
              value={skuPrefix}
              onChange={(e) => setSkuPrefix(e.target.value.toUpperCase())}
              disabled={!!existing && (existing._count?.products ?? 0) > 0}
            />
          </Field>
          <Field label="Digits">
            <select className="input" value={skuPadding} onChange={(e) => setSkuPadding(e.target.value)}>
              {[2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} ({'0'.repeat(n - 1)}1)
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="label mb-0">Variations</p>
            <button
              type="button"
              className="text-sm font-medium text-gold-600 hover:text-gold-700"
              onClick={() => setAttrs((a) => [...a, { key: ++seq, name: '', values: '' }])}
            >
              + Add variation
            </button>
          </div>
          <div className="space-y-2">
            {attrs.map((a) => (
              <div key={a.key} className="flex gap-2">
                <input
                  className="input w-32"
                  placeholder="Size"
                  aria-label="Variation name"
                  value={a.name}
                  onChange={(e) =>
                    setAttrs((all) => all.map((x) => (x.key === a.key ? { ...x, name: e.target.value } : x)))
                  }
                />
                <input
                  className="input flex-1"
                  placeholder="6, 7, 8 (comma separated)"
                  aria-label="Values"
                  value={a.values}
                  onChange={(e) =>
                    setAttrs((all) => all.map((x) => (x.key === a.key ? { ...x, values: e.target.value } : x)))
                  }
                />
                <button
                  type="button"
                  className="btn-ghost size-10 shrink-0 p-0"
                  onClick={() => setAttrs((all) => all.filter((x) => x.key !== a.key))}
                  aria-label="Remove variation"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-400">
            Products in this category can be created in every combination, e.g. Size × Colour.
          </p>
        </div>
        <ErrorText error={save.error} />
      </form>
    </Drawer>
  );
}
