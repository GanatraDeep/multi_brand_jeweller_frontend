import {
  type Book,
  type BooksAccount,
  type BooksParty,
  type BooksReport,
  type BooksSetup,
  formatInr,
  type PartyType,
} from '@jeweller/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, X } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { addDays, financialYear, monthEnd, shiftMonth } from '../../lib/people';
import { saveBlob } from '../SheetImport';
import { cx, Spinner } from '../ui';

interface BooksValue {
  setup: BooksSetup;
  /** What the API gets: a book id, or undefined for all of them. */
  book: string | undefined;
  /** The one set of books in view, or null when several are. */
  one: Book | null;
  /** Books this person may add entries to. */
  writable: Book[];
  account: (id: string | null | undefined) => BooksAccount | undefined;
  /** "Bank account · Fezy" when more than one set of books is in view. */
  accountName: (id: string | null | undefined) => string;
}
const BooksContext = createContext<BooksValue | null>(null);

export function BooksProvider({
  setup,
  one,
  children,
}: {
  setup: BooksSetup;
  one: Book | null;
  children: React.ReactNode;
}) {
  const value = useMemo<BooksValue>(() => {
    const byId = new Map(setup.accounts.map((a) => [a.id, a]));
    const owner = new Map(setup.books.map((b) => [b.id, shortName(b)]));
    return {
      setup,
      book: one?.id,
      one,
      writable: setup.books.filter((b) => b.canWrite),
      account: (id) => (id ? byId.get(id) : undefined),
      accountName: (id) => {
        const a = id ? byId.get(id) : undefined;
        if (!a) return '';
        return a.bookId && setup.books.length > 1 ? `${a.name} · ${owner.get(a.bookId)}` : a.name;
      },
    };
  }, [setup, one]);
  return <BooksContext.Provider value={value}>{children}</BooksContext.Provider>;
}

export function useBooks() {
  const v = useContext(BooksContext);
  if (!v) throw new Error('useBooks outside BooksProvider');
  return v;
}

export const shortName = (b: Book) => (b.key === 'central' ? 'Central' : b.name);

/** Everything on the accounting pages, and the pages whose figures an entry can change. */
export function useRefreshBooks() {
  const qc = useQueryClient();
  return () => {
    for (const key of ['books', 'sales', 'sale', 'purchases', 'purchase', 'stock', 'dashboard', 'customers', 'reports'])
      void qc.invalidateQueries({ queryKey: [key] });
  };
}

/** Changes several address parameters at once; empty values are removed and the page number starts over. */
export function useParams() {
  const [params, setParams] = useSearchParams();
  const set = (patch: Record<string, string | undefined>) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.delete('page');
        for (const [k, v] of Object.entries(patch)) {
          if (v) n.set(k, v);
          else n.delete(k);
        }
        return n;
      },
      { replace: true },
    );
  return [params, set] as const;
}

export interface Period {
  from: string;
  to: string;
}
const fy = (y: number): Period => ({ from: `${y}-04-01`, to: `${y + 1}-03-31` });
export const fyLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

/** The chosen period, kept in the address. Starts as this financial year so far. */
export function usePeriod(): [Period, (p: Period) => void] {
  const { setup } = useBooks();
  const [params, set] = useParams();
  const from = params.get('from');
  const to = params.get('to');
  const period = from && to ? { from, to } : { from: fy(financialYear(setup.today)).from, to: setup.today };
  return [period, (p) => set({ from: p.from, to: p.to })];
}

