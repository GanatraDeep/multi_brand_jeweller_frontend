import { formatInr, type ImportJob, type ProductImportPreview, type ProductImportResult } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, CopyCheck, FileUp, ImageDown, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { RowIssues, SheetDrop, TemplateButton } from '../components/SheetImport';
import { Badge, Card, cx, ErrorText, PageHeader, Segmented, Spinner } from '../components/ui';
import { api } from '../lib/api';

type Filter = 'all' | 'errors' | 'ready';

export function ImportProductsPage() {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ProductImportPreview | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [downloadImages, setDownloadImages] = useState(true);
  const [skipExisting, setSkipExisting] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');

  // Pick up an import that is still running, for example after a refresh.
  const recent = useQuery({ queryKey: ['import-jobs'], queryFn: api.imports.importJobs, staleTime: 0 });
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !recent.data) return;
    resumed.current = true;
    const running = recent.data.find((j) => j.status === 'running');
    if (running) setJobId(running.id);
  }, [recent.data]);

  const job = useQuery({
    queryKey: ['import-job', jobId],
    queryFn: () => api.imports.importJob(jobId!),
    enabled: !!jobId,
    refetchInterval: (q) => (q.state.data?.status === 'running' || !q.state.data ? 1500 : false),
  });
  const finished = job.data && job.data.status !== 'running' ? job.data : null;
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (!finished || announced.current === finished.id) return;
    announced.current = finished.id;
    void qc.invalidateQueries({ queryKey: ['products'] });
    if (finished.status === 'done') toast.success(`${finished.createdCount} products imported`);
    else toast.error('The import stopped with an error');
  }, [finished, qc]);

  const check = useMutation({
    mutationFn: (f: File) => api.imports.previewProducts(f, f.name),
    onSuccess: (p) => {
      setPreview(p);
      setJobId(null);
      setFilter(p.valid < p.total ? 'errors' : 'all');
    },
  });
  const run = useMutation({
    mutationFn: () => api.imports.importProducts(file!, file!.name, downloadImages, skipExisting),
    onSuccess: (j) => {
      qc.setQueryData(['import-job', j.id], j);
      setJobId(j.id);
    },
  });

  const onFile = (f: File) => {
    setFile(f);
    setPreview(null);
    setJobId(null);
    check.mutate(f);
  };
  const rows = (preview?.rows ?? []).filter((r) =>
    filter === 'errors' ? r.errors.length : filter === 'ready' ? !r.errors.length : true,
  );
  const invalid = preview ? preview.total - preview.valid : 0;
  const withImages = preview?.rows.filter((r) => !r.errors.length && r.images.length).length ?? 0;
  const existing = preview?.existing ?? 0;
  const toCreate = preview ? preview.valid - (skipExisting ? existing : 0) : 0;
  const again = () => {
    setFile(null);
    setPreview(null);
    setJobId(null);
  };

  return (
    <>
      <PageHeader
        title="Import products"
        subtitle="Add many designs at once from Excel or CSV, with prices for each storefront and image links."
        actions={
          <Link to="/products" className="btn-secondary">
            <ArrowLeft className="size-4" /> Products
          </Link>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <Step n={1} title="Get the template">
            It has a price, discount and MOQ column for every storefront, and a Help sheet that lists your categories.
          </Step>
          <div className="mt-4">
            <TemplateButton fetch={api.imports.productTemplate} filename="ratnakosh-products-template.xlsx" />
          </div>
          <div className="mt-6 border-t border-ink-100 pt-5">
            <Step n={2} title="Fill it and upload">
              One row per design. Variant values such as "6, 7, 8" become separate SKUs. Leave a storefront's price
              empty to keep the product off it.
            </Step>
          </div>
          <div className="mt-4">
            <SheetDrop onFile={onFile} busy={check.isPending} file={file} />
          </div>
          <ErrorText error={check.error} />
        </Card>

        <Card className="p-0 sm:p-0 lg:col-span-2">
          {job.data?.status === 'running' ? (
            <ImportProgress job={job.data} />
          ) : finished?.status === 'failed' ? (
            <div className="flex min-h-72 flex-col items-center justify-center gap-3 p-8 text-center">
              <XCircle className="size-8 text-red-600" />
              <p className="font-medium">The import stopped after {finished.processed} rows</p>
              <p className="max-w-md text-sm text-ink-500">
                {finished.createdCount} products were created before it stopped: {finished.error}. Upload the file
                again; products that already exist are skipped.
              </p>
              <button type="button" className="btn-secondary" onClick={again}>
                Import a file
              </button>
            </div>
          ) : finished?.result ? (
            <ImportResult result={finished.result} onAgain={again} />
          ) : !preview ? (
            <div className="flex h-full min-h-72 flex-col items-center justify-center p-8 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-gold-50 text-gold-600">
                <FileUp className="size-5" />
              </span>
              <p className="mt-4 font-medium">Nothing is saved until you confirm</p>
              <p className="mt-1 max-w-sm text-sm text-ink-500">
                After you upload, every row is checked and you see exactly what will be created and what needs fixing.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4 sm:p-5">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="good">{preview.valid} ready</Badge>
                  {invalid > 0 && <Badge tone="bad">{invalid} with errors</Badge>}
                  {preview.storefrontColumns.length > 0 && (
                    <Badge tone="gold">Prices for {preview.storefrontColumns.join(', ')}</Badge>
                  )}
                </div>
                <div className="ml-auto">
                  <Segmented<Filter>
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { value: 'all', label: `All ${preview.total}` },
                      { value: 'errors', label: `Errors ${invalid}` },
                      { value: 'ready', label: `Ready ${preview.valid}` },
                    ]}
                  />
                </div>
              </div>
              {preview.columnsMissing.length > 0 && (
                <p className="m-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  Missing column{preview.columnsMissing.length > 1 ? 's' : ''}: {preview.columnsMissing.join(', ')}.
                  Start from the template.
                </p>
              )}
              {preview.unknownPriceColumns.length > 0 && (
                <p className="m-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
                  These columns don't match a storefront and will be ignored: {preview.unknownPriceColumns.join(', ')}.
                </p>
              )}
              <div className="table-wrap max-h-[28rem] overflow-y-auto px-2">
                <table className="table">
                  <thead className="sticky top-0 bg-white">
                    <tr>
                      <th>Row</th>
                      <th>Product</th>
                      <th>Variants</th>
                      <th>Prices</th>
                      <th>Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.row} className={cx(r.errors.length > 0 && 'bg-red-50/40')}>
                        <td className="text-ink-400 tabular-nums">{r.row}</td>
                        <td>
                          <p className="font-medium">{r.name ?? <span className="text-ink-400">No name</span>}</p>
                          <p className="text-xs text-ink-500">
                            {r.category ?? '—'} · cost {formatInr(r.costPrice)}
                            {r.images.length > 0 && ` · ${r.images.length} image${r.images.length > 1 ? 's' : ''}`}
                          </p>
                        </td>
                        <td className="text-xs text-ink-600">{r.variants.length ? r.variants.join(', ') : '—'}</td>
                        <td className="text-xs">
                          {r.prices.length
                            ? r.prices.map((p) => (
                                <p key={p.storefront}>
                                  <span className="text-ink-500">{p.storefront}</span> {formatInr(p.price)}
                                  {p.discountPercent > 0 && (
                                    <span className="text-emerald-600"> −{p.discountPercent}%</span>
                                  )}
                                </p>
                              ))
                            : '—'}
                        </td>
                        <td className="max-w-64">
                          <RowIssues errors={r.errors} warnings={r.warnings} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-ink-100 p-4 sm:p-5">
                {withImages > 0 && (
                  <label className="flex items-center gap-2 text-sm text-ink-700">
                    <input
                      type="checkbox"
                      checked={downloadImages}
                      onChange={(e) => setDownloadImages(e.target.checked)}
                    />
                    <ImageDown className="size-4 text-gold-600" /> Download image links and store them as WebP
                  </label>
                )}
                {existing > 0 && (
                  <label className="flex items-center gap-2 text-sm text-ink-700">
                    <input type="checkbox" checked={skipExisting} onChange={(e) => setSkipExisting(e.target.checked)} />
                    <CopyCheck className="size-4 text-gold-600" /> Skip {existing} product{existing === 1 ? '' : 's'}{' '}
                    that already exist
                  </label>
                )}
                <div className="ml-auto flex items-center gap-3">
                  {invalid > 0 && (
                    <span className="text-xs text-ink-500">{invalid} rows with errors will be skipped</span>
                  )}
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={!toCreate || run.isPending}
                    onClick={() => run.mutate()}
                  >
                    {run.isPending ? <Spinner /> : <CheckCircle2 className="size-4" />} Import {toCreate} product
                    {toCreate === 1 ? '' : 's'}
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

function ImportProgress({ job }: { job: ImportJob }) {
  const pct = job.total ? Math.round((job.processed / job.total) * 100) : 0;
  return (
    <div className="flex min-h-72 flex-col justify-center p-6 sm:p-10">
      <div className="flex items-center gap-2">
        <Spinner />
        <p className="font-medium">Importing {job.filename ?? 'your file'}</p>
        <span className="ml-auto font-medium tabular-nums">{pct}%</span>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-ink-100">
        <div className="h-full rounded-full bg-gold-500 transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-600 tabular-nums">
        <span>
          {job.processed.toLocaleString('en-IN')} of {job.total.toLocaleString('en-IN')} rows
        </span>
        <span className="text-emerald-700">{job.createdCount.toLocaleString('en-IN')} created</span>
        {job.failedCount > 0 && <span className="text-red-600">{job.failedCount} failed</span>}
        {job.imagesTotal > 0 && (
          <span>
            {job.imagesDone.toLocaleString('en-IN')} of {job.imagesTotal.toLocaleString('en-IN')} images saved
          </span>
        )}
      </div>
      <p className="mt-6 rounded-xl bg-gold-50 px-4 py-3 text-sm text-ink-600">
        This runs on the server. You can leave this page or keep working; come back here to see the progress. Please
        don't upload the same file again while it runs.
      </p>
    </div>
  );
}

function ImportResult({ result, onAgain }: { result: ProductImportResult; onAgain: () => void }) {
  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <CheckCircle2 className="size-5 text-emerald-600" />
        <p className="font-medium">{result.created.length} products created</p>
        {result.existing > 0 && <Badge tone="neutral">{result.existing} already existed</Badge>}
        {result.skipped > 0 && <Badge tone="warn">{result.skipped} skipped</Badge>}
        {(result.sentForApproval ?? 0) > 0 && <Badge tone="gold">{result.sentForApproval} sent for approval</Badge>}
        {result.failed.length > 0 && <Badge tone="bad">{result.failed.length} failed</Badge>}
        <button type="button" className="btn-secondary ml-auto" onClick={onAgain}>
          Import another file
        </button>
      </div>
      <ul className="mt-4 max-h-[26rem] divide-y divide-ink-100 overflow-y-auto rounded-xl ring-1 ring-ink-100">
        {result.created.map((c) => (
          <li key={c.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
            <span className="w-10 text-xs text-ink-400 tabular-nums">#{c.row}</span>
            <div className="min-w-0 flex-1">
              <Link to={`/products/${c.id}`} className="font-medium hover:text-gold-700">
                {c.name}
              </Link>
              {c.warnings.map((w) => (
                <p key={w} className="truncate text-xs text-amber-600">
                  {w}
                </p>
              ))}
            </div>
            <span className="font-mono text-xs text-ink-500">{c.sku}</span>
          </li>
        ))}
        {result.failed.map((f) => (
          <li key={f.row} className="flex gap-3 px-4 py-2.5 text-sm">
            <span className="w-10 text-xs text-ink-400 tabular-nums">#{f.row}</span>
            <span className="flex-1">{f.name}</span>
            <span className="text-xs text-red-600">{f.error}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
