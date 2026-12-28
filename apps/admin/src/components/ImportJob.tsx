import type { ImportJob } from '@jeweller/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { Spinner } from './ui';

/**
 * Follows an import or bulk update running on the server. Picks up one of this kind that is still running,
 * for example after a refresh, and refreshes the product list when it ends.
 */
export function useImportJob(kind: ImportJob['kind'], done: (job: ImportJob) => string) {
  const qc = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const recent = useQuery({
    queryKey: ['import-jobs'],
    queryFn: api.imports.importJobs,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const resumed = useRef(false);
  useEffect(() => {
    // Wait for a fresh answer: the cached list from an earlier visit may predate the running import.
    if (resumed.current || !recent.data || !recent.isFetchedAfterMount) return;
    resumed.current = true;
    const running = recent.data.find((j) => j.status === 'running' && j.kind === kind);
    if (running) setJobId(running.id);
  }, [recent.data, recent.isFetchedAfterMount, kind]);

  const job = useQuery({
    queryKey: ['import-job', jobId],
    queryFn: () => api.imports.importJob(jobId!),
    enabled: !!jobId,
    refetchInterval: (q) => (q.state.data?.status === 'running' || !q.state.data ? 1500 : false),
  });
  const finished = job.data && job.data.status !== 'running' ? job.data : null;
  const announced = useRef<string | null>(null);
  const doneRef = useRef(done);
  doneRef.current = done;
  useEffect(() => {
    if (!finished || announced.current === finished.id) return;
    announced.current = finished.id;
    void qc.invalidateQueries({ queryKey: ['products'] });
    void qc.invalidateQueries({ queryKey: ['import-jobs'] });
    if (finished.status === 'done') toast.success(doneRef.current(finished));
    else toast.error('It stopped with an error');
  }, [finished, qc]);

  const start = (j: ImportJob) => {
    qc.setQueryData(['import-job', j.id], j);
    setJobId(j.id);
  };
  const current = jobId ? job.data : undefined;
  return {
    job: current,
    finished,
    start,
    clear: () => setJobId(null),
    /** True while one is running, or while we are still asking the server whether one is. */
    busy: current?.status === 'running' || !recent.isFetchedAfterMount,
  };
}

export function ImportProgress({
  job,
  verb = 'Importing',
  made = 'created',
}: {
  job: ImportJob;
  verb?: string;
  made?: string;
}) {
  const pct = job.total ? Math.round((job.processed / job.total) * 100) : 0;
  const n = (v: number) => v.toLocaleString('en-IN');
  return (
    <div className="flex min-h-72 flex-col justify-center p-6 sm:p-10">
      <div className="flex items-center gap-2">
        <Spinner />
        <p className="font-medium">
          {verb} {job.filename ?? 'your file'}
        </p>
        <span className="ml-auto font-medium tabular-nums">{pct}%</span>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-ink-100">
        <div className="h-full rounded-full bg-gold-500 transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-600 tabular-nums">
        <span>
          {n(job.processed)} of {n(job.total)} rows
        </span>
        <span className="text-emerald-700">
          {n(job.createdCount)} {made}
        </span>
        {job.failedCount > 0 && <span className="text-red-600">{job.failedCount} failed</span>}
        {job.imagesTotal > 0 && (
          <span>
            {n(job.imagesDone)} of {n(job.imagesTotal)} images saved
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