export function PeriodPicker({
  value,
  onChange,
  dayOnly,
}: {
  value: Period;
  onChange: (p: Period) => void;
  dayOnly?: boolean;
}) {
  const { today } = useBooks().setup;
  const month = today.slice(0, 7);
  const y = financialYear(today);
  const last = shiftMonth(month, -1);
  const presets: { label: string; value: Period }[] = [
    { label: 'This month', value: { from: `${month}-01`, to: today } },
    { label: 'Last month', value: { from: `${last}-01`, to: monthEnd(last) } },
    { label: 'This year', value: { from: fy(y).from, to: today } },
    { label: 'Last year', value: fy(y - 1) },
  ];
  return (
    <div className="flex flex-wrap items-end gap-3">
      {!dayOnly && (
        <label className="block">
          <span className="label">From</span>
          <input
            type="date"
            className="input"
            value={value.from}
            max={value.to}
            onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
          />
        </label>
      )}
      <label className="block">
        <span className="label">{dayOnly ? 'On' : 'To'}</span>
        <input
          type="date"
          className="input"
          value={value.to}
          max={today}
          onChange={(e) =>
            e.target.value && onChange({ from: [e.target.value, value.from].sort()[0], to: e.target.value })
          }
        />
      </label>
      <div className="flex flex-wrap gap-1">
        {(dayOnly ? presets.slice(1) : presets).map((p) => (
          <button
            key={p.label}
            type="button"
            className={cx(
              'h-10 rounded-xl px-3 text-sm transition',
              value.to === p.value.to && (dayOnly || value.from === p.value.from)
                ? 'bg-gold-100 font-medium text-gold-800'
                : 'text-ink-500 hover:bg-ink-100 hover:text-ink-900',
            )}
            onClick={() => onChange(p.value)}
          >
            {dayOnly
              ? { 'Last month': 'End of last month', 'This year': 'Today', 'Last year': 'End of last year' }[p.label]
              : p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ExcelButton({
  report,
  query,
  name,
}: {
  report: BooksReport;
  query: Record<string, string | undefined>;
  name: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          saveBlob(await api.accounting.excel(report, query), `${name}.xlsx`);
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'Export failed');
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner /> : <Download className="size-4" />} Excel
    </button>
  );
}

/** An amount in a report column: nothing for zero, red below zero. */
export function Amount({ value, className }: { value: number | undefined; className?: string }) {
  return (
    <span className={cx('whitespace-nowrap tabular-nums', !!value && value < 0 && 'text-red-700', className)}>
      {value ? formatInr(value) : <span className="text-ink-300">0</span>}
    </span>
  );
}

/** Groups whose accounts carry a running balance with a person or firm. */
export const PARTY_OF: Record<string, PartyType> = {
  receivable: 'CUSTOMER',
  payable: 'SUPPLIER',
  expenses_payable: 'SUPPLIER',
  salaries_payable: 'EMPLOYEE',
  staff_advances: 'EMPLOYEE',
  affiliates_payable: 'AFFILIATE',
};
export const PARTY_LABEL: Record<PartyType, string> = {
  CUSTOMER: 'Customer',
  SUPPLIER: 'Supplier',
  EMPLOYEE: 'Staff member',
  AFFILIATE: 'Affiliate',
};

/** Kept by orders, bills, invoices and payroll, so plain money entries leave them alone. Journals can use them. */
const AUTOMATIC = new Set([
  'receivable',
  'stock',
  'payable',
  'expenses_payable',
  'salaries_payable',
  'affiliates_payable',
  'gst_unbilled',
  'gst_in_cgst',
  'gst_in_sgst',
  'gst_in_igst',
  'gst_out_cgst',
  'gst_out_sgst',
  'gst_out_igst',
  'opening',
  'cogs',
  'sales',
  'sales_returns',
]);
const OUT_FIRST = [
  'OVERHEAD',
  'STAFF_COST',
  'COGS',
  'FIXED_ASSET',
  'TAX',
  'LOAN',
  'OTHER_ASSET',
  'OTHER_LIABILITY',
  'EQUITY',
];
const IN_FIRST = ['OTHER_INCOME', 'LOAN', 'EQUITY', 'OTHER_ASSET', 'OTHER_LIABILITY', 'FIXED_ASSET', 'OVERHEAD', 'TAX'];

/** Accounts to choose from, in groups. `use` decides which ones make sense and which come first. */
export function AccountSelect({
  value,
  onChange,
  use,
  bookId,
  empty,
  label,
  className,
}: {
  value: string;
  onChange: (id: string) => void;
  use: 'money' | 'out' | 'in' | 'all';
  /** Only this book's cash and bank accounts; all writable books' when left out. */
  bookId?: string;
  /** Text of the empty choice; without it one must be picked. */
  empty?: string;
  label?: string;
  className?: string;
}) {
  const { setup, writable } = useBooks();
  const books = bookId ? setup.books.filter((b) => b.id === bookId) : writable;
  const usable = setup.accounts.filter((a) => (a.isActive || a.id === value) && a.key !== 'inter');
  const money = books.map((b) => ({
    key: b.id,
    label: books.length > 1 ? shortName(b) : 'Cash and bank',
    list: usable.filter((a) => a.bookId === b.id),
  }));
  const order = use === 'out' ? OUT_FIRST : use === 'in' ? IN_FIRST : setup.groups.map((g) => g.key);
  const shared = order
    .map((key) => ({
      key,
      label: setup.groups.find((g) => g.key === key)?.label ?? key,
      list: usable.filter((a) => a.group === key && !a.bookId && (use === 'all' || !AUTOMATIC.has(a.key ?? ''))),
    }))
    .filter((g) => g.list.length);
  const groups = use === 'money' ? money : use === 'all' ? [...money, ...shared] : shared;
  return (
    <select
      className={cx('input', className)}
      value={value}
      required={empty === undefined}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{empty ?? 'Choose…'}</option>
      {groups.map((g) => (
        <optgroup key={g.key} label={g.label}>
          {g.list.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export interface PartyDraft {
  party: BooksParty | null;
  name: string;
}
export const noParty: PartyDraft = { party: null, name: '' };

/** Finds a customer, supplier, staff member or affiliate by name. */
export function PartyPicker({
  type,
  value,
  onChange,
  bookId,
  placeholder,
  label,
}: {
  type: PartyType;
  value: PartyDraft;
  onChange: (v: PartyDraft) => void;
  bookId?: string;
  placeholder?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const search = useDebounced(value.party ? '' : value.name.trim());
  const found = useQuery({
    queryKey: ['books', 'parties', type, bookId, search],
    queryFn: () => api.accounting.parties({ type, book: bookId, search: search || undefined }),
    enabled: open,
  });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    for (const type of ['mousedown', 'focusin']) document.addEventListener(type, close);
    return () => {
      for (const type of ['mousedown', 'focusin']) document.removeEventListener(type, close);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <input
        className="input pr-9"
        value={value.name}
        placeholder={placeholder ?? 'Type a name'}
        aria-label={label ?? PARTY_LABEL[type]}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setOpen(true);
          onChange({ party: null, name: e.target.value });
        }}
      />
      {value.name && (
        <button
          type="button"
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-ink-400 hover:text-ink-800"
          aria-label="Clear"
          onClick={() => onChange(noParty)}
        >
          <X className="size-4" />
        </button>
      )}
      {open && !value.party && !!found.data?.length && (
        <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-ink-200 bg-white py-1 shadow-pop">
          {found.data.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gold-50"
                onClick={() => {
                  onChange({ party: { type, id: p.id }, name: p.name });
                  setOpen(false);
                }}
              >
                <span>{p.name}</span>
                {p.phone && <span className="text-xs text-ink-400">{p.phone}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Asks once more before doing something that changes the books. */
export function ConfirmButton({
  children,
  confirm,
  onConfirm,
  disabled,
  className = 'btn-danger',
}: {
  children: React.ReactNode;
  confirm: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn-danger"
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirm}
      </button>
      <button type="button" className="btn-ghost" onClick={() => setAsking(false)}>
        Keep
      </button>
    </span>
  );
}

/** First day an entry may have: the day after the lock. */
export const firstOpenDay = (b: Book | null | undefined) =>
  b?.lockedThrough ? addDays(b.lockedThrough, 1) : undefined;
