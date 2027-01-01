import type { ProductUpdatePreview, ProductUpdateResult } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Download, FileUp, ImageDown, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ImportProgress, useImportJob } from '../components/ImportJob';
import { PRODUCT_SHEET_NOTE, RowIssues, saveBlob, SheetDrop, useLongList } from '../components/SheetImport';
import { Badge, Card, cx, ErrorText, PageHeader, Segmented, Spinner } from '../components/ui';
import { api } from '../lib/api';

type Filter = 'changes' | 'errors' | 'all';

export function BulkUpdateProductsPage() {
  const [categoryId, setCategoryId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ProductUpdatePreview | null>(null);
  const [downloadImages, setDownloadImages] = useState(true);
  const [filter, setFilter] = useState<Filter>('changes');
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const { job, finished, start, clear, busy } = useImportJob('update', (j) => `${j.createdCount} products updated`);

  const exportSheet = async () => {
    setExporting(true);
    try {
      const blob = await api.imports.exportProducts(categoryId ? { categoryId } : {});
      saveBlob(blob, `ratnakosh-products-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not download the products');
    } finally {
      setExporting(false);
    }
  };
  const check = useMutation({
    mutationFn: (f: File) => api.imports.previewProductUpdates(f, f.name),
    onSuccess: (p) => {
      setPreview(p);
      clear();
      setFilter(p.invalid && !p.changed ? 'errors' : 'changes');
    },
  });
  const run = useMutation({
    mutationFn: () => api.imports.updateProducts(file!, file!.name, downloadImages),
    onSuccess: start,
  });
  const onFile = (f: File) => {
    if (busy) {
      toast.error('Please wait: the last update is still running.');
      return;
    }
    setFile(f);
    setPreview(null);
    clear();
    check.mutate(f);
  };
  const again = () => {
    setFile(null);
    setPreview(null);
    clear();
  };
  const rows = (preview?.rows ?? []).filter((r) =>
    filter === 'errors' ? r.errors.length : filter === 'changes' ? !r.errors.length && r.changes.length : true,
  );
  const [shown, moreRows] = useLongList(rows, `${filter}:${file?.name}:${preview?.total}`);
  const imageChanges =
    preview?.rows.some((r) => !r.errors.length && r.changes.some((c) => c.startsWith('Images'))) ?? false;

  return (
    <>
      <PageHeader
        title="Bulk update products"
        subtitle="Download your products as Excel, change prices, discounts, names, categories or images, and upload it back."
        actions={
          <Link to="/products" className="btn-secondary">
            <ArrowLeft className="size-4" /> Products
          </Link>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <Step n={1} title="Download your products">
            One row per product with its SKU, details, images and a price, discount, MOQ and visible column for every
            storefront.
          </Step>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <select className="input h-10 w-auto" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">All categories</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button type="button" className="btn-secondary" disabled={exporting} onClick={exportSheet}>
              {exporting ? <Spinner /> : <Download className="size-4" />} Download Excel
            </button>
          </div>
          <div className="mt-6 border-t border-ink-100 pt-5">
            <Step n={2} title="Edit and upload">
              Change only what you need; empty cells stay as they are. Keep the SKU column. Write "off" in a
              storefront's price to take the product off it. The Help sheet explains every column.
            </Step>
          </div>
          <div className="mt-4">
            <SheetDrop onFile={onFile} busy={check.isPending} file={file} note={PRODUCT_SHEET_NOTE} />
          </div>
          <ErrorText error={check.error} />
        </Card>

        <Card className="p-0 sm:p-0 lg:col-span-2">
          {job?.status === 'running' ? (
            <ImportProgress job={job} verb="Updating from" made="updated" />
          ) : finished?.status === 'failed' ? (
            <div className="flex min-h-72 flex-col items-center justify-center gap-3 p-8 text-center">
              <XCircle className="size-8 text-red-600" />
              <p className="font-medium">The update stopped after {finished.processed} rows</p>
              <p className="max-w-md text-sm text-ink-500">
                {finished.createdCount} products were updated before it stopped: {finished.error}. Upload the file again
                to finish the rest; rows already updated show no changes.
              </p>
              <button type="button" className="btn-secondary" onClick={again}>
                Upload a file
              </button>
            </div>
          ) : finished?.result ? (
            <UpdateResult result={finished.result as ProductUpdateResult} onAgain={again} />
          ) : !preview ? (
            <div className="flex h-full min-h-72 flex-col items-center justify-center p-8 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-gold-50 text-gold-600">
                <FileUp className="size-5" />
              </span>
              <p className="mt-4 font-medium">Nothing is saved until you confirm</p>
              <p className="mt-1 max-w-sm text-sm text-ink-500">
                After you upload, every row is compared with the product, and you see each change, old and new, before
                applying it.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4 sm:p-5">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="good">{preview.changed} to update</Badge>
                  <Badge tone="neutral">{preview.unchanged} unchanged</Badge>
                  {preview.invalid > 0 && <Badge tone="bad">{preview.invalid} with errors</Badge>}
                </div>
                <div className="ml-auto">
                  <Segmented<Filter>
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { value: 'changes', label: `Changes ${preview.changed}` },
                      { value: 'errors', label: `Errors ${preview.invalid}` },
                      { value: 'all', label: `All ${preview.total}` },
                    ]}
                  />
                </div>
              </div>
              {preview.columnsMissing.length > 0 && (
                <p className="m-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  The SKU column is missing. Start from the downloaded Excel.
                </p>
              )}
              <div className="table-wrap max-h-[28rem] overflow-y-auto px-2">
                <table className="table">
                  <thead className="sticky top-0 bg-white">
                    <tr>
                      <th>Row</th>
                      <th>Product</th>
                      <th>Changes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.row} className={cx(r.errors.length > 0 && 'bg-red-50/40')}>
                        <td className="text-ink-400 tabular-nums">{r.row}</td>
                        <td className="max-w-64">
                          <p className="font-medium">{r.name ?? <span className="text-ink-400">Unknown</span>}</p>
                          <p className="font-mono text-xs text-ink-500">{r.sku ?? '—'}</p>
                        </td>
                        <td className="text-sm">
                          {r.errors.length ? (
                            <RowIssues errors={r.errors} warnings={r.warnings} />
                          ) : r.changes.length ? (
                            <ul className="space-y-0.5">
                              {r.changes.map((c) => (
                                <li key={c} className="text-ink-700">
                                  {c}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-ink-400">No change</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={3} className="py-10 text-center text-sm text-ink-500">
                          {filter === 'changes' ? 'Nothing to change in this file.' : 'No rows here.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {moreRows}
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-ink-100 p-4 sm:p-5">
                {imageChanges && (
                  <label className="flex items-center gap-2 text-sm text-ink-700">
                    <input
                      type="checkbox"
                      checked={downloadImages}
                      onChange={(e) => setDownloadImages(e.target.checked)}
                    />
                    <ImageDown className="size-4 text-gold-600" /> Download new image links and store them as WebP
                  </label>
                )}
                <div className="ml-auto flex items-center gap-3">
                  {preview.invalid > 0 && (
                    <span className="text-xs text-ink-500">{preview.invalid} rows with errors will be skipped</span>
                  )}
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={!preview.changed || run.isPending}
                    onClick={() => run.mutate()}
                  >
                    {run.isPending ? <Spinner /> : <CheckCircle2 className="size-4" />} Update {preview.changed} product
                    {preview.changed === 1 ? '' : 's'}
                  </button>
                </div>
              </div>
              <div className="px-4 pb-4">
                <ErrorText error={run.error} />
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink-950 text-xs font-semibold text-gold-300">
        {n}
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-1 text-sm text-ink-500">{children}</p>
      </div>
    </div>
  );
}

function UpdateResult({ result, onAgain }: { result: ProductUpdateResult; onAgain: () => void }) {
  const [shown, moreRows] = useLongList(result.updated, result);
  const [failed, moreFailed] = useLongList(result.failed, result);
  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <CheckCircle2 className="size-5 text-emerald-600" />
        <p className="font-medium">{result.updated.length} products updated</p>
        {result.unchanged > 0 && <Badge tone="neutral">{result.unchanged} unchanged</Badge>}
        {result.skipped > 0 && <Badge tone="warn">{result.skipped} skipped</Badge>}
        {(result.sentForApproval ?? 0) > 0 && <Badge tone="gold">{result.sentForApproval} sent for approval</Badge>}
        {result.failed.length > 0 && <Badge tone="bad">{result.failed.length} failed</Badge>}
        <button type="button" className="btn-secondary ml-auto" onClick={onAgain}>
          Update another file
        </button>
      </div>
      <ul className="mt-4 max-h-[26rem] divide-y divide-ink-100 overflow-y-auto rounded-xl ring-1 ring-ink-100">
        {shown.map((u) => (
          <li key={u.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
            <span className="w-10 text-xs text-ink-400 tabular-nums">#{u.row}</span>
            <div className="min-w-0 flex-1">
              <Link to={`/products/${u.id}`} className="font-medium hover:text-gold-700">
                {u.name}
              </Link>
              {u.warnings.map((w) => (
                <p key={w} className="truncate text-xs text-amber-600">
                  {w}
                </p>
              ))}
            </div>
            <span className="text-xs text-ink-500">
              {u.changes} change{u.changes === 1 ? '' : 's'}
            </span>
            <span className="font-mono text-xs text-ink-500">{u.sku}</span>
          </li>
        ))}
        {moreRows && <li>{moreRows}</li>}
        {failed.map((f) => (
          <li key={f.row} className="flex gap-3 px-4 py-2.5 text-sm">
            <span className="w-10 text-xs text-ink-400 tabular-nums">#{f.row}</span>
            <span className="flex-1 font-mono text-xs">{f.sku}</span>
            <span className="text-xs text-red-600">{f.error}</span>
          </li>
        ))}
        {moreFailed && <li>{moreFailed}</li>}
      </ul>
    </div>
  );
}
