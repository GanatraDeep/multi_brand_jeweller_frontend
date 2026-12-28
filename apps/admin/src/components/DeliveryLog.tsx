import type { DeliveryStatus, IntegrationEventInfo } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, RotateCcw, Square } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { DELIVERY } from './CataloguePanel';
import { Pager } from './ListControls';
import { Badge, Drawer, EmptyState, ErrorText, Skeleton, Spinner } from './ui';

const PAGE_SIZE = 25;
const WAITING: DeliveryStatus[] = ['QUEUED', 'SENDING', 'RETRYING'];

/** Every call made to outside APIs, for one integration or all. */
export function DeliveryLog({ integrationId, events }: { integrationId?: string; events: IntegrationEventInfo[] }) {
  const [status, setStatus] = useState<DeliveryStatus | ''>('');
  const [event, setEvent] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const log = useQuery({
    queryKey: ['deliveries', integrationId, status, event, page],
    queryFn: () =>
      api.integrations.deliveries({
        integrationId,
        status: status || undefined,
        event: event || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    refetchInterval: (q) => (q.state.data?.items.some((d) => WAITING.includes(d.status)) ? 3000 : 15_000),
  });
  const label = (name: string) => events.find((e) => e.name === name)?.label ?? name;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <select
          className="input w-auto"
          aria-label="Result"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as DeliveryStatus | '');
            setPage(1);
          }}
        >
          <option value="">Every result</option>
          {Object.entries(DELIVERY).map(([value, d]) => (
            <option key={value} value={value}>
              {d.label}
            </option>
          ))}
        </select>
        <select
          className="input w-auto"
          aria-label="Event"
          value={event}
          onChange={(e) => {
            setEvent(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Every event</option>
          {events.map((e) => (
            <option key={e.name} value={e.name}>
              {e.label}
            </option>
          ))}
        </select>
      </div>
      <ErrorText error={log.error} />
      {log.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : !log.data?.items.length ? (
        <EmptyState icon={<History className="size-5" />} title="Nothing sent yet">
          Every message and API call appears here with what was sent and what came back.
        </EmptyState>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  {!integrationId && <th>Integration</th>}
                  <th>Event</th>
                  <th>About</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {log.data.items.map((d) => (
                  <tr key={d.id} className="clickable" onClick={() => setOpenId(d.id)}>
                    <td className="whitespace-nowrap text-ink-500">{formatDateTime(d.createdAt)}</td>
                    {!integrationId && <td className="font-medium">{d.integration.name}</td>}
                    <td>{label(d.event)}</td>
                    <td className="text-ink-500">{d.summary}</td>
                    <td className="max-w-80">
                      <Badge tone={DELIVERY[d.status].tone}>
                        {DELIVERY[d.status].label}
                        {d.responseStatus && ` · ${d.responseStatus}`}
                      </Badge>
                      {d.error && <p className="mt-1 truncate text-xs text-red-700">{d.error}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={Math.ceil(log.data.total / PAGE_SIZE)} total={log.data.total} onPage={setPage} />
        </>
      )}
      <DeliveryDrawer id={openId} label={label} onClose={() => setOpenId(null)} onOpen={setOpenId} />
    </div>
  );
}

function DeliveryDrawer({
  id,
  label,
  onClose,
  onOpen,
}: {
  id: string | null;
  label: (event: string) => string;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['delivery', id],
    queryFn: () => api.integrations.delivery(id!),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && WAITING.includes(q.state.data.status) ? 2000 : false),
  });
  const d = query.data;
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['deliveries'] });
    void qc.invalidateQueries({ queryKey: ['integrations'] });
  };
  const resend = useMutation({
    mutationFn: () => api.integrations.resend(id!),
    onSuccess: (n) => {
      toast.success('Sending it again');
      refresh();
      onOpen(n.id);
    },
  });
  const cancel = useMutation({
    mutationFn: () => api.integrations.cancel(id!),
    onSuccess: (n) => {
      qc.setQueryData(['delivery', id], n);
      refresh();
    },
  });
  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      wide
      title={d ? label(d.event) : 'Delivery'}
      subtitle={d && [d.integration.name, d.summary, formatDateTime(d.createdAt)].filter(Boolean).join(' · ')}
      footer={
        d &&
        d.status !== 'SENDING' && (
          <div className="flex justify-end">
            {WAITING.includes(d.status) ? (
              <button type="button" className="btn-danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
                <Square className="size-4" /> Stop
              </button>
            ) : (
              <button type="button" className="btn-primary" disabled={resend.isPending} onClick={() => resend.mutate()}>
                {resend.isPending ? <Spinner /> : <RotateCcw className="size-4" />} Send again
              </button>
            )}
          </div>
        )
      }
    >
      <ErrorText error={query.error ?? resend.error ?? cancel.error} />
      {d && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-500">
            <Badge tone={DELIVERY[d.status].tone}>{DELIVERY[d.status].label}</Badge>
            {d.attempts} {d.attempts === 1 ? 'try' : 'tries'}
            {d.status === 'RETRYING' && ` · next at ${formatDateTime(d.nextAttemptAt)}`}
          </div>
          {d.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{d.error}</p>}
          {d.request && <RequestView request={d.request} />}
          {d.responseStatus && (
            <ResponseView
              response={{
                status: d.responseStatus,
                headers: d.responseHeaders ?? {},
                body: d.responseBody ?? '',
                durationMs: d.durationMs ?? 0,
              }}
            />
          )}
          <Code title="Event data" text={JSON.stringify(d.context, null, 2)} />
        </div>
      )}
    </Drawer>
  );
}

const pretty = (text: string) => {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};
const headerLines = (h: Record<string, string>) =>
  Object.entries(h)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');

export function Code({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="label">{title}</p>
      <pre className="max-h-96 overflow-auto rounded-xl bg-ink-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink-100 [overflow-wrap:anywhere]">
        {text || '(empty)'}
      </pre>
    </div>
  );
}

export function RequestView({
  request: r,
}: {
  request: { method: string; url: string; headers: Record<string, string>; body: string | null };
}) {
  return (
    <div className="space-y-3">
      <Code title="Request" text={`${r.method} ${r.url}\n\n${headerLines(r.headers)}`} />
      {r.body !== null && <Code title="Payload" text={pretty(r.body)} />}
    </div>
  );
}

export function ResponseView({
  response: r,
}: {
  response: { status: number; headers: Record<string, string>; body: string; durationMs: number };
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <Badge tone={r.status < 300 ? 'good' : r.status < 400 ? 'warn' : 'bad'}>Answer {r.status}</Badge>
        <span className="text-ink-500">{r.durationMs} ms</span>
      </div>
      <Code title="Answer" text={pretty(r.body)} />
      <details>
        <summary className="cursor-pointer text-xs text-ink-500">Answer headers</summary>
        <Code title="" text={headerLines(r.headers)} />
      </details>
    </div>
  );
}
