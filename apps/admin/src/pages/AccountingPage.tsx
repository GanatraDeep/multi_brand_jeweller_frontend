import { ApiError, type BooksSetup } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { BookOpen } from 'lucide-react';
import { BankTab } from '../components/accounting/BankTab';
import { BooksProvider, shortName, useParams } from '../components/accounting/books';
import { EntriesTab } from '../components/accounting/EntriesTab';
import { GstTab } from '../components/accounting/GstTab';
import { NotesTab } from '../components/accounting/NotesTab';
import { OverviewTab } from '../components/accounting/OverviewTab';
import { ReportsTab } from '../components/accounting/ReportsTab';
import { SetupTab } from '../components/accounting/SetupTab';
import { Card, cx, EmptyState, ErrorText, PageHeader, Skeleton } from '../components/ui';
import { ALL, api } from '../lib/api';
import { useSession } from '../lib/session';

const TABS = [
  { key: 'overview', label: 'Overview', Tab: OverviewTab },
  { key: 'entries', label: 'Money in and out', Tab: EntriesTab },
  { key: 'bank', label: 'Bank matching', Tab: BankTab },
  { key: 'notes', label: 'Returns and refunds', Tab: NotesTab },
  { key: 'reports', label: 'Reports', Tab: ReportsTab },
  { key: 'gst', label: 'GST', Tab: GstTab },
  { key: 'setup', label: 'Setup', Tab: SetupTab },
];

export function AccountingPage() {
  const setup = useQuery({ queryKey: ['books', 'setup'], queryFn: api.accounting.setup });
  if (setup.data?.books.length) return <Accounting setup={setup.data} />;
  const hidden = setup.data || (setup.error instanceof ApiError && setup.error.status === 403);
  return (
    <>
      <PageHeader title="Accounting" />
      {hidden ? (
        <Card>
          <EmptyState icon={<BookOpen className="size-5" />} title="You cannot see the accounts">
            The owner can give you this right under Team.
          </EmptyState>
        </Card>
      ) : setup.error ? (
        <ErrorText error={setup.error} />
      ) : (
        <>
          <Skeleton className="h-96 w-full" />
          <p className="mt-3 text-sm text-ink-500">
            The first time, everything recorded so far is added to the books. This can take a minute.
          </p>
        </>
      )}
    </>
  );
}

function Accounting({ setup }: { setup: BooksSetup }) {
  const { scope, setScope } = useSession();
  const [params, set] = useParams();
  const central = params.get('books') === 'central';
  const only = setup.books.length === 1 ? setup.books[0] : null;
  // The brand at the top of the app decides whose books are shown; the central books are chosen here.
  const wanted = central ? 'central' : scope;
  const one = only ?? setup.books.find((b) => b.key === wanted) ?? null;
  const missing = !one && wanted !== ALL;
  const tab = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0];
  const choose = (key: string) => {
    set({ books: key === 'central' ? key : undefined, bank: undefined, account: undefined });
    if (key !== 'central') setScope(key);
  };
  return (
    <BooksProvider setup={setup} one={one}>
      <PageHeader
        title="Accounting"
        subtitle="Orders, purchases, payments and payroll are added to the books by themselves."
        actions={
          setup.books.length > 1 && (
            <label>
              <span className="sr-only">Whose books</span>
              <select className="input w-auto" value={missing ? '' : wanted} onChange={(e) => choose(e.target.value)}>
                {missing && <option value="">Choose books</option>}
                <option value={ALL}>All books together</option>
                {setup.books.map((b) => (
                  <option key={b.id} value={b.key}>
                    {shortName(b)}
                  </option>
                ))}
              </select>
            </label>
          )
        }
      />
      <div className="mb-6 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <nav className="flex min-w-max gap-1 border-b border-ink-200" aria-label="Accounting">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-current={t === tab ? 'page' : undefined}
              onClick={() =>
                set({ tab: t.key, kind: undefined, entry: undefined, new: undefined, doc: undefined, show: undefined })
              }
              className={cx(
                '-mb-px border-b-2 px-3 pt-1 pb-2.5 text-sm font-medium whitespace-nowrap transition',
                t === tab ? 'border-gold-500 text-ink-950' : 'border-transparent text-ink-500 hover:text-ink-900',
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>
      {missing ? (
        <Card>
          <EmptyState title="You cannot see this brand's books">Choose other books above.</EmptyState>
        </Card>
      ) : (
        <tab.Tab key={one?.id ?? ALL} />
      )}
    </BooksProvider>
  );
}
