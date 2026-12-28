import {
  type BalanceSheet,
  type BooksReport,
  formatInr,
  type PartyType,
  type ProfitAndLoss,
  type ReportFigures,
  type ReportSection,
} from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { BookOpen } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api';
import { dayLabel } from '../../lib/people';
import { useUrlPage } from '../../lib/views';
import { Pager } from '../ListControls';
import { Card, cx, EmptyState, ErrorText, Field, Segmented, Skeleton } from '../ui';
import {
  AccountSelect,
  Amount,
  ExcelButton,
  noParty,
  PARTY_LABEL,
  type PartyDraft,
  PartyPicker,
  type Period,
  PeriodPicker,
  useBooks,
  useDebounced,
  useParams,
  usePeriod,
} from './books';

const REPORTS = [
  { value: 'profit', label: 'Profit and loss' },
  { value: 'balance', label: 'Balance sheet' },
  { value: 'dues', label: 'Who owes what' },
  { value: 'ledger', label: 'Ledger' },
  { value: 'trial', label: 'Trial balance' },
  { value: 'daybook', label: 'Day book' },
] as const;
type Report = (typeof REPORTS)[number]['value'];
const EXCEL: Partial<Record<Report, BooksReport>> = {
  profit: 'profit-loss',
  balance: 'balance-sheet',
  trial: 'trial-balance',
  ledger: 'ledger',
  daybook: 'day-book',
};

export function ReportsTab() {
  const { book } = useBooks();
  const [params, set] = useParams();
  const [period, setPeriod] = usePeriod();
  const report = REPORTS.find((r) => r.value === params.get('r'))?.value ?? 'profit';
  const [search, setSearch] = useState('');
  const ledger = {
    accountId: params.get('account') ?? undefined,
    partyType: params.get('who') ? ((params.get('whoType') as PartyType | null) ?? undefined) : undefined,
    partyId: params.get('who') ?? undefined,
  };
  const excel = EXCEL[report];
  const query = {
    book,
    ...period,
    ...(report === 'ledger' ? ledger : {}),
    ...(report === 'daybook' ? { search: search.trim() || undefined } : {}),
  };
  const openLedger = (accountId: string) =>
    set({ r: 'ledger', account: accountId, who: undefined, whoType: undefined });
  return (
    <>
      <div className="mb-5 -mx-4 overflow-x-auto px-4 [&_button]:whitespace-nowrap sm:mx-0 sm:px-0">
        <Segmented<Report> value={report} options={[...REPORTS]} onChange={(r) => set({ r })} />
      </div>
      {report !== 'dues' && (
        <Card className="mb-5 p-4 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <PeriodPicker value={period} onChange={setPeriod} dayOnly={report === 'balance'} />
            {excel && (report !== 'ledger' || ledger.accountId || ledger.partyId) && (
              <ExcelButton report={excel} query={query} name={`${excel}-${period.from}-to-${period.to}`} />
            )}
          </div>
        </Card>
      )}
      {report === 'profit' && <Profit period={period} onOpen={openLedger} />}
      {report === 'balance' && <Balance period={period} onOpen={openLedger} />}
      {report === 'dues' && (
        <Dues onOpen={(type, id) => set({ r: 'ledger', who: id, whoType: type, account: undefined })} />
      )}
      {report === 'ledger' && <LedgerReport period={period} {...ledger} />}
      {report === 'trial' && <Trial period={period} onOpen={openLedger} />}
      {report === 'daybook' && <DayBook period={period} search={search} setSearch={setSearch} />}
    </>
  );
}

type Books = { id: string; name: string }[];
/** Leaves out brands with nothing to show, so the table stays readable. */
const used = (books: Books, sections: ReportSection[]) =>
  books.length > 1 ? books.filter((b) => sections.some((s) => s.rows.some((r) => r.byBook[b.id]))) : books;

/** One brand per column, then the total; just the total when a single set of books is in view. */
function Figures({
  value,
  books,
  previous,
  bold,
}: {
  value: ReportFigures;
  books: Books;
  previous?: boolean;
  bold?: boolean;
}) {
  return (
    <>
      {books.length > 1 &&
        books.map((b) => (
          <td key={b.id} className="text-right">
            <Amount value={value.byBook[b.id]} />
          </td>
        ))}
      <td className={cx('text-right', (bold || books.length > 1) && 'font-medium')}>
        <Amount value={value.amount} />
      </td>
      {previous && (
        <td className="text-right text-ink-500">
          <Amount value={value.previous} />
        </td>
      )}
    </>
  );
}

