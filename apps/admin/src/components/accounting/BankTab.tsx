import { type BankCandidate, type BankLine, formatInr } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Landmark, Link2, Plus, Search, Trash2, Unlink, Wand2 } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { dayLabel } from '../../lib/people';
import { useUrlPage } from '../../lib/views';
import { Pager } from '../ListControls';
import { SheetDrop } from '../SheetImport';
import { Badge, Card, cx, Drawer, EmptyState, ErrorText, Segmented, Skeleton, Spinner } from '../ui';
import { ConfirmButton, shortName, useBooks, useDebounced, useParams, useRefreshBooks } from './books';
import { VoucherDrawer, type VoucherStart } from './VoucherForm';

const PAGE = 50;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function BankTab() {
  const { setup, one } = useBooks();
  const [params, set] = useParams();
  const books = one ? [one] : setup.books;
  const accounts = books.flatMap((b) =>
    setup.accounts
      .filter((a) => a.bookId === b.id && (a.isActive || a.inUse))
      .map((a) => ({ ...a, label: books.length > 1 ? `${a.name} · ${shortName(b)}` : a.name })),
  );
  const chosen =
    accounts.find((a) => a.id === params.get('bank')) ??
    accounts.find((a) => a.key?.startsWith('bank:')) ??
    accounts[0];
  if (!chosen) return <EmptyState title="No bank accounts" />;
  return (
    <>
      <label className="mb-5 block max-w-sm">
        <span className="label">Account</span>
        <select className="input" value={chosen.id} onChange={(e) => set({ bank: e.target.value, show: undefined })}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      <Statement key={chosen.id} accountId={chosen.id} />
    </>
  );
}

