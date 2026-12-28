import { type DuesReport as DuesData, type DuesSide, formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { BellRing, ChevronDown, HandCoins, Phone, Search } from 'lucide-react';
import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { formatDate, paymentTone, titleCase } from '../lib/format';
import { useSession } from '../lib/session';
import { RemindDrawer, ReminderSettingsDrawer, remindedLabel } from './PaymentReminders';
import { Badge, Card, cx, EmptyState, ErrorText, Segmented, Skeleton } from './ui';

export interface DuesQuery {
  side: DuesSide;
  minDays: number;
  search: string;
}

const AGES = [
  { value: 0, label: 'All dues' },
  { value: 31, label: 'Over 30 days' },
  { value: 61, label: 'Over 60 days' },
  { value: 91, label: 'Over 90 days' },
];

/** One hue, deeper with age. */
const BAND_COLORS = ['bg-gold-200', 'bg-gold-400', 'bg-gold-600', 'bg-gold-800'];

const ageTone = (days: number) => (days > 90 ? 'bad' : days > 30 ? 'warn' : 'neutral');

export function DuesFilters({ value, onChange }: { value: DuesQuery; onChange: (q: DuesQuery) => void }) {
  return (
    <>
      <Segmented
        value={value.side}
        onChange={(side) => onChange({ ...value, side })}
        options={[
          { value: 'customers', label: 'Customers owe us' },
          { value: 'suppliers', label: 'We owe suppliers' },
        ]}
      />
      <div className="relative w-full sm:w-64">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
        <input
          className="input pl-9"
          placeholder="Name, phone or bill no."
          aria-label="Search dues"
          value={value.search}
          onChange={(e) => onChange({ ...value, search: e.target.value })}
        />
      </div>
      <div className="flex flex-wrap gap-1.5 pb-1">
        {AGES.map((a) => (
          <button
            key={a.value}
            type="button"
            onClick={() => onChange({ ...value, minDays: a.value })}
            className={cx(
              'rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition',
              value.minDays === a.value
                ? 'bg-gold-50 text-gold-700 ring-gold-300'
                : 'text-ink-500 ring-ink-200 hover:ring-ink-400',
            )}
          >
            {a.label}
          </button>
        ))}
      </div>
    </>
  );
}

export function Dues({ query }: { query: DuesQuery }) {
  const { scope } = useSession();
  const { side, minDays, search } = query;
  const q = useQuery({
    queryKey: ['report', 'dues', scope, side, minDays, search],
    queryFn: () => api.reports.dues(side, { minDays, search: search || undefined }),
    // Keep the list while typing, but never show one side's figures under the other's name.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[3] === side ? previous : undefined),
  });
  const r = q.data;
  if (!r) return q.error ? <ErrorText error={q.error} /> : <Skeleton className="h-72 w-full" />;
  if (!r.items.length)
    return (
      <Card>
        <EmptyState icon={<HandCoins className="size-5" />} title="Nothing is due">
          {search || minDays
            ? 'No unpaid bill matches these filters.'
            : side === 'customers'
              ? 'Every order is paid in full.'
              : 'Every purchase is paid in full.'}
        </EmptyState>
      </Card>
    );
  return (
    <div className="space-y-5">
      <Ageing r={r} />
      <Parties key={side} r={r} />
    </div>
  );
}

function Ageing({ r }: { r: DuesData }) {
  const who = r.side === 'customers' ? 'customer' : 'supplier';
  return (
    <Card>
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr] lg:items-center">
        <div>
          <p className="text-sm text-ink-500">{r.side === 'customers' ? 'To collect' : 'To pay'}</p>
          <p className="mt-1 font-display text-4xl text-ink-950 tabular-nums">{formatInr(r.totals.due)}</p>
          <p className="mt-1 text-sm text-ink-500">
            {r.totals.bills} {r.totals.bills === 1 ? 'bill' : 'bills'} · {r.totals.parties} {who}
            {r.totals.parties === 1 ? '' : 's'}
          </p>
        </div>
        <div>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {r.bands.map((b, i) =>
              b.due > 0 ? (
                <div key={b.label} className={BAND_COLORS[i]} style={{ flexGrow: b.due, flexBasis: 4 }} />
              ) : null,
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {r.bands.map((b, i) => (
              <div key={b.label}>
                <dt className="flex items-center gap-2 text-xs text-ink-500">
                  <span className={cx('size-2.5 rounded-full', BAND_COLORS[i])} />
                  {b.label}
                </dt>
                <dd className="mt-1 text-lg font-medium text-ink-950 tabular-nums">{formatInr(b.due)}</dd>
                <dd className="text-xs text-ink-400">
                  {b.bills} {b.bills === 1 ? 'bill' : 'bills'}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Card>
  );
}

function Parties({ r }: { r: DuesData }) {
  const [open, setOpen] = useState<string | null>(null);
  const customers = r.side === 'customers';
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [remind, setRemind] = useState<DuesData['items'] | null>(null);
  const [schedule, setSchedule] = useState(false);
  const pickable = customers ? r.items.filter((p) => p.id) : [];
  const chosen = pickable.filter((p) => picked.has(p.id as string));
  const allPicked = pickable.length > 0 && chosen.length === pickable.length;
  const flip = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <Card className="p-0 sm:p-0">
      {customers && (
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 px-4 py-3">
          {chosen.length ? (
            <>
              <span className="text-sm font-medium text-ink-900">
                {chosen.length} selected · {formatInr(chosen.reduce((t, p) => t + p.due, 0))}
              </span>
              <button type="button" className="btn-ghost h-8 px-2 text-xs" onClick={() => setPicked(new Set())}>
                Clear
              </button>
              <button type="button" className="btn-primary ml-auto h-9" onClick={() => setRemind(chosen)}>
                <BellRing className="size-4" /> Send reminder
              </button>
            </>
          ) : (
            <p className="text-sm text-ink-500">Select customers to remind them by email or WhatsApp.</p>
          )}
          <button
            type="button"
            className={cx('btn-secondary h-9', !chosen.length && 'ml-auto')}
            onClick={() => setSchedule(true)}
          >
            Reminder schedule
          </button>
        </div>
      )}
      <div className="table-wrap px-2 pb-2">
        <table className="table">
          <thead>
            <tr>
              {customers && (
                <th className="w-10">
                  <input
                    type="checkbox"
                    className="size-4 accent-gold-500"
                    aria-label="Select all customers"
                    checked={allPicked}
                    onChange={() => setPicked(allPicked ? new Set() : new Set(pickable.map((p) => p.id as string)))}
                  />
                </th>
              )}
              <th>{customers ? 'Customer' : 'Supplier'}</th>
              <th className="text-right">Oldest</th>
              {r.bands.map((b) => (
                <th key={b.label} className="hidden text-right xl:table-cell">
                  {b.label}
                </th>
              ))}
              <th className="text-right">Total due</th>
              <th className={customers ? 'w-20' : 'w-10'} />
            </tr>
          </thead>
          <tbody>
            {r.items.map((p) => {
              const key = p.id ?? 'none';
              const expanded = open === key;
              const toggle = () => setOpen(expanded ? null : key);
              return (
                <Fragment key={key}>
                  <tr className="clickable" onClick={toggle}>
                    {customers && (
                      <td>
                        {p.id && (
                          <input
                            onClick={(e) => e.stopPropagation()}
                            type="checkbox"
                            className="size-4 accent-gold-500"
                            aria-label={`Select ${p.name}`}
                            checked={picked.has(p.id)}
                            onChange={() => flip(p.id as string)}
                          />
                        )}
                      </td>
                    )}
                    <td>
                      <p className="font-medium text-ink-950">{p.name}</p>
                      <p className="flex items-center gap-1.5 text-xs text-ink-400">
                        {p.phone && (
                          <a
                            href={`tel:${p.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 hover:text-gold-700"
                          >
                            <Phone className="size-3" /> {p.phone}
                          </a>
                        )}
                        {p.phone && '·'} {p.bills.length} {p.bills.length === 1 ? 'bill' : 'bills'}
                      </p>
                      {p.lastRemindedAt && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-gold-700">
                          <BellRing className="size-3" /> {remindedLabel(p.lastRemindedAt)}
                        </p>
                      )}
                    </td>
                    <td className="text-right">
                      <Badge tone={ageTone(p.oldestDays)}>
                        {p.oldestDays === 0 ? 'Today' : `${p.oldestDays} days`}
                      </Badge>
                    </td>
                    {p.bands.map((v, i) => (
                      <td
                        key={r.bands[i].label}
                        className={cx('hidden text-right tabular-nums xl:table-cell', !v && 'text-ink-300')}
                      >
                        {v ? formatInr(v) : '—'}
                      </td>
                    ))}
                    <td className="text-right font-semibold text-ink-950 tabular-nums">{formatInr(p.due)}</td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {customers && p.id && (
                          <button
                            type="button"
                            aria-label={`Remind ${p.name}`}
                            title="Send a payment reminder"
                            className="flex size-8 items-center justify-center rounded-lg text-ink-400 hover:bg-gold-50 hover:text-gold-700"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRemind([p]);
                            }}
                          >
                            <BellRing className="size-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-label={`Bills of ${p.name}`}
                          className="flex size-8 items-center justify-center rounded-lg text-ink-400 hover:bg-ink-100"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle();
                          }}
                        >
                          <ChevronDown className={cx('size-4 transition', expanded && 'rotate-180')} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expanded && (
                    <tr>
                      <td colSpan={r.bands.length + (customers ? 5 : 4)} className="bg-ivory p-0">
                        <ul className="divide-y divide-ink-100 px-3 py-1">
                          {p.bills.map((b) => (
                            <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                              <Link
                                to={`/${customers ? 'orders' : 'purchases'}?open=${b.id}`}
                                className="font-medium text-gold-700 hover:underline"
                              >
                                {b.number}
                              </Link>
                              <span className="text-ink-500">
                                {formatDate(b.date)} · {b.days === 0 ? 'today' : `${b.days} days`}
                              </span>
                              <span className="text-ink-400">{b.storefront ?? b.company ?? 'Central'}</span>
                              <Badge tone={paymentTone(b.paymentStatus)}>{titleCase(b.paymentStatus)}</Badge>
                              <span className="ml-auto text-ink-500 tabular-nums">
                                {formatInr(b.paid)} paid of {formatInr(b.total)}
                              </span>
                              <span className="w-28 text-right font-medium tabular-nums">{formatInr(b.due)}</span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-ink-100 px-4 py-3 text-xs text-ink-400">
        As of {formatDate(r.asOf)}. Days count from the bill date. Cancelled orders are left out.
      </p>
      <RemindDrawer
        customers={remind}
        onClose={() => setRemind(null)}
        onSent={() => {
          setRemind(null);
          setPicked(new Set());
        }}
      />
      <ReminderSettingsDrawer open={schedule} onClose={() => setSchedule(false)} />
    </Card>
  );
}
