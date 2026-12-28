import type { Book, BooksAccount, BooksMethod, BooksYear } from '@jeweller/api';
import { formatInr } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Lock, Pencil, Plus, Trash2, Unlock } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { ALL, api } from '../../lib/api';
import { dayLabel } from '../../lib/people';
import { useSession } from '../../lib/session';
import { Badge, Card, Drawer, ErrorText, Field, Skeleton, Spinner, Toggle } from '../ui';
import { ConfirmButton, fyLabel, shortName, useBooks, useRefreshBooks } from './books';
import { VoucherDrawer, type VoucherStart } from './VoucherForm';

export function SetupTab() {
  const { one, setup } = useBooks();
  const books = one ? [one] : setup.books;
  return (
    <div className="space-y-5">
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Opening books={books} />
        <Methods key={one?.id ?? ALL} books={books} />
      </div>
      <Years />
      <Accounts />
    </div>
  );
}

function Opening({ books }: { books: Book[] }) {
  const { book } = useBooks();
  const [start, setStart] = useState<VoucherStart | null>(null);
  const saved = useQuery({
    queryKey: ['books', 'opening', book],
    queryFn: () => api.accounting.vouchers({ book, type: 'OPENING' }),
  });
  return (
    <Card title="Opening balances">
      <p className="mb-3 text-sm text-ink-600">
        What each cash and bank account held, and any loans, before your first order in this software. Without them the
        bank balance here starts from zero.
      </p>
      <ErrorText error={saved.error} />
      <ul className="divide-y divide-ink-100">
        {books.map((b) => {
          const v = saved.data?.items.find((x) => x.book.id === b.id);
          return (
            <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                {shortName(b)}
                <span className="block text-xs text-ink-500">
                  {v ? `${formatInr(v.amount)} entered for ${dayLabel(v.date)}` : saved.data && 'Not entered'}
                </span>
              </span>
              {b.canWrite && saved.data && (
                <button
                  type="button"
                  className="btn-secondary h-9"
                  onClick={() => setStart({ type: 'OPENING', bookId: b.id, edit: v })}
                >
                  {v ? 'Change' : 'Enter'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <VoucherDrawer start={start} onClose={() => setStart(null)} />
    </Card>
  );
}

const METHODS: { key: BooksMethod; label: string }[] = [
  { key: 'CASH', label: 'Cash' },
  { key: 'UPI', label: 'UPI' },
  { key: 'BANK_TRANSFER', label: 'Bank transfer' },
  { key: 'CARD', label: 'Card' },
  { key: 'RAZORPAY', label: 'Razorpay' },
  { key: 'OTHER', label: 'Other' },
];

function Methods({ books }: { books: Book[] }) {
  const { setup, writable } = useBooks();
  const refresh = useRefreshBooks();
  const [bookId, setBookId] = useState(books[0].id);
  const [draft, setDraft] = useState<Partial<Record<BooksMethod, string>>>({});
  const [past, setPast] = useState(true);
  const current = setup.methods[bookId];
  const changed = Object.entries(draft).some(([k, v]) => v !== current[k as BooksMethod]);
  const canWrite = !!books.find((b) => b.id === bookId)?.canWrite;
  const save = useMutation({
    mutationFn: () => api.accounting.setMethods(bookId, { methods: draft, applyToPast: past }),
    onSuccess: () => {
      toast.success('Saved');
      setDraft({});
      refresh();
    },
  });
  return (
    <Card
      title="Where payments go"
      action={
        books.length > 1 && (
          <select
            className="input h-9 w-auto py-0"
            aria-label="Books"
            value={bookId}
            onChange={(e) => {
              setBookId(e.target.value);
              setDraft({});
            }}
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {shortName(b)}
              </option>
            ))}
          </select>
        )
      }
    >
      <p className="mb-3 text-sm text-ink-600">The account each payment method on orders, bills and salaries uses.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {METHODS.map((m) => (
          <Field key={m.key} label={m.label}>
            <select
              className="input"
              disabled={!canWrite}
              value={draft[m.key] ?? current[m.key]}
              onChange={(e) => setDraft((d) => ({ ...d, [m.key]: e.target.value }))}
            >
              {(writable.length ? writable : books).map((b) => (
                <optgroup key={b.id} label={shortName(b)}>
                  {setup.accounts
                    .filter((a) => a.bookId === b.id && a.isActive)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </Field>
        ))}
      </div>
      {changed && (
        <div className="mt-4 space-y-4">
          <Toggle
            checked={past}
            onChange={setPast}
            label="Also move payments already recorded"
            hint="Locked periods stay as they are."
          />
          <button type="button" className="btn-gold" disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending && <Spinner />} Save
          </button>
        </div>
      )}
      <ErrorText error={save.error} />
    </Card>
  );
}

function Years() {
  const { me } = useSession();
  const { setup, book, one } = useBooks();
  const refresh = useRefreshBooks();
  const books = one ? [one] : setup.books;
  const target = book ?? ALL;
  const years = useQuery({ queryKey: ['books', 'years', book], queryFn: () => api.accounting.years(book) });
  const [date, setDate] = useState('');
  const done = (text: string) => () => {
    toast.success(text);
    setDate('');
    refresh();
  };
  const lock = useMutation({
    mutationFn: (d: string | null) => api.accounting.lock(target, d),
    onSuccess: done('Saved'),
  });
  const close = useMutation({
    mutationFn: (y: number) => api.accounting.closeYear(target, y),
    onSuccess: done('Year closed'),
  });
  const reopen = useMutation({
    mutationFn: (y: number) => api.accounting.reopenYear(target, y),
    onSuccess: done('Year opened again'),
  });
  const busy = lock.isPending || close.isPending || reopen.isPending;
  const locks = [...new Set(books.map((b) => b.lockedThrough))];
  return (
    <Card title="Financial years and locks">
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <div>
          <p className="mb-3 text-sm text-ink-600">
            Closing a year locks it and keeps its figures. Later changes to its orders or bills are then added as
            corrections in the current year.
          </p>
          {years.isPending ? (
            <Skeleton className="h-24" />
          ) : (
            <ul className="divide-y divide-ink-100">
              {years.data?.map((y) => (
                <YearRow
                  key={y.year}
                  year={y}
                  owner={me.isSuperAdmin}
                  busy={busy}
                  onClose={() => close.mutate(y.year)}
                  onReopen={() => reopen.mutate(y.year)}
                />
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="mb-3 text-sm text-ink-600">
            Lock a month once its GST is filed, so nobody changes it by mistake.
          </p>
          <ul className="mb-4 space-y-1 text-sm">
            {(locks.length === 1 ? books.slice(0, 1) : books).map((b) => (
              <li key={b.id} className="flex items-center gap-2">
                {b.lockedThrough ? (
                  <Lock className="size-4 text-gold-600" />
                ) : (
                  <Unlock className="size-4 text-ink-400" />
                )}
                {locks.length > 1 && `${shortName(b)}: `}
                {b.lockedThrough ? `Locked up to ${dayLabel(b.lockedThrough)}` : 'Nothing is locked'}
              </li>
            ))}
          </ul>
          {me.isSuperAdmin ? (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                lock.mutate(date);
              }}
            >
              <Field label={one ? 'Lock up to' : 'Lock all books up to'}>
                <input
                  type="date"
                  className="input"
                  required
                  max={setup.today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
              <button type="submit" className="btn-secondary" disabled={busy}>
                <Lock className="size-4" /> Lock
              </button>
              {books.some((b) => b.lockedThrough) && (
                <ConfirmButton
                  className="btn-ghost"
                  confirm="Remove the lock"
                  disabled={busy}
                  onConfirm={() => lock.mutate(null)}
                >
                  Remove lock
                </ConfirmButton>
              )}
            </form>
          ) : (
            <p className="text-sm text-ink-500">Only the owner can lock periods and close years.</p>
          )}
        </div>
      </div>
      <ErrorText error={years.error ?? lock.error ?? close.error ?? reopen.error} />
    </Card>
  );
}

function YearRow({
  year: y,
  owner,
  busy,
  onClose,
  onReopen,
}: {
  year: BooksYear;
  owner: boolean;
  busy: boolean;
  onClose: () => void;
  onReopen: () => void;
}) {
  const closed = y.books.filter((b) => b.closed);
  const all = closed.length === y.books.length;
  const profit = closed.reduce((t, b) => t + b.closed!.figures.profit, 0);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
      <span>
        <span className="font-medium">{fyLabel(y.year)}</span>{' '}
        {all ? (
          <Badge tone="good">Closed</Badge>
        ) : closed.length ? (
          <Badge tone="warn">Closed for {closed.map((b) => b.name).join(', ')}</Badge>
        ) : (
          !y.over && <Badge>Running</Badge>
        )}
        {closed.length > 0 && (
          <span className="block text-xs text-ink-500">
            {profit < 0 ? 'Loss' : 'Profit'} {formatInr(Math.abs(profit))} · closed by {closed[0].closed!.by}
          </span>
        )}
      </span>
      {owner && (
        <span className="flex gap-2">
          {y.over && !all && (
            <ConfirmButton
              className="btn-secondary h-9"
              confirm={`Close ${fyLabel(y.year)}`}
              disabled={busy}
              onConfirm={onClose}
            >
              Close year
            </ConfirmButton>
          )}
          {closed.length > 0 && (
            <ConfirmButton
              className="btn-ghost h-9"
              confirm={`Open ${fyLabel(y.year)} again`}
              disabled={busy}
              onConfirm={onReopen}
            >
              Reopen
            </ConfirmButton>
          )}
        </span>
      )}
    </li>
  );
}

function Accounts() {
  const { setup, one, writable, accountName } = useBooks();
  const { me } = useSession();
  const [editing, setEditing] = useState<BooksAccount | 'new' | null>(null);
  const shown = setup.accounts.filter((a) => !a.bookId || !one || a.bookId === one.id);
  const canChange = (a: BooksAccount) => (a.bookId ? writable.some((b) => b.id === a.bookId) : me.isSuperAdmin);
  return (
    <Card
      title="Accounts"
      action={
        writable.length > 0 && (
          <button type="button" className="btn-secondary h-9" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Add account
          </button>
        )
      }
    >
      <p className="mb-4 text-sm text-ink-600">
        Every brand has its own cash and bank accounts. The rest are shared, so the brands can be compared.
      </p>
      <div className="gap-x-10 sm:columns-2 xl:columns-3">
        {setup.groups.map((g) => {
          const list = shown.filter((a) => a.group === g.key);
          if (!list.length) return null;
          return (
            <section key={g.key} className="mb-5 break-inside-avoid">
              <h3 className="border-b border-ink-200 pb-1.5 text-sm font-medium">{g.label}</h3>
              <ul>
                {list.map((a) => (
                  <li key={a.id} className="group flex min-h-9 items-center justify-between gap-2 text-sm">
                    <span className={a.isActive ? undefined : 'text-ink-400'}>
                      {accountName(a.id)}
                      {!a.isActive && ' (off)'}
                      {a.details && <span className="block text-xs text-ink-500">{a.details}</span>}
                    </span>
                    {canChange(a) && (
                      <button
                        type="button"
                        className="btn-ghost size-8 px-0 text-ink-400"
                        aria-label={`Change ${accountName(a.id)}`}
                        onClick={() => setEditing(a)}
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {editing && <AccountDrawer account={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function AccountDrawer({ account: a, onClose }: { account: BooksAccount | null; onClose: () => void }) {
  const { setup, writable, one } = useBooks();
  const refresh = useRefreshBooks();
  const [name, setName] = useState(a?.name ?? '');
  const [group, setGroup] = useState(a?.group ?? 'OVERHEAD');
  const [book, setBook] = useState(one?.canWrite ? one.id : (writable[0]?.id ?? ''));
  const [details, setDetails] = useState(a?.details ?? '');
  const [isActive, setActive] = useState(a?.isActive ?? true);
  const money = group === 'MONEY';
  const done = (text: string) => () => {
    toast.success(text);
    refresh();
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), details: details.trim() || null };
      return a
        ? api.accounting.updateAccount(a.id, { ...body, ...(a.key ? {} : { isActive }) })
        : api.accounting.addAccount({ ...body, group, book: money ? book : undefined });
    },
    onSuccess: done('Account saved'),
  });
  const remove = useMutation({
    mutationFn: () => api.accounting.removeAccount(a!.id),
    onSuccess: done('Account deleted'),
  });
  return (
    <Drawer open onClose={onClose} title={a ? a.name : 'New account'}>
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Name">
          <input className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {!a && (
          <Field label="Kind">
            <select className="input" value={group} onChange={(e) => setGroup(e.target.value)}>
              {setup.groups
                .filter((g) => g.canAdd)
                .map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
            </select>
          </Field>
        )}
        {!a && money && (
          <Field label="Whose account">
            <select className="input" required value={book} onChange={(e) => setBook(e.target.value)}>
              {writable.map((b) => (
                <option key={b.id} value={b.id}>
                  {shortName(b)}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Details" hint={money ? 'Bank name, last four digits of the account' : undefined}>
          <input className="input" maxLength={300} value={details} onChange={(e) => setDetails(e.target.value)} />
        </Field>
        {a && !a.key && (
          <Toggle checked={isActive} onChange={setActive} label="In use" hint="Off hides it from new entries" />
        )}
        <ErrorText error={save.error ?? remove.error} />
        <div className="flex flex-wrap justify-between gap-2">
          {a && !a.key && !a.inUse ? (
            <ConfirmButton confirm="Delete this account" disabled={remove.isPending} onConfirm={() => remove.mutate()}>
              <Trash2 className="size-4" /> Delete
            </ConfirmButton>
          ) : (
            <span />
          )}
          <button type="submit" className="btn-gold" disabled={save.isPending}>
            {save.isPending && <Spinner />} Save
          </button>
        </div>
      </form>
    </Drawer>
  );
}