function Statement({ accountId }: { accountId: string }) {
  const [params, set] = useParams();
  const refresh = useRefreshBooks();
  const show = (['open', 'matched', 'all'] as const).find((s) => s === params.get('show')) ?? 'open';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const bank = useQuery({
    queryKey: ['books', 'bank', accountId, show, page],
    queryFn: () => api.accounting.bank(accountId, { show, page, pageSize: PAGE }),
    placeholderData: (p) => p,
  });
  const { pages, setPage } = useUrlPage(bank.data?.total, PAGE);
  const [start, setStart] = useState<VoucherStart | null>(null);
  const [finding, setFinding] = useState<BankLine | null>(null);
  const [file, setFile] = useState<File | null>(null);

  const upload = useMutation({
    mutationFn: (f: File) => api.accounting.uploadStatement(accountId, f),
    onSuccess: (r) => {
      toast.success(
        r.added
          ? `${plural(r.added, 'transaction', 'transactions')} added, ${r.matched} matched by themselves`
          : 'Every transaction in this file was already here',
      );
      setFile(null);
      refresh();
    },
  });
  const auto = useMutation({
    mutationFn: () => api.accounting.autoMatch(accountId),
    onSuccess: (r) => {
      toast.success(
        r.matched ? `${plural(r.matched, 'transaction', 'transactions')} matched` : 'No certain matches found',
      );
      refresh();
    },
  });
  const match = useMutation({
    mutationFn: ({ line, ids }: { line: string; ids: string[] }) => api.accounting.matchLine(line, ids),
    onSuccess: () => {
      setFinding(null);
      refresh();
    },
  });
  const unmatch = useMutation({ mutationFn: api.accounting.unmatchLine, onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (batch: string) => api.accounting.removeStatement(accountId, batch),
    onSuccess: (r) => {
      toast.success(`${plural(r.removed, 'transaction', 'transactions')} removed`);
      refresh();
    },
  });

  const d = bank.data;
  if (!d) return bank.error ? <ErrorText error={bank.error} /> : <Skeleton className="h-96" />;
  const { summary: s, account } = d;
  const canWrite = account.book.canWrite;
  const enter = (l: BankLine) => {
    const out = l.amount < 0;
    setStart({
      type: out ? 'MONEY_OUT' : 'MONEY_IN',
      types: out ? ['MONEY_OUT', 'TRANSFER'] : ['MONEY_IN', 'TRANSFER'],
      accountId: account.id,
      toAccountId: out ? undefined : account.id,
      amount: Math.abs(l.amount),
      date: l.date,
      notes: l.description,
      reference: l.reference ?? undefined,
      bankLineId: l.id,
    });
  };

  return (
    <>
      {s.until && (
        <Card className="mb-5">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            <Figure label={`Bank statement, ${dayLabel(s.until)}`}>
              {s.statementBalance === null ? 'Not in the file' : formatInr(s.statementBalance)}
            </Figure>
            <Figure label={`Books, ${dayLabel(s.until)}`}>{formatInr(s.bookBalance)}</Figure>
            <Figure
              label="On the statement, not in the books"
              note={plural(s.openBank.count, 'transaction', 'transactions')}
            >
              {formatInr(s.openBank.amount)}
            </Figure>
            <Figure label="In the books, not on the statement" note={plural(s.openBooks.count, 'entry', 'entries')}>
              {formatInr(s.openBooks.amount)}
            </Figure>
          </dl>
          {s.difference !== null && (
            <p
              className={cx(
                'mt-4 rounded-xl px-4 py-3 text-sm',
                s.difference ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800',
              )}
            >
              {s.difference
                ? `Before ${dayLabel(s.from!)} the bank already held ${formatInr(Math.abs(s.difference))} ${s.difference > 0 ? 'more' : 'less'} than the books. Upload the earlier statements, or check the opening balance under Setup.`
                : s.openBank.count || s.openBooks.count
                  ? 'The open items explain the whole difference between the bank and the books.'
                  : 'The bank and the books agree.'}
            </p>
          )}
        </Card>
      )}

      {canWrite && (
        <div className="mb-5">
          <SheetDrop
            compact={!!s.until}
            file={file}
            busy={upload.isPending}
            note="The statement from your net banking, as .xlsx or .csv. Uploading the same days twice is fine."
            onFile={(f) => {
              setFile(f);
              upload.mutate(f);
            }}
          />
          <ErrorText error={upload.error} />
        </div>
      )}

      {!s.until ? (
        <Card>
          <EmptyState icon={<Landmark className="size-5" />} title={`No statement for ${account.name} yet`}>
            Download it from your bank's website and drop it above. Payments that are certain are matched by themselves.
          </EmptyState>
        </Card>
      ) : (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Segmented
              value={show}
              onChange={(v) => set({ show: v === 'open' ? undefined : v })}
              options={[
                { value: 'open', label: `To match (${s.openBank.count})` },
                { value: 'matched', label: 'Matched' },
                { value: 'all', label: 'All' },
              ]}
            />
            {canWrite && s.openBank.count > 0 && (
              <button type="button" className="btn-secondary" disabled={auto.isPending} onClick={() => auto.mutate()}>
                {auto.isPending ? <Spinner /> : <Wand2 className="size-4" />} Match again
              </button>
            )}
          </div>
          <ErrorText
            error={bank.error ?? auto.error ?? (finding ? null : match.error) ?? unmatch.error ?? remove.error}
          />
          {!d.items.length ? (
            <EmptyState
              icon={<Check className="size-5" />}
              title={show === 'open' ? 'Everything is matched' : 'Nothing here'}
            />
          ) : (
            <ul className="divide-y divide-ink-100">
              {d.items.map((l) => (
                <li key={l.id} className="grid gap-x-6 gap-y-3 py-4 lg:grid-cols-2">
                  <div className="flex justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium break-words">{l.description}</p>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {dayLabel(l.date)}
                        {l.reference && ` · ${l.reference}`}
                      </p>
                    </div>
                    <Signed amount={l.amount} />
                  </div>
                  <div className="text-sm lg:border-l lg:border-ink-100 lg:pl-6">
                    {l.matches.length ? (
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          {l.matches.map((m) => (
                            <p key={m.id}>
                              <Badge tone="good" className="mr-2">
                                Matched
                              </Badge>
                              {m.narration} <span className="text-ink-500">· {dayLabel(m.date)}</span>
                            </p>
                          ))}
                        </div>
                        {canWrite && (
                          <button
                            type="button"
                            className="btn-ghost h-8 px-2 text-xs"
                            disabled={unmatch.isPending}
                            onClick={() => unmatch.mutate(l.id)}
                          >
                            <Unlink className="size-3.5" /> Undo
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {l.suggestions.slice(0, 3).map((c) => (
                          <div key={c.id} className="flex items-center justify-between gap-3">
                            <p className="min-w-0">
                              {c.narration} <span className="text-ink-500">· {dayLabel(c.date)}</span>
                            </p>
                            {canWrite && (
                              <button
                                type="button"
                                className="btn-secondary h-8 px-3 text-xs"
                                disabled={match.isPending}
                                onClick={() => match.mutate({ line: l.id, ids: [c.id] })}
                              >
                                Match
                              </button>
                            )}
                          </div>
                        ))}
                        {canWrite && (
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className="btn-ghost -ml-2 h-8 px-2 text-xs" onClick={() => enter(l)}>
                              <Plus className="size-3.5" /> Add an entry
                            </button>
                            <button
                              type="button"
                              className="btn-ghost h-8 px-2 text-xs"
                              onClick={() => {
                                match.reset();
                                setFinding(l);
                              }}
                            >
                              <Link2 className="size-3.5" /> Find in the books
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pager page={page} pages={pages} total={d.total} onPage={setPage} />
        </Card>
      )}

      {d.batches.length > 0 && (
        <Card className="mt-5" title="Uploaded statements">
          <ul className="divide-y divide-ink-100 text-sm">
            {d.batches.map((b) => (
              <li key={b.batchId} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span>
                  {dayLabel(b.from)} to {dayLabel(b.to)}
                  <span className="block text-xs text-ink-500">
                    {plural(b.lines, 'transaction', 'transactions')}, uploaded {formatDate(b.createdAt)} by{' '}
                    {b.createdBy}
                  </span>
                </span>
                {canWrite && (
                  <ConfirmButton
                    className="btn-ghost h-8 px-2 text-xs"
                    confirm="Remove this statement"
                    disabled={remove.isPending}
                    onConfirm={() => remove.mutate(b.batchId)}
                  >
                    <Trash2 className="size-3.5" /> Remove
                  </ConfirmButton>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <VoucherDrawer start={start} onClose={() => setStart(null)} />
      <FindDrawer
        line={finding}
        accountId={accountId}
        pending={match.isPending}
        error={match.error}
        onClose={() => setFinding(null)}
        onMatch={(ids) => match.mutate({ line: finding!.id, ids })}
      />
    </>
  );
}

function Figure({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="mt-1 font-display text-xl tabular-nums">
        {children}
        {note && <span className="block font-sans text-xs text-ink-500">{note}</span>}
      </dd>
    </div>
  );
}

function Signed({ amount }: { amount: number }) {
  return (
    <p
      className={cx(
        'text-sm font-semibold whitespace-nowrap tabular-nums',
        amount > 0 ? 'text-emerald-700' : 'text-ink-950',
      )}
    >
      {amount > 0 ? '+' : '−'}
      {formatInr(Math.abs(amount))}
    </p>
  );
}

/** Picks one or more entries that together make up a bank line, e.g. several orders in one payout. */
function FindDrawer({
  line,
  accountId,
  pending,
  error,
  onClose,
  onMatch,
}: {
  line: BankLine | null;
  accountId: string;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onMatch: (ids: string[]) => void;
}) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<BankCandidate[]>([]);
  const lineId = line?.id;
  useEffect(() => {
    setText('');
    setPicked([]);
  }, [lineId]);
  const search = useDebounced(text.trim());
  const found = useQuery({
    queryKey: ['books', 'bank-entries', accountId, search],
    queryFn: () => api.accounting.bankEntries(accountId, search || undefined),
    enabled: !!line,
    placeholderData: (p) => p,
  });
  if (!line) return null;
  const sum = Math.round(picked.reduce((t, p) => t + p.amount, 0) * 100) / 100;
  const same = found.data?.filter((e) => e.amount > 0 === line.amount > 0 && !picked.some((p) => p.id === e.id)) ?? [];
  const row = (e: BankCandidate, on: boolean) => (
    <li key={e.id}>
      <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-gold-50/60">
        <input
          type="checkbox"
          className="size-4 accent-gold-500"
          checked={on}
          onChange={() => setPicked((p) => (on ? p.filter((x) => x.id !== e.id) : [...p, e]))}
        />
        <span className="min-w-0 flex-1">
          {e.narration}
          <span className="block text-xs text-ink-500">
            {dayLabel(e.date)}
            {e.reference && ` · ${e.reference}`}
          </span>
        </span>
        <Signed amount={e.amount} />
      </label>
    </li>
  );
  return (
    <Drawer
      open
      onClose={onClose}
      title="Find in the books"
      subtitle={`${line.description} · ${formatInr(Math.abs(line.amount))}`}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-600">
            Chosen <strong className="font-medium tabular-nums text-ink-950">{formatInr(Math.abs(sum))}</strong> of{' '}
            {formatInr(Math.abs(line.amount))}
          </p>
          <button
            type="button"
            className="btn-gold"
            disabled={pending || !picked.length || sum !== line.amount}
            onClick={() => onMatch(picked.map((p) => p.id))}
          >
            {pending && <Spinner />} Match
          </button>
        </div>
      }
    >
      <p className="mb-3 text-sm text-ink-600">Tick the entries that add up to this bank transaction.</p>
      <label className="relative mb-3 block">
        <Search className="absolute top-3 left-3 size-4 text-ink-400" />
        <input
          className="input pl-9"
          placeholder="Order, reference or amount"
          aria-label="Search entries"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <ErrorText error={error ?? found.error} />
      <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100">
        {picked.map((e) => row(e, true))}
        {same.map((e) => row(e, false))}
        {found.isSuccess && !same.length && !picked.length && (
          <li className="px-4 py-6 text-center text-sm text-ink-500">No open entries found</li>
        )}
      </ul>
    </Drawer>
  );
}
