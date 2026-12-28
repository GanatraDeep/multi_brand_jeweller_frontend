import { type AdminWithdrawal, formatInr, type WithdrawalStatus } from '@jeweller/api';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Wallet } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { Pager } from '../ListControls';
import { ImageField } from '../studio/fields';
import { Card, Drawer, EmptyState, ErrorText, Field, Segmented, Spinner } from '../ui';
import { copy, LoadingRows, StatusBadge, WITHDRAWAL_STATUS } from './shared';

const methodLabel = (m: 'UPI' | 'BANK') => (m === 'UPI' ? 'UPI' : 'Bank transfer');

/** Money affiliates asked for: a brand's, or one affiliate's. */
export function Withdrawals({ storefrontId, affiliateId }: { storefrontId: string; affiliateId?: string }) {
  const [status, setStatus] = useState<WithdrawalStatus | 'ALL'>(affiliateId ? 'ALL' : 'REQUESTED');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminWithdrawal | null>(null);
  const q = useQuery({
    queryKey: ['affiliate-withdrawals', storefrontId, affiliateId, status, page],
    queryFn: () =>
      api.affiliates.withdrawals(storefrontId, {
        affiliateId,
        page,
        pageSize: 25,
        status: status === 'ALL' ? undefined : status,
      }),
    placeholderData: keepPreviousData,
  });
  const items = q.data?.items ?? [];

  return (
    <>
      <div className="mb-4 overflow-x-auto">
        <Segmented
          value={status}
          onChange={(s) => {
            setStatus(s);
            setPage(1);
          }}
          options={[
            { value: 'REQUESTED', label: 'To pay' },
            { value: 'PAID', label: 'Paid' },
            { value: 'REJECTED', label: 'Rejected' },
            { value: 'ALL', label: 'All' },
          ]}
        />
      </div>
      <Card className="p-0! sm:p-0!">
        <ErrorText error={q.error} />
        {q.isPending ? (
          <LoadingRows />
        ) : !items.length ? (
          <EmptyState
            icon={<Wallet className="size-5" />}
            title={status === 'REQUESTED' ? 'Nothing to pay' : 'No withdrawals here'}
          >
            When an affiliate asks for their money, the request shows up here with their payout details.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  {!affiliateId && <th>Affiliate</th>}
                  <th>Requested</th>
                  <th className="text-right">Amount</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Reference</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((w) => (
                  <tr key={w.id} className="clickable" onClick={() => setOpen(w)}>
                    <td className="tabular-nums">{w.number}</td>
                    {!affiliateId && (
                      <td>
                        <span className="block font-medium">{w.affiliate.name}</span>
                        <span className="text-xs text-ink-400">{w.affiliate.code}</span>
                      </td>
                    )}
                    <td className="text-ink-500">{formatDateTime(w.createdAt)}</td>
                    <td className="text-right font-medium tabular-nums">{formatInr(w.amount)}</td>
                    <td>{methodLabel(w.method)}</td>
                    <td>
                      <StatusBadge of={WITHDRAWAL_STATUS} value={w.status} />
                    </td>
                    <td className="max-w-48 truncate text-ink-500">{w.reference ?? w.note ?? '—'}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className={w.status === 'REQUESTED' ? 'btn-primary h-8' : 'btn-ghost h-8'}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen(w);
                        }}
                      >
                        {w.status === 'REQUESTED' ? 'Settle' : 'View'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pager page={page} pages={Math.ceil((q.data?.total ?? 0) / 25)} total={q.data?.total ?? 0} onPage={setPage} />
      <WithdrawalDrawer key={open?.id} storefrontId={storefrontId} w={open} onClose={() => setOpen(null)} />
    </>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <dt className="text-ink-500">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-right font-medium break-all">
        {value}
        {typeof value === 'string' && (
          <button
            type="button"
            className="shrink-0 text-ink-400 hover:text-ink-900"
            aria-label={`Copy ${label.toLowerCase()}`}
            onClick={() => copy(value)}
          >
            <Copy className="size-3.5" />
          </button>
        )}
      </dd>
    </div>
  );
}

function WithdrawalDrawer({
  storefrontId,
  w,
  onClose,
}: {
  storefrontId: string;
  w: AdminWithdrawal | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<'pay' | 'reject'>('pay');
  const [reference, setReference] = useState('');
  const [proofUrl, setProofUrl] = useState<string>();
  const [note, setNote] = useState('');
  const settle = useMutation({
    mutationFn: () =>
      mode === 'pay'
        ? api.affiliates.payWithdrawal(storefrontId, w!.id, { reference, proofUrl: proofUrl ?? null, note })
        : api.affiliates.rejectWithdrawal(storefrontId, w!.id, note),
    onSuccess: () => {
      toast.success(mode === 'pay' ? 'Marked as paid' : 'Rejected. The money is back in their wallet.');
      void qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('affiliate') });
      onClose();
    },
  });
  if (!w) return null;
  const p = w.payout;
  const waiting = w.status === 'REQUESTED';

  return (
    <Drawer
      open
      onClose={onClose}
      title={`Withdrawal #${w.number}`}
      subtitle={`${w.affiliate.name} · asked on ${formatDateTime(w.createdAt)}`}
      footer={
        waiting && (
          <button
            type="button"
            className={mode === 'pay' ? 'btn-gold w-full' : 'btn-danger w-full'}
            disabled={settle.isPending || (mode === 'pay' ? reference : note).trim().length < 3}
            onClick={() => settle.mutate()}
          >
            {settle.isPending && <Spinner />}
            {mode === 'pay' ? `Mark ${formatInr(w.amount)} as paid` : 'Reject and return the money to the wallet'}
          </button>
        )
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-xl bg-white p-4 ring-1 ring-ink-100">
          <span className="font-display text-3xl tabular-nums">{formatInr(w.amount)}</span>
          <StatusBadge of={WITHDRAWAL_STATUS} value={w.status} />
        </div>
        <dl className="divide-y divide-ink-100 rounded-xl bg-white px-4 py-1 ring-1 ring-ink-100">
          {w.method === 'UPI' ? (
            <Row label="UPI id" value={p.upiId} />
          ) : (
            <>
              <Row label="Account name" value={p.accountName} />
              <Row label="Account number" value={p.accountNumber} />
              <Row label="IFSC" value={p.ifsc} />
              {p.bankName && <Row label="Bank" value={p.bankName} />}
            </>
          )}
          {!waiting && w.reference && <Row label="Reference" value={w.reference} />}
          {!waiting && w.processedAt && <Row label="Settled" value={<span>{formatDateTime(w.processedAt)}</span>} />}
          {!waiting && w.processedBy && <Row label="By" value={<span>{w.processedBy}</span>} />}
        </dl>
        {!waiting && w.note && <p className="text-sm text-ink-500">{w.note}</p>}
        {!waiting && w.proofUrl && (
          <a href={w.proofUrl} target="_blank" rel="noreferrer" className="block">
            <img src={w.proofUrl} alt="Proof of payment" className="max-h-80 rounded-xl ring-1 ring-ink-100" />
          </a>
        )}
        {waiting && (
          <>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'pay', label: 'I have paid this' },
                { value: 'reject', label: 'Reject' },
              ]}
            />
            {mode === 'pay' && (
              <>
                <p className="text-sm text-ink-500">
                  Send the money from your bank or UPI app first, then record it here. The affiliate sees the reference.
                </p>
                <Field label="UTR or payment reference">
                  <input
                    className="input"
                    value={reference}
                    maxLength={100}
                    onChange={(e) => setReference(e.target.value)}
                  />
                </Field>
                <ImageField label="Screenshot of the payment (optional)" value={proofUrl} onChange={setProofUrl} />
              </>
            )}
            <Field label={mode === 'pay' ? 'Note (optional)' : 'Reason, shown to the affiliate'}>
              <textarea
                className="input"
                rows={2}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <ErrorText error={settle.error} />
          </>
        )}
      </div>
    </Drawer>
  );
}
