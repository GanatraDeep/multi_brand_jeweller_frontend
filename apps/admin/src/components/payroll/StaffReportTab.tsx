import { formatInr, type PayrollReport, type PayrollReportQuery } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BarChart3, Download } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { api } from '../../lib/api';
import { titleCase } from '../../lib/format';
import {
  addDays,
  dayLabel,
  financialYear,
  formatHours,
  istToday,
  monthEnd,
  monthLabel,
  shiftMonth,
  weekday,
} from '../../lib/people';
import { useSession } from '../../lib/session';
import { saveBlob } from '../SheetImport';
import { Badge, Card, cx, EmptyState, ErrorText, Skeleton, Spinner } from '../ui';
import { Stepper } from './fields';

type Period = 'day' | 'week' | 'month' | 'quarter' | 'half' | 'year' | 'custom';
type Group = NonNullable<PayrollReportQuery['group']>;
const PERIODS: { key: Period; label: string; unit: string }[] = [
  { key: 'day', label: 'Daily', unit: 'day' },
  { key: 'week', label: 'Weekly', unit: 'week' },
  { key: 'month', label: 'Monthly', unit: 'month' },
  { key: 'quarter', label: 'Quarterly', unit: 'quarter' },
  { key: 'half', label: 'Half-yearly', unit: 'half year' },
  { key: 'year', label: 'Yearly', unit: 'year' },
  { key: 'custom', label: 'Custom dates', unit: '' },
];

/** The period holding `anchor`. Quarters, halves and years follow the April–March financial year. */
function rangeOf(period: Period, anchor: string): { from: string; to: string; label: string } {
  if (period === 'day') return { from: anchor, to: anchor, label: dayLabel(anchor) };
  if (period === 'week') {
    const from = addDays(anchor, -((weekday(anchor) + 6) % 7));
    const to = addDays(from, 6);
    return { from, to, label: `${dayLabel(from).replace(/ \d{4}$/, '')} – ${dayLabel(to)}` };
  }
  if (period === 'month') {
    const m = anchor.slice(0, 7);
    return { from: `${m}-01`, to: monthEnd(m), label: monthLabel(m) };
  }
  const size = period === 'quarter' ? 3 : period === 'half' ? 6 : 12;
  const year = financialYear(anchor);
  const start = `${year}-04`;
  const [y, m] = anchor.split('-').map(Number);
  const index = Math.floor(((y! - year) * 12 + m! - 4) / size);
  const first = shiftMonth(start, index * size);
  const last = shiftMonth(first, size - 1);
  const fy = `FY ${year}-${String(year + 1).slice(2)}`;
  return {
    from: `${first}-01`,
    to: monthEnd(last),
    label: size === 12 ? fy : `${monthLabel(first, 'short')} – ${monthLabel(last, 'short')}`,
  };
}

/** Moves to the period before or after. */
const step = (period: Period, range: { from: string; to: string }, by: 1 | -1) =>
  by === 1 ? addDays(range.to, 1) : rangeOf(period, addDays(range.from, -1)).from;

const defaultGroup = (from: string, to: string): Group =>
  to <= addDays(from, 30) ? 'day' : to <= addDays(from, 61) ? 'week' : 'month';