function Head({ books, previous, total }: { books: Books; previous?: string; total: string }) {
  return (
    <thead>
      <tr>
        <th className="min-w-44" />
        {books.length > 1 &&
          books.map((b) => (
            <th key={b.id} className="text-right">
              {b.name}
            </th>
          ))}
        <th className="text-right">{total}</th>
        {previous && <th className="text-right">{previous}</th>}
      </tr>
    </thead>
  );
}

function Sections({
  sections,
  books,
  previous,
  onOpen,
}: {
  sections: ReportSection[];
  books: Books;
  previous?: boolean;
  onOpen: (id: string) => void;
}) {
  return sections.map((s) => (
    <tbody key={s.group} className="[&_td]:py-2">
      <tr>
        <td className="pt-4! font-medium" colSpan={(books.length > 1 ? books.length : 0) + 2 + (previous ? 1 : 0)}>
          {s.label}
        </td>
      </tr>
      {s.rows.map((r) => (
        <tr key={r.accountId ?? r.name}>
          <td className="pl-6!">
            {r.accountId ? (
              <button type="button" className="text-left hover:underline" onClick={() => onOpen(r.accountId!)}>
                {r.name}
              </button>
            ) : (
              r.name
            )}
          </td>
          <Figures value={r} books={books} previous={previous} />
        </tr>
      ))}
      {s.rows.length > 1 && (
        <tr className="font-medium">
          <td className="pl-6!">Total {s.label.toLowerCase().replace('gst', 'GST')}</td>
          <Figures value={s} books={books} previous={previous} bold />
        </tr>
      )}
    </tbody>
  ));
}

function TotalRow({
  label,
  value,
  books,
  previous,
}: {
  label: ReactNode;
  value: ReportFigures;
  books: Books;
  previous?: boolean;
}) {
  return (
    <tbody>
      <tr className="bg-ivory font-medium">
        <td>{label}</td>
        <Figures value={value} books={books} previous={previous} bold />
      </tr>
    </tbody>
  );
}

function Loaded<T>({ query, children }: { query: { data?: T; error: unknown }; children: (d: T) => ReactNode }) {
  if (query.error) return <ErrorText error={query.error} />;
  if (!query.data) return <Skeleton className="h-96" />;
  return children(query.data);
}

function Profit({ period, onOpen }: { period: Period; onOpen: (id: string) => void }) {
  const { book } = useBooks();
  const q = useQuery({
    queryKey: ['books', 'profit', book, period],
    queryFn: () => api.accounting.profitLoss({ book, ...period }),
    placeholderData: (p) => p,
  });
  return (
    <Loaded query={q}>
      {({ books: all, ...d }: ProfitAndLoss) => {
        const books = used(all, [...d.income, ...d.cost, ...d.other, ...d.expenses]);
        // Brands side by side leave no room for the earlier period.
        const previous = books.length < 2;
        return (
          <Card>
            <div className="table-wrap">
              {/* A phone has room for one amount, so the earlier period is left out there. */}
              <table className={cx('table', previous && 'min-w-0! max-sm:[&_tr>*:nth-child(3)]:hidden')}>
                <Head
                  books={books}
                  total={books.length > 1 ? 'Together' : 'Amount'}
                  previous={previous ? `${dayLabel(d.previous.from)} to ${dayLabel(d.previous.to)}` : undefined}
                />
                <Sections sections={d.income} books={books} previous={previous} onOpen={onOpen} />
                <Sections sections={d.cost} books={books} previous={previous} onOpen={onOpen} />
                <TotalRow label="Gross profit" value={d.gross} books={books} previous={previous} />
                <Sections sections={d.other} books={books} previous={previous} onOpen={onOpen} />
                <Sections sections={d.expenses} books={books} previous={previous} onOpen={onOpen} />
                <TotalRow
                  label={d.net.amount < 0 ? 'Net loss' : 'Net profit'}
                  value={d.net}
                  books={books}
                  previous={previous}
                />
              </table>
            </div>
            <p className="mt-4 text-xs text-ink-500">
              Sales are without GST and count on the order date. Cost of goods uses the average price you paid for each
              item.
            </p>
          </Card>
        );
      }}
    </Loaded>
  );
}

