import type { PriceRulesOptions, ProductUpdateResult } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { ImportProgress, useImportJob } from '../components/ImportJob';
import { RowIssues, useLongList } from '../components/SheetImport';
import { Badge, Card, ErrorText, Field, PageHeader, Segmented, Skeleton, Spinner, Toggle } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

const count = (n: number) => `${n.toLocaleString('en-IN')} product${n === 1 ? '' : 's'}`;

/** Owner only: applies the saved price rules to products that already exist, after showing every old and new price. */
export function ApplyPriceRulesPage() {
  const { me } = useSession();
  if (!me.isSuperAdmin) return <Navigate to="/" replace />;
  return <ApplyPriceRules />;
}

function ApplyPriceRules() {
  const qc = useQueryClient();
  const [options, setOptions] = useState<PriceRulesOptions>({ addToBrands: false, changeCost: false });
  const [filter, setFilter] = useState<'changes' | 'skipped'>('changes');
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const { job, finished, start, clear, busy } = useImportJob('update', (j) => `${count(j.createdCount)} updated`);
  const preview = useQuery({
    queryKey: ['price-rules-preview', options],
    queryFn: () => api.imports.previewPriceRules(options),
    enabled: !job,
    // Always what is saved right now: rules and prices change on other pages.
    gcTime: 0,
    staleTime: 0,
  });
  const run = useMutation({ mutationFn: () => api.imports.applyPriceRules(options), onSuccess: start });
  const p = preview.data;
  const rows = (p?.rows ?? []).filter((r) => (filter === 'skipped' ? r.errors.length > 0 : r.changes.length > 0));
  const [shown, moreRows] = useLongList(rows, `${filter}:${JSON.stringify(options)}`);
  const again = () => {
    qc.removeQueries({ queryKey: ['price-rules-preview'] });
    clear();
  };
  const set = (patch: Partial<PriceRulesOptions>) => {
    setOptions((o) => ({ ...o, ...patch }));
    setFilter('changes');
  };
  const result = finished?.result as ProductUpdateResult | undefined;

  return (
    <>
      <PageHeader
        title="Apply price rules"
        subtitle="Recalculates the prices of products you already have from your base brand's price."
        actions={
          <Link to="/settings/pricing" className="btn-secondary">
            <ArrowLeft className="size-4" /> Price rules
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="What to change" className="self-start">
          <fieldset className="space-y-5" disabled={!!job}>
            <Field label="Products">
              <select
                className="input"
                value={options.categoryId ?? ''}
                onChange={(e) => set({ categoryId: e.target.value || undefined })}
              >
                <option value="">All categories</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Toggle
              checked={options.addToBrands}
              onChange={(addToBrands) => set({ addToBrands })}
              label="Add products to brands they are not on yet"
              hint="They go on sale there at the calculated price."
            />
            <Toggle
              checked={options.changeCost}
              onChange={(changeCost) => set({ changeCost })}
              label="Replace purchase prices too"
              hint="Off: only products without a purchase price get one."
            />
          </fieldset>
          <p className="mt-5 border-t border-ink-100 pt-4 text-xs text-ink-500">
            Prices you typed by hand are replaced too if a rule covers that brand. Your base brand's price, discounts,
            MOQ and visibility stay the same, and archived products are left alone.
          </p>
        </Card>

        <Card className="p-0 sm:p-0 lg:col-span-2">
          {job?.status === 'running' ? (
            <ImportProgress job={job} verb="Updating from" made="updated" />
          ) : finished ? (
            <div className="flex min-h-72 flex-col items-center justify-center gap-3 p-8 text-center">
              {finished.status === 'failed' ? (
                <XCircle className="size-8 text-red-600" />
              ) : (
                <CheckCircle2 className="size-8 text-emerald-600" />
              )}
              <p className="font-medium">
                {finished.status === 'failed' ? 'It stopped early. ' : ''}
                {count(finished.createdCount)} updated
              </p>
              {finished.error && <p className="max-w-md text-sm text-ink-500">{finished.error}</p>}
              {result?.failed.slice(0, 10).map((f) => (
                <p key={f.row} className="text-sm text-red-600">
                  {f.sku}: {f.error}
                </p>
              ))}
              {finished.failedCount > 10 && (
                <p className="text-sm text-red-600">{count(finished.failedCount)} could not be updated.</p>
              )}
              <button type="button" className="btn-secondary" onClick={again}>
                Check again
              </button>
            </div>
          ) : preview.error ? (
            <div className="p-5">
              <ErrorText error={preview.error} />
            </div>
          ) : !p ? (
            <div className="p-5">
              <Skeleton className="h-72 w-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4 sm:p-5">
                <Badge tone="neutral">{count(p.unchanged)} stay the same</Badge>
                <div className="ml-auto">
                  <Segmented<'changes' | 'skipped'>
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { value: 'changes', label: `Changes ${p.changed}` },
                      { value: 'skipped', label: `No base price ${p.invalid}` },
                    ]}
                  />
                </div>
              </div>
              <div className="table-wrap max-h-[28rem] overflow-y-auto px-2">
                <table className="table min-w-0!">
                  <thead className="sticky top-0 bg-white">
                    <tr>
                      <th>Product</th>
                      <th>Old and new price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.row}>
                        <td className="max-w-64">
                          <Link to={`/products/${r.productId}`} className="font-medium hover:text-gold-700">
                            {r.name}
                          </Link>
                          <p className="font-mono text-xs text-ink-500">{r.sku}</p>
                        </td>
                        <td className="text-sm">
                          {r.errors.length ? (
                            <RowIssues errors={r.errors} warnings={r.warnings} />
                          ) : (
                            <ul className="space-y-0.5 text-ink-700 tabular-nums">
                              {r.changes.map((c) => (
                                <li key={c}>{c}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={2} className="py-10 text-center text-sm text-ink-500">
                          {filter === 'skipped'
                            ? 'Every product has a base price.'
                            : options.addToBrands
                              ? 'Nothing to change. Every price already follows your rules.'
                              : 'Nothing to change here. Products not on a brand yet are left out unless you turn that on.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {moreRows}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ink-100 p-4 sm:p-5">
                <span className="text-xs text-ink-500">Nothing is changed until you confirm.</span>
                <button
                  type="button"
                  className="btn-gold"
                  disabled={!p.changed || run.isPending || busy || preview.isFetching}
                  onClick={() => run.mutate()}
                >
                  {run.isPending ? <Spinner /> : <CheckCircle2 className="size-4" />} Update {count(p.changed)}
                </button>
              </div>
              {run.error && (
                <div className="px-4 pb-4">
                  <ErrorText error={run.error} />
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
