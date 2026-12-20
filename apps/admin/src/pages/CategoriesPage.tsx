import { ApprovalPendingError, type Category, type CategoryImportPreview } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, Pencil, Plus, Search, Shapes, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { SingleImageField } from '../components/ImageUploader';
import { BarButton, type ColumnDef, Pager, SelectionBar, ViewMenu } from '../components/ListControls';
import { RowIssues, SheetDrop, TemplateButton } from '../components/SheetImport';
import { Badge, Card, cx, Drawer, EmptyState, ErrorText, Field, PageHeader, Skeleton, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useListView, useUrlPage } from '../lib/views';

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

const COLUMNS: ColumnDef[] = [
  { key: 'prefix', label: 'SKU prefix' },
  { key: 'products', label: 'Products' },
  { key: 'next', label: 'Next SKU' },
  { key: 'stock', label: 'Stock kept' },
  { key: 'variations', label: 'Variations' },
];
const THUMB = { none: '', sm: 'size-9', md: 'size-12', lg: 'size-20' };
const nextSku = (c: Category) => `${c.skuPrefix}${String(c.nextSkuNumber).padStart(c.skuPadding, '0')}`;

export function CategoriesPage() {
  const qc = useQueryClient();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { view, set, reset } = useListView('categories', {
    layout: 'grid',
    imageSize: 'md',
    columns: ['prefix', 'products', 'next', 'stock', 'variations'],
    pageSize: 24,
  });
  const filtered = (categories.data ?? []).filter(
    (c) => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.skuPrefix.includes(search.toUpperCase()),
  );
  const { page, pages, setPage } = useUrlPage(categories.data ? filtered.length : undefined, view.pageSize);
  const items = filtered.slice((page - 1) * view.pageSize, page * view.pageSize);
  const show = (k: string) => view.columns.includes(k);
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allOnPage = items.length > 0 && items.every((c) => selected.has(c.id));

  const remove = useMutation({
    mutationFn: () => api.categories.remove([...selected]),
    onSuccess: (r) => {
      toast.success(`${r.deleted} ${r.deleted === 1 ? 'category' : 'categories'} deleted`);
      setSelected(new Set());
      void qc.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (e) => {
      if (!(e instanceof ApprovalPendingError)) toast.error(e.message);
    },
    onSettled: () => setConfirmDelete(false),
  });

  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="Each category owns its SKU series (RG001, RG002…), its variations and how their stock is kept."
        actions={
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => setImporting(true)}>
              <FileSpreadsheet className="size-4" /> Import Excel
            </button>
            <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
              <Plus className="size-4" /> New category
            </button>
          </div>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="Name or SKU prefix"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {view.layout === 'list' || items.length ? (
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              className="accent-gold-500"
              checked={allOnPage}
              onChange={() => setSelected(allOnPage ? new Set() : new Set(items.map((c) => c.id)))}
            />
            Select page
          </label>
        ) : null}
        <div className="ml-auto">
          <ViewMenu view={view} onChange={set} onReset={reset} columns={COLUMNS} />
        </div>
      </div>
      {categories.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : !items.length ? (
        <Card>
          <EmptyState icon={<Shapes className="size-5" />} title={search ? 'No category matches' : 'No categories yet'}>
            Create Rings, Necklaces, Earrings… before adding products, or import them from Excel.
          </EmptyState>
        </Card>
      ) : view.layout === 'grid' ? (
        <div className={cx('grid gap-4', view.imageSize === 'lg' ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-3')}>
          {items.map((c) => (
            <Card
              key={c.id}
              className={cx(
                'group relative overflow-hidden transition hover:shadow-pop',
                selected.has(c.id) && 'ring-2 ring-gold-400',
              )}
            >
              {view.imageSize === 'lg' && (
                <div className="-mx-5 -mt-5 mb-4 aspect-[2/1] bg-gradient-to-br from-gold-50 to-ink-100 sm:-mx-6 sm:-mt-6">
                  {c.imageUrl && <img src={c.imageUrl} alt="" className="size-full object-cover" />}
                </div>
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="accent-gold-500"
                    checked={selected.has(c.id)}
                    onChange={() => toggle(c.id)}
                    aria-label={`Select ${c.name}`}
                  />
                  {view.imageSize !== 'none' && view.imageSize !== 'lg' && (
                    <CategoryThumb c={c} className={THUMB[view.imageSize]} />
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
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink-500">
                Next SKU <span className="font-mono text-ink-900">{nextSku(c)}</span>
                <StockModeBadge c={c} />
              </div>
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
      ) : (
        <Card className="p-2 sm:p-2">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-10" />
                  <th>Category</th>
                  {COLUMNS.filter((c) => show(c.key)).map((c) => (
                    <th key={c.key}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr
                    key={c.id}
                    className={cx('clickable', selected.has(c.id) && 'bg-gold-50/60')}
                    onClick={() => setEditing(c)}
                  >
                    <td>
                      <input
                        type="checkbox"
                        className="accent-gold-500"
                        checked={selected.has(c.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggle(c.id)}
                        aria-label={`Select ${c.name}`}
                      />
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        {view.imageSize !== 'none' && <CategoryThumb c={c} className={THUMB[view.imageSize]} />}
                        <span className="font-medium">{c.name}</span>
                      </div>
                    </td>
                    {show('prefix') && <td className="font-mono text-xs">{c.skuPrefix}</td>}
                    {show('products') && <td className="tabular-nums">{c._count?.products ?? 0}</td>}
                    {show('next') && <td className="font-mono text-xs">{nextSku(c)}</td>}
                    {show('stock') && (
                      <td>
                        <StockModeBadge c={c} />
                      </td>
                    )}
                    {show('variations') && (
                      <td className="text-xs text-ink-500">
                        {c.attributes.map((a) => `${a.name} (${a.values.length || 'free'})`).join(', ') || '—'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Pager page={page} pages={pages} total={filtered.length} onPage={setPage} />
      <SelectionBar count={selected.size} onClear={() => setSelected(new Set())}>
        {confirmDelete ? (
          <BarButton danger onClick={() => remove.mutate()} disabled={remove.isPending}>
            <Trash2 className="size-4" /> Yes, delete {selected.size}
          </BarButton>
        ) : (
          <BarButton danger onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-4" /> Delete
          </BarButton>
        )}
      </SelectionBar>
      <CategoryDrawer category={editing} onClose={() => setEditing(null)} />
      <CategoryImportDrawer open={importing} onClose={() => setImporting(false)} />
    </>
  );
}

function CategoryThumb({ c, className }: { c: Category; className: string }) {
  return c.imageUrl ? (
    <img src={c.imageUrl} alt="" className={cx('shrink-0 rounded-2xl object-cover ring-1 ring-ink-200', className)} />
  ) : (
    <span
      className={cx(
        'flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-100 to-gold-50 font-display text-gold-700',
        className,
      )}
    >
      {c.skuPrefix}
    </span>
  );
}

function StockModeBadge({ c }: { c: Category }) {
  return c.stockByVariant ? (
    <Badge tone="gold">Stock per variation</Badge>
  ) : (
    <Badge tone="info">One stock per product</Badge>
  );
}

function CategoryImportDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CategoryImportPreview | null>(null);
  const [downloadImages, setDownloadImages] = useState(true);
  const check = useMutation({
    mutationFn: (f: File) => api.imports.previewCategories(f, f.name),
    onSuccess: setPreview,
  });
  const run = useMutation({
    mutationFn: () => api.imports.importCategories(file!, file!.name, downloadImages),
    onSuccess: (r) => {
      const created = r.saved.filter((s) => s.created).length;
      toast.success(
        `${created} created, ${r.saved.length - created} updated${r.skipped ? `, ${r.skipped} skipped` : ''}`,
      );
      for (const w of r.warnings) toast.warning(w);
      void qc.invalidateQueries({ queryKey: ['categories'] });
      setFile(null);
      setPreview(null);
      onClose();
    },
  });
  return (
    <Drawer
      open={open}
      onClose={onClose}
      wide
      title="Import categories"
      subtitle="One row per category. A SKU prefix that already exists updates that category."
      footer={
        <div className="flex items-center gap-3">
          {preview?.rows.some((r) => r.image) && (
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" checked={downloadImages} onChange={(e) => setDownloadImages(e.target.checked)} />{' '}
              Store image links as WebP
            </label>
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-gold"
              disabled={!preview?.valid || run.isPending}
              onClick={() => run.mutate()}
            >
              {run.isPending ? <Spinner /> : `Import ${preview?.valid ?? 0}`}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 text-sm text-ink-600">
            Columns: Name, SKU prefix, Slug, SKU digits, Stock by variation (Yes/No), Variations ("Size: 6, 7 | Color:
            Gold"), Image link.
          </p>
          <TemplateButton fetch={api.imports.categoryTemplate} filename="ratnakosh-categories-template.xlsx" />
        </div>
        <SheetDrop
          file={file}
          busy={check.isPending}
          onFile={(f) => {
            setFile(f);
            setPreview(null);
            check.mutate(f);
          }}
        />
        <ErrorText error={check.error ?? run.error} />
        {preview && (
          <>
            {preview.columnsMissing.length > 0 && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                Missing column: {preview.columnsMissing.join(', ')}
              </p>
            )}
            <div className="table-wrap rounded-xl ring-1 ring-ink-100">
              <table className="table">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Category</th>
                    <th>Variations</th>
                    <th>Stock</th>
                    <th>Check</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.row} className={r.errors.length ? 'bg-red-50/40' : undefined}>
                      <td className="text-ink-400 tabular-nums">{r.row}</td>
                      <td>
                        <p className="font-medium">
                          {r.name ?? '—'}{' '}
                          <Badge tone={r.action === 'create' ? 'good' : 'neutral'}>
                            {r.action === 'create' ? 'New' : 'Update'}
                          </Badge>
                        </p>
                        <p className="font-mono text-xs text-ink-400">{r.skuPrefix}</p>
                      </td>
                      <td className="text-xs text-ink-600">
                        {r.attributes.map((a) => `${a.name}: ${a.values.join(', ') || 'free text'}`).join(' · ') || '—'}
                      </td>
                      <td className="text-xs">{r.stockByVariant ? 'Per variation' : 'Per product'}</td>
                      <td className="max-w-56">
                        <RowIssues errors={r.errors} warnings={r.warnings} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Drawer>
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
  const [stockByVariant, setStockByVariant] = useState(true);

  useEffect(() => {
    if (!category) return;
    setName(existing?.name ?? '');
    setSkuPrefix(existing?.skuPrefix ?? '');
    setSkuPadding(String(existing?.skuPadding ?? 3));
    setImageUrl(existing?.imageUrl ?? null);
    setStockByVariant(existing?.stockByVariant ?? true);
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
        stockByVariant,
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
        <div>
          <p className="label">How stock is kept</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              {
                value: true,
                title: 'Separate stock per variation',
                text: 'Each combination (e.g. Size 6 · Gold) gets its own SKU, barcode and stock count.',
              },
              {
                value: false,
                title: 'One stock for the product',
                text: 'One SKU and stock count; the variations are options the customer picks.',
              },
            ].map((o) => (
              <button
                key={String(o.value)}
                type="button"
                onClick={() => setStockByVariant(o.value)}
                className={cx(
                  'rounded-xl p-3 text-left ring-1 transition',
                  stockByVariant === o.value
                    ? 'bg-gold-50 ring-2 ring-gold-400'
                    : 'bg-white ring-ink-200 hover:ring-ink-300',
                )}
              >
                <p className="text-sm font-medium">{o.title}</p>
                <p className="mt-0.5 text-xs text-ink-500">{o.text}</p>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-400">
            This is the default for new products; each product can still choose.
          </p>
        </div>
        <ErrorText error={save.error} />
      </form>
    </Drawer>
  );
}