function Balance({ period, onOpen }: { period: Period; onOpen: (id: string) => void }) {
  const { book } = useBooks();
  const q = useQuery({
    queryKey: ['books', 'balance', book, period.to],
    queryFn: () => api.accounting.balanceSheet({ book, to: period.to }),
    placeholderData: (p) => p,
  });
  return (
    <Loaded query={q}>
      {({ books: all, ...d }: BalanceSheet) => {
        const books = used(all, [...d.assets, ...d.liabilities, d.equity]);
        return (
          <>
            {!!d.difference && (
              <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                The two sides differ by {formatInr(d.difference)}. Please report this.
              </p>
            )}
            <div className={cx('grid gap-5', books.length < 2 && 'xl:grid-cols-2')}>
              <Card title="What the business has">
                <div className="table-wrap">
                  <table className={cx('table', books.length < 2 && 'min-w-0!')}>
                    <Head books={books} total={books.length > 1 ? 'Together' : 'Amount'} />
                    <Sections sections={d.assets} books={books} onOpen={onOpen} />
                    <TotalRow label="Total" value={d.totalAssets} books={books} />
                  </table>
                </div>
              </Card>
              <Card title="What it owes, and the owner's share">
                <div className="table-wrap">
                  <table className={cx('table', books.length < 2 && 'min-w-0!')}>
                    <Head books={books} total={books.length > 1 ? 'Together' : 'Amount'} />
                    <Sections sections={[...d.liabilities, d.equity]} books={books} onOpen={onOpen} />
                    <TotalRow label="Total" value={d.totalLiabilities} books={books} />
                  </table>
                </div>
              </Card>
            </div>
            <p className="mt-4 text-xs text-ink-500">
              Stock is valued at the average price paid, so it can differ from the Inventory page, which uses each
              product's current cost price.
            </p>
          </>
        );
      }}
    </Loaded>
  );
}