export function StaffReportTab() {
  const { scope } = useSession();
  const [period, setPeriod] = useState<Period>('month');
  const [anchor, setAnchor] = useState(istToday);
  const [custom, setCustom] = useState(() => ({ from: `${istToday().slice(0, 7)}-01`, to: istToday() }));
  const [employeeId, setEmployeeId] = useState('');
  const [picked, setGroup] = useState<Group | ''>('');
  const employees = useQuery({ queryKey: ['employees', scope], queryFn: api.hr.employees });
  const range = period === 'custom' ? { ...custom, label: '' } : rangeOf(period, anchor);
  const group = picked || defaultGroup(range.from, range.to);
  const person = employees.data?.find((e) => e.id === employeeId);
  const query: PayrollReportQuery = { from: range.from, to: range.to, group, employeeId: person?.id };
  const report = useQuery({
    queryKey: ['payroll', 'report', scope, query],
    queryFn: () => api.payroll.report(query),
    placeholderData: (prev) => prev,
  });
  const excel = useMutation({
    mutationFn: () => api.payroll.reportXlsx(query),
    onSuccess: (b) => saveBlob(b, `${person ? person.code : 'staff'}-${range.from}-to-${range.to}.xlsx`),
  });
  const choose = (p: Period) => {
    if (p === 'custom') setCustom({ from: range.from, to: range.to });
    setPeriod(p);
    setGroup('');
  };
  const r = report.data;

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              onClick={() => choose(p.key)}
              className={cx(
                'rounded-lg px-3 py-1.5 text-sm font-medium transition',
                period === p.key ? 'bg-ink-900 text-white' : 'text-ink-500 hover:bg-ink-100 hover:text-ink-900',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {period === 'custom' ? (
            <>
              <label className="block">
                <span className="label">From</span>
                <input
                  type="date"
                  className="input"
                  max={custom.to}
                  value={custom.from}
                  onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="label">To</span>
                <input
                  type="date"
                  className="input"
                  min={custom.from}
                  value={custom.to}
                  onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))}
                />
              </label>
            </>
          ) : (
            <Stepper
              label={range.label}
              unit={PERIODS.find((p) => p.key === period)!.unit}
              onStep={(by) => setAnchor(step(period, range, by))}
            />
          )}
          <label className="block sm:ml-auto">
            <span className="label">Staff</span>
            <select className="input" value={person?.id ?? ''} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">All staff</option>
              {employees.data?.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.code})
                </option>
              ))}
            </select>
          </label>
          {range.from !== range.to && (
            <label className="block">
              <span className="label">Break down by</span>
              <select className="input" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => excel.mutate()}
            disabled={excel.isPending || !r?.employees.length}
          >
            {excel.isPending ? <Spinner /> : <Download className="size-4" />} Download Excel
          </button>
        </div>
      </Card>
      <ErrorText error={report.error ?? excel.error} />
      {!r ? (
        report.isPending && <Skeleton className="h-72 w-full" />
      ) : r.employees.length ? (
        <Report r={r} single={!!person} />
      ) : (
        <Card>
          <EmptyState icon={<BarChart3 className="size-5" />} title="No staff in this period">
            Pick other dates, or add employees first.
          </EmptyState>
        </Card>
      )}
    </div>
  );
}

const N = ({ children, strong }: { children: ReactNode; strong?: boolean }) => (
  <td className={cx('text-right whitespace-nowrap tabular-nums', strong && 'font-medium')}>{children}</td>
);
const H = ({ children }: { children: ReactNode }) => <th className="text-right">{children}</th>;