const SIDES: { value: PartyType; label: string }[] = [
  { value: 'CUSTOMER', label: 'Customers' },
  { value: 'SUPPLIER', label: 'Suppliers' },
  { value: 'EMPLOYEE', label: 'Staff' },
  { value: 'AFFILIATE', label: 'Affiliates' },
];
function Dues({ onOpen }: { onOpen: (type: PartyType, id: string) => void }) {
  const { book } = useBooks();
  const [type, setType] = useState<PartyType>('CUSTOMER');
  const q = useQuery({
    queryKey: ['books', 'balances', book, type],
    queryFn: () => api.accounting.balances({ book, type }),
  });
  const sum = (sign: 1 | -1) => (q.data ?? []).reduce((t, r) => t + Math.max(0, sign * r.balance), 0);
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <Segmented value={type} options={SIDES} onChange={setType} />
        {q.data && (
          <p className="text-sm text-ink-600">
            They owe you <strong className="font-medium text-ink-950">{formatInr(sum(1))}</strong>. You owe them{' '}
            <strong className="font-medium text-ink-950">{formatInr(sum(-1))}</strong>.
          </p>
        )}
      </div>
      <Loaded query={q}>
        {(rows) =>
          rows.length ? (
            <div className="table-wrap">
              <table className="table min-w-0!">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th className="text-right">They owe you</th>
                    <th className="text-right">You owe them</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <button
                          type="button"
                          className="text-left font-medium hover:underline"
                          onClick={() => onOpen(type, r.id)}
                        >
                          {r.name}
                        </button>
                      </td>
                      <td className="text-right tabular-nums">{r.balance > 0 && formatInr(r.balance)}</td>
                      <td className="text-right tabular-nums">{r.balance < 0 && formatInr(-r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="All settled" />
          )
        }
      </Loaded>
      <p className="mt-4 text-xs text-ink-500">
        Walk-in customers have no name to list here. Dues by age are under{' '}
        <Link to="/reports?r=dues" className="underline">
          Reports
        </Link>
        .
      </p>
    </Card>
  );
}

const PAGE = 50;

function LedgerReport({
  period,
  accountId,
  partyType,
  partyId,
}: {
  period: Period;
  accountId?: string;
  partyType?: PartyType;
  partyId?: string;
}) {
  const { book, one } = useBooks();
  const [params, set] = useParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [by, setBy] = useState<'account' | PartyType>(partyType ?? 'account');
  const [who, setWho] = useState<PartyDraft>(noParty);
  const ready = !!accountId || !!partyId;
  const q = useQuery({
    queryKey: ['books', 'ledger', book, period, accountId, partyType, partyId, page],
    queryFn: () => api.accounting.ledger({ book, ...period, accountId, partyType, partyId, page, pageSize: PAGE }),
    enabled: ready,
    placeholderData: (p) => p,
  });
  const { pages, setPage } = useUrlPage(q.data?.total, PAGE);
  const d = q.data;
  return (
    <Card>
      <div className="mb-5 grid gap-4 sm:grid-cols-[12rem_minmax(0,24rem)]">
        <Field label="Show">
          <select
            className="input"
            value={by}
            onChange={(e) => {
              setBy(e.target.value as typeof by);
              setWho(noParty);
            }}
          >
            <option value="account">An account</option>
            {SIDES.map((s) => (
              <option key={s.value} value={s.value}>
                A {PARTY_LABEL[s.value].toLowerCase()}
              </option>
            ))}
          </select>
        </Field>
        {by === 'account' ? (
          <Field label="Account">
            <AccountSelect
              use="all"
              bookId={one?.id}
              value={accountId ?? ''}
              empty="Choose an account"
              onChange={(id) => set({ account: id, who: undefined, whoType: undefined })}
            />
          </Field>
        ) : (
          <Field label={PARTY_LABEL[by]}>
            <PartyPicker
              type={by}
              bookId={book}
              value={who.name || !d?.party || by !== partyType ? who : { party: d.party, name: d.party.name }}
              onChange={(v) => {
                setWho(v);
                if (v.party || !v.name) set({ who: v.party?.id, whoType: v.party?.type, account: undefined });
              }}
            />
          </Field>
        )}
      </div>
      {!ready ? (
        <EmptyState icon={<BookOpen className="size-5" />} title="Choose what to look at">
          Every entry of one account, customer, supplier, staff member or affiliate, with a running balance.
        </EmptyState>
      ) : (
        <Loaded query={q}>
          {(l) => (
            <>
              <h2 className="mb-3 font-display text-xl">
                {l.title}
                {l.account?.owner && <span className="text-ink-500"> · {l.account.owner}</span>}
              </h2>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Entry</th>
                      <th className="text-right">Debit</th>
                      <th className="text-right">Credit</th>
                      <th className="text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {l.page === 1 && (
                      <tr className="text-ink-500">
                        <td className="whitespace-nowrap">{dayLabel(l.from)}</td>
                        <td colSpan={3}>Balance brought forward</td>
                        <td className="text-right">
                          <Side value={l.opening} />
                        </td>
                      </tr>
                    )}
                    {l.items.map((i) => (
                      <tr key={i.id}>
                        <td className="whitespace-nowrap">{dayLabel(i.date)}</td>
                        <td>
                          <SourceLink source={i.source} id={i.sourceId}>
                            {i.narration}
                          </SourceLink>
                          <p className="text-xs text-ink-500">
                            {[
                              i.party && i.party !== l.title ? i.party : null,
                              l.party ? i.account : null,
                              i.memo,
                              i.reference,
                              book ? null : i.book,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </td>
                        <td className="text-right tabular-nums">{i.debit > 0 && formatInr(i.debit)}</td>
                        <td className="text-right tabular-nums">{i.credit > 0 && formatInr(i.credit)}</td>
                        <td className="text-right">
                          <Side value={i.balance} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-medium">
                      <td colSpan={2}>Total, and balance on {dayLabel(l.to)}</td>
                      <td className="text-right tabular-nums">{formatInr(l.debit)}</td>
                      <td className="text-right tabular-nums">{formatInr(l.credit)}</td>
                      <td className="text-right">
                        <Side value={l.closing} />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <Pager page={page} pages={pages} total={l.total} onPage={setPage} />
            </>
          )}
        </Loaded>
      )}
    </Card>
  );
}

/** A balance with the side it stands on. */
function Side({ value }: { value: number }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatInr(Math.abs(value))}
      {!!value && <span className="text-ink-500">{value > 0 ? ' Dr' : ' Cr'}</span>}
    </span>
  );
}

/** Opens the order, purchase, note or entry behind a line of the books. */
export function SourceLink({ source, id, children }: { source: string; id: string; children: ReactNode }) {
  const to = ['sale', 'cost'].includes(source)
    ? `/orders?open=${id}`
    : source === 'invoice'
      ? `/invoices/${id}`
      : source === 'purchase'
        ? `/purchases?open=${id}`
        : source === 'voucher'
          ? `/accounting?tab=entries&entry=${id}`
          : source === 'note'
            ? `/print/note/${id}`
            : null;
  return to ? (
    <Link to={to} className="hover:underline">
      {children}
    </Link>
  ) : (
    children
  );
}

function Trial({ period, onOpen }: { period: Period; onOpen: (id: string) => void }) {
  const { book } = useBooks();
  const q = useQuery({
    queryKey: ['books', 'trial', book, period],
    queryFn: () => api.accounting.trialBalance({ book, ...period }),
    placeholderData: (p) => p,
  });
  return (
    <Loaded query={q}>
      {(d) => (
        <Card>
          <div className="table-wrap">
            <table className="table [&_td]:py-2">
              <thead>
                <tr>
                  <th>Account</th>
                  <th className="text-right">Opening</th>
                  <th className="text-right">Debit</th>
                  <th className="text-right">Credit</th>
                  <th className="text-right">Closing debit</th>
                  <th className="text-right">Closing credit</th>
                </tr>
              </thead>
              <tbody>
                {d.items.map((i) => (
                  <tr key={i.accountId}>
                    <td>
                      <button type="button" className="text-left hover:underline" onClick={() => onOpen(i.accountId)}>
                        {i.name}
                      </button>
                      <span className="block text-xs text-ink-500">{i.groupLabel}</span>
                    </td>
                    <td className="text-right">
                      <Side value={i.opening} />
                    </td>
                    <td className="text-right">
                      <Amount value={i.debit} />
                    </td>
                    <td className="text-right">
                      <Amount value={i.credit} />
                    </td>
                    <td className="text-right tabular-nums">{i.closing > 0 && formatInr(i.closing)}</td>
                    <td className="text-right tabular-nums">{i.closing < 0 && formatInr(-i.closing)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-ivory font-medium [&_td]:tabular-nums">
                  <td>Total</td>
                  <td />
                  <td className="text-right">{formatInr(d.totals.debit)}</td>
                  <td className="text-right">{formatInr(d.totals.credit)}</td>
                  <td className="text-right">{formatInr(d.totals.closingDebit)}</td>
                  <td className="text-right">{formatInr(d.totals.closingCredit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </Loaded>
  );
}

function DayBook({ period, search, setSearch }: { period: Period; search: string; setSearch: (v: string) => void }) {
  const { book } = useBooks();
  const [params] = useParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const wanted = useDebounced(search.trim());
  const q = useQuery({
    queryKey: ['books', 'daybook', book, period, wanted, page],
    queryFn: () => api.accounting.dayBook({ book, ...period, search: wanted || undefined, page, pageSize: PAGE }),
    placeholderData: (p) => p,
  });
  const { pages, setPage } = useUrlPage(q.data?.total, PAGE);
  return (
    <Card>
      <input
        className="input mb-4 sm:w-72"
        placeholder="Search entries"
        aria-label="Search entries"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <Loaded query={q}>
        {(d) =>
          d.items.length ? (
            <>
              <ul className="divide-y divide-ink-100">
                {d.items.map((e) => (
                  <li key={e.id} className="grid gap-x-8 gap-y-2 py-4 text-sm lg:grid-cols-[2fr_3fr]">
                    <div>
                      <p className="font-medium">
                        <SourceLink source={e.source} id={e.sourceId}>
                          {e.narration}
                        </SourceLink>
                      </p>
                      <p className="text-xs text-ink-500">
                        {[dayLabel(e.date), book ? null : e.book, e.reference, e.createdBy].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <ul className="space-y-1">
                      {e.lines.map((l, i) => (
                        <li key={`${l.accountId}${i}`} className="grid grid-cols-[1fr_7rem_7rem] gap-3">
                          <span className={cx(l.credit > 0 && 'pl-5')}>
                            {l.account}
                            {l.party && <span className="text-ink-500"> · {l.party}</span>}
                          </span>
                          <span className="text-right tabular-nums">{l.debit > 0 && formatInr(l.debit)}</span>
                          <span className="text-right tabular-nums">{l.credit > 0 && formatInr(l.credit)}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
              <Pager page={page} pages={pages} total={d.total} onPage={setPage} />
            </>
          ) : (
            <EmptyState title="No entries in this period" />
          )
        }
      </Loaded>
    </Card>
  );
}