function Report({ r, single }: { r: PayrollReport; single: boolean }) {
  const { attendance: a, salary: s } = r.totals;
  const oneDay = r.from === r.to;
  const byMonth = r.group === 'month' && r.salaryMonths.length > 0;
  return (
    <>
      <Card>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
          <Figure
            label="Present"
            value={`${a.present + a.halfDays}`}
            hint={a.halfDays ? `${a.halfDays} half days` : ''}
          />
          <Figure label="Absent" value={`${a.absent}`} hint={`${a.paidLeave + a.unpaidLeave} on leave`} />
          <Figure label="Late" value={`${a.late}`} />
          <Figure label="Hours worked" value={formatHours(a.workedMinutes)} />
          <Figure label="Overtime" value={formatHours(a.overtimeMinutes)} />
          <Figure label="Earned" value={formatInr(a.earned)} hint="Salary and overtime, by day" />
        </dl>
      </Card>

      {!single && (
        <Card title="By employee">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <H>Present</H>
                  <H>Half</H>
                  <H>Absent</H>
                  <H>Leave</H>
                  <H>Late</H>
                  <H>Payable</H>
                  <H>Hours</H>
                  <H>Overtime</H>
                  <H>Earned</H>
                </tr>
              </thead>
              <tbody>
                {r.employees.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <p className="font-medium">{e.name}</p>
                      <p className="text-[11px] text-ink-500">
                        {[e.code, e.department, e.company.name].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <AttendanceCells a={e.attendance} />
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-medium">
                  <td>Total</td>
                  <AttendanceCells a={a} />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}

      {r.salaryMonths.length > 0 && (
        <Card title={byMonth ? 'Salaries by month' : 'Salaries'}>
          {s.slips ? (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{byMonth ? 'Month' : 'Employee'}</th>
                      <H>Gross</H>
                      <H>PF</H>
                      <H>ESI</H>
                      <H>Prof. tax</H>
                      <H>Income tax</H>
                      <H>Advance</H>
                      <H>Other</H>
                      <H>Net pay</H>
                      <H>Paid</H>
                      <H>Total cost</H>
                    </tr>
                  </thead>
                  <tbody>
                    {byMonth
                      ? r.periods
                          .filter((p) => p.salary.slips)
                          .map((p) => (
                            <tr key={p.from}>
                              <td>{monthLabel(p.from.slice(0, 7), 'short')}</td>
                              <SalaryCells s={p.salary} />
                            </tr>
                          ))
                      : r.employees
                          .filter((e) => e.salary.slips)
                          .map((e) => (
                            <tr key={e.id}>
                              <td className="font-medium">{e.name}</td>
                              <SalaryCells s={e.salary} />
                            </tr>
                          ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-medium">
                      <td>Total</td>
                      <SalaryCells s={s} />
                    </tr>
                  </tfoot>
                </table>
              </div>
              {byMonth && !single && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium">Salaries by employee</summary>
                  <div className="table-wrap mt-2">
                    <table className="table">
                      <tbody>
                        {r.employees
                          .filter((e) => e.salary.slips)
                          .map((e) => (
                            <tr key={e.id}>
                              <td className="font-medium">{e.name}</td>
                              <SalaryCells s={e.salary} />
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
              <p className="mt-3 text-xs text-ink-500">
                From finalised salary slips of whole months in this range. Total cost adds the employer's PF and ESI
                share.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-500">
              No salaries are finalised in this period yet. They appear here once you finalise the month.
            </p>
          )}
        </Card>
      )}

      {!oneDay && !(single && r.group === 'day') && (
        <Card title={`Attendance by ${r.group}`}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{titleCase(r.group)}</th>
                  <H>Present</H>
                  <H>Half</H>
                  <H>Absent</H>
                  <H>Leave</H>
                  <H>Late</H>
                  <H>Payable</H>
                  <H>Hours</H>
                  <H>Overtime</H>
                  <H>Earned</H>
                </tr>
              </thead>
              <tbody>
                {r.periods.map((p) => (
                  <tr key={p.from}>
                    <td className="whitespace-nowrap">{periodLabel(p)}</td>
                    <AttendanceCells a={p.attendance} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {r.log.length > 0 && (
        <Card title={oneDay ? 'Who worked when' : 'Day by day'}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{single ? 'Date' : 'Employee'}</th>
                  <th>Status</th>
                  <th>In</th>
                  <th>Out</th>
                  <H>Hours</H>
                  <H>Overtime</H>
                  <H>Earned</H>
                </tr>
              </thead>
              <tbody>
                {r.log.map((l) => (
                  <tr key={`${l.employeeId}${l.date}`}>
                    <td className="whitespace-nowrap">{single ? dayLabel(l.date) : l.name}</td>
                    <td>
                      <span className="flex items-center gap-2">
                        {titleCase(l.status).replace(/ (\w)/g, (_, c: string) => ` ${c.toLowerCase()}`)}
                        {l.late && <Badge tone="warn">Late</Badge>}
                      </span>
                    </td>
                    <td className="tabular-nums">{l.inTime ?? '–'}</td>
                    <td className="tabular-nums">{l.outTime ?? '–'}</td>
                    <N>{l.workedMinutes ? formatHours(l.workedMinutes) : '–'}</N>
                    <N>{l.overtimeMinutes ? formatHours(l.overtimeMinutes) : '–'}</N>
                    <N>{formatInr(l.earned)}</N>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

/** A day, a whole month by name, or a span of days. */
function periodLabel({ from, to }: { from: string; to: string }) {
  if (from === to) return dayLabel(from);
  const m = from.slice(0, 7);
  return from.endsWith('-01') && to === monthEnd(m) ? monthLabel(m) : `${dayLabel(from)} – ${dayLabel(to)}`;
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="mt-0.5 font-display text-xl tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-ink-500">{hint}</dd>}
    </div>
  );
}

function AttendanceCells({ a }: { a: PayrollReport['totals']['attendance'] }) {
  return (
    <>
      <N>{a.present}</N>
      <N>{a.halfDays}</N>
      <N>{a.absent}</N>
      <N>{a.paidLeave + a.unpaidLeave}</N>
      <N>{a.late}</N>
      <N>{a.payable}</N>
      <N>{formatHours(a.workedMinutes)}</N>
      <N>{formatHours(a.overtimeMinutes)}</N>
      <N strong>{formatInr(a.earned)}</N>
    </>
  );
}

function SalaryCells({ s }: { s: PayrollReport['totals']['salary'] }) {
  return (
    <>
      <N>{formatInr(s.gross)}</N>
      <N>{formatInr(s.pf)}</N>
      <N>{formatInr(s.esi)}</N>
      <N>{formatInr(s.professionalTax)}</N>
      <N>{formatInr(s.incomeTax)}</N>
      <N>{formatInr(s.advance)}</N>
      <N>{formatInr(s.otherDeductions)}</N>
      <N strong>{formatInr(s.net)}</N>
      <N>{formatInr(s.paid)}</N>
      <N>{formatInr(s.employerCost)}</N>
    </>
  );
}
