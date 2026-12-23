import {
  type AttendanceDay,
  type AttendanceEntry,
  type AttendanceRegister,
  type AttendanceStatus,
  type Employee,
  type EmployeeInput,
  formatInr,
  toNumber,
} from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, ChevronLeft, ChevronRight, Pencil, Plus, UserPlus, Users } from 'lucide-react';
import { type FormEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import {
  Badge,
  Card,
  cx,
  Drawer,
  EmptyState,
  ErrorText,
  Field,
  PageHeader,
  Segmented,
  Skeleton,
  Spinner,
} from '../components/ui';
import { api } from '../lib/api';
import { canManageStaff, formatHours, istToday, monthLabel, shiftMonth, weekday } from '../lib/people';
import { useSession } from '../lib/session';
import { PayTermsFields } from '../components/payroll/PayTermsFields';
import { PunchCard } from '../components/payroll/PunchCard';

const STATUS: Record<AttendanceStatus, { short: string; label: string; cell: string; dot: string }> = {
  PRESENT: { short: 'P', label: 'Present', cell: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  ABSENT: { short: 'A', label: 'Absent', cell: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
  HALF_DAY: { short: '½', label: 'Half day', cell: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  PAID_LEAVE: { short: 'PL', label: 'Paid leave', cell: 'bg-sky-50 text-sky-700', dot: 'bg-sky-500' },
  UNPAID_LEAVE: { short: 'UL', label: 'Unpaid leave', cell: 'bg-orange-50 text-orange-700', dot: 'bg-orange-500' },
  HOLIDAY: { short: 'H', label: 'Holiday', cell: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500' },
  WEEK_OFF: { short: 'WO', label: 'Week off', cell: 'bg-ink-100 text-ink-500', dot: 'bg-ink-400' },
};
const ORDER = Object.keys(STATUS) as AttendanceStatus[];

export function AttendancePage() {
  const { me } = useSession();
  const canManage = canManageStaff(me);
  const [params, setParams] = useSearchParams();
  const month = params.get('month') ?? istToday().slice(0, 7);
  const tab = canManage && params.get('tab') === 'people' ? 'people' : 'register';
  const setParam = (k: string, v: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v) n.set(k, v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );

  return (
    <>
      <PageHeader
        title={canManage ? 'Attendance' : 'My attendance'}
        subtitle={
          canManage
            ? 'Mark each day for every employee. Pay is estimated from payable days and the salary on file.'
            : 'Punch in and out, and see your days this month.'
        }
        actions={
          canManage ? (
            <Segmented
              value={tab}
              onChange={(t) => setParam('tab', t === 'people' ? 'people' : null)}
              options={[
                { value: 'register', label: 'Register' },
                { value: 'people', label: 'Employees' },
              ]}
            />
          ) : undefined
        }
      />
      {tab === 'people' ? (
        <EmployeesTab />
      ) : (
        <>
          <PunchCard />
          <div className="mb-4 flex items-center gap-2">
            <button
              type="button"
              className="btn-secondary size-10 p-0"
              aria-label="Previous month"
              onClick={() => setParam('month', shiftMonth(month, -1))}
            >
              <ChevronLeft className="size-4" />
            </button>
            <p className="min-w-40 text-center font-display text-xl">{monthLabel(month)}</p>
            <button
              type="button"
              className="btn-secondary size-10 p-0"
              aria-label="Next month"
              onClick={() => setParam('month', shiftMonth(month, 1))}
            >
              <ChevronRight className="size-4" />
            </button>
            {month !== istToday().slice(0, 7) && (
              <button type="button" className="btn-ghost h-10 text-sm" onClick={() => setParam('month', null)}>
                This month
              </button>
            )}
          </div>
          {canManage ? <Register month={month} /> : <MyAttendance month={month} />}
        </>
      )}
    </>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-500">
      {ORDER.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span
            className={cx(
              'inline-flex h-5 min-w-5 items-center justify-center rounded px-1 text-[10px] font-semibold',
              STATUS[s].cell,
            )}
          >
            {STATUS[s].short}
          </span>
          {STATUS[s].label}
        </span>
      ))}
    </div>
  );
}

function Register({ month }: { month: string }) {
  const qc = useQueryClient();
  const register = useQuery({
    queryKey: ['attendance', month],
    queryFn: () => api.hr.register({ month }),
    placeholderData: (prev) => prev,
  });
  const [picking, setPicking] = useState<{ employeeId: string; companyId: string; date: string } | null>(null);
  const mark = useMutation({
    mutationFn: async (byCompany: Map<string, AttendanceEntry[]>) => {
      for (const [companyId, entries] of byCompany) if (entries.length) await api.hr.mark(companyId, entries);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['attendance'] }),
  });
  const punch = useMutation({
    mutationFn: (e: { employeeId: string; companyId: string }) => api.hr.punchFor(e.companyId, e.employeeId),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ['attendance'] });
      toast.success(r.punchedIn ? 'Punched in' : 'Punched out');
      setPicking(null);
    },
  });
  const data = register.data;
  const today = istToday();

  const markOne = (employeeId: string, companyId: string, entry: Omit<AttendanceEntry, 'employeeId'>) => {
    mark.mutate(new Map([[companyId, [{ employeeId, ...entry }]]]));
    setPicking(null);
  };

  /** Fills every unmarked day that matches `pick` for every employee, grouped by company. */
  const fill = (pick: (date: string) => boolean, status: AttendanceStatus, label: string) => {
    if (!data) return;
    const byCompany = new Map<string, AttendanceEntry[]>();
    let n = 0;
    for (const e of data.employees)
      for (const d of data.days)
        if (pick(d) && !e.records[d]) {
          byCompany.set(e.company.id, [...(byCompany.get(e.company.id) ?? []), { employeeId: e.id, date: d, status }]);
          n++;
        }
    if (!n) return toast.info('Nothing left to mark');
    mark.mutate(byCompany, { onSuccess: () => toast.success(`${label}: ${n} day${n === 1 ? '' : 's'} marked`) });
  };

  if (!data) return <Skeleton className="h-96 w-full" />;
  if (!data.employees.length)
    return (
      <Card>
        <EmptyState icon={<Users className="size-5" />} title="No employees yet">
          Add your team under Employees, then mark their days here.
        </EmptyState>
      </Card>
    );

  const hasToday = data.days.includes(today);
  const showPay = data.employees.some((e) => e.summary.estimatedPay !== undefined);
  const totalPay = data.employees.reduce((s, e) => s + (e.summary.estimatedPay ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {hasToday && (
          <button
            type="button"
            className="btn-gold"
            disabled={mark.isPending}
            onClick={() => fill((d) => d === today, 'PRESENT', 'Today')}
          >
            <CalendarCheck className="size-4" /> Mark everyone unmarked present today
          </button>
        )}
        <button
          type="button"
          className="btn-secondary"
          disabled={mark.isPending}
          onClick={() => fill((d) => weekday(d) === 0, 'WEEK_OFF', 'Sundays')}
        >
          Mark Sundays as week off
        </button>
        {mark.isPending && <Spinner className="text-ink-400" />}
        {showPay && (
          <p className="text-sm text-ink-500 sm:ml-auto">
            Estimated payroll <span className="font-display text-lg text-ink-950">{formatInr(totalPay)}</span>
          </p>
        )}
      </div>
      <ErrorText error={mark.error ?? punch.error} />

      <div className="card overflow-x-auto p-0 sm:p-0">
        <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-[11px] text-ink-500">
              <th className="sticky left-0 z-20 min-w-48 border-b border-ink-100 bg-white px-4 py-2 text-left font-medium">
                Employee
              </th>
              {data.days.map((d) => (
                <th
                  key={d}
                  className={cx(
                    'w-9 border-b border-ink-100 px-0 py-2 text-center font-medium',
                    weekday(d) === 0 && 'bg-ink-50',
                    d === today && 'bg-gold-50 text-gold-800',
                  )}
                >
                  <span className="block text-[10px] uppercase">{'SMTWTFS'[weekday(d)]}</span>
                  {Number(d.slice(8))}
                </th>
              ))}
              <th className="border-b border-l border-ink-100 px-3 py-2 text-right font-medium">P</th>
              <th className="border-b border-ink-100 px-3 py-2 text-right font-medium">A</th>
              <th className="border-b border-ink-100 px-3 py-2 text-right font-medium">Leave</th>
              <th className="border-b border-ink-100 px-3 py-2 text-right font-medium">Payable</th>
              <th className="border-b border-ink-100 px-3 py-2 text-right font-medium">Hours</th>
              <th className="border-b border-ink-100 px-3 py-2 text-right font-medium">Overtime</th>
              {showPay && <th className="border-b border-ink-100 px-4 py-2 text-right font-medium">Est. pay</th>}
            </tr>
          </thead>
          <tbody>
            {data.employees.map((e) => (
              <tr key={e.id}>
                <td className="sticky left-0 z-10 border-b border-ink-100 bg-white px-4 py-2">
                  <p className="font-medium text-ink-900">{e.name}</p>
                  <p className="text-[11px] text-ink-500">
                    {[e.code, e.department, e.company.name].filter(Boolean).join(' · ')}
                  </p>
                </td>
                {data.days.map((d) => {
                  const r = e.records[d];
                  const open = picking?.employeeId === e.id && picking.date === d;
                  return (
                    <td
                      key={d}
                      className={cx(
                        'relative border-b border-ink-100 p-0.5 text-center',
                        weekday(d) === 0 && 'bg-ink-50/60',
                        d === today && 'bg-gold-50/60',
                      )}
                    >
                      <button
                        type="button"
                        aria-label={`${e.name}, ${d}: ${r ? STATUS[r.status].label : 'not marked'}`}
                        title={
                          r
                            ? [STATUS[r.status].label, r.inTime && `${r.inTime}–${r.outTime ?? ''}`, r.note]
                                .filter(Boolean)
                                .join(' · ')
                            : 'Not marked'
                        }
                        onClick={() => setPicking(open ? null : { employeeId: e.id, companyId: e.company.id, date: d })}
                        className={cx(
                          'flex h-8 w-8 items-center justify-center rounded-md text-[11px] font-semibold transition hover:ring-2 hover:ring-gold-300',
                          r ? STATUS[r.status].cell : 'text-ink-300',
                          open && 'ring-2 ring-ink-900',
                        )}
                      >
                        {r ? STATUS[r.status].short : '·'}
                      </button>
                      {open && (
                        <DayPicker
                          name={e.name}
                          date={d}
                          current={r}
                          onPick={(entry) => markOne(e.id, e.company.id, { date: d, ...entry })}
                          onPunch={
                            d === today ? () => punch.mutate({ employeeId: e.id, companyId: e.company.id }) : undefined
                          }
                          onClose={() => setPicking(null)}
                        />
                      )}
                    </td>
                  );
                })}
                <td className="border-b border-l border-ink-100 px-3 text-right tabular-nums">{e.summary.PRESENT}</td>
                <td className="border-b border-ink-100 px-3 text-right tabular-nums">{e.summary.ABSENT}</td>
                <td className="border-b border-ink-100 px-3 text-right tabular-nums">
                  {e.summary.PAID_LEAVE + e.summary.UNPAID_LEAVE}
                </td>
                <td className="border-b border-ink-100 px-3 text-right font-medium tabular-nums">
                  {e.summary.payableDays}
                </td>
                <td className="border-b border-ink-100 px-3 text-right whitespace-nowrap tabular-nums">
                  {formatHours(e.summary.workedMinutes)}
                </td>
                <td className="border-b border-ink-100 px-3 text-right whitespace-nowrap tabular-nums">
                  {formatHours(e.summary.overtimeMinutes)}
                </td>
                {showPay && (
                  <td className="border-b border-ink-100 px-4 text-right font-medium tabular-nums">
                    {formatInr(e.summary.estimatedPay ?? 0)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Legend />
      <p className="text-xs text-ink-500">
        Estimated pay follows the payroll rules: days and hours worked, overtime, allowances, PF and tax. Advances are
        taken off under Payroll.
      </p>
    </div>
  );
}

function DayPicker({
  name,
  date,
  current,
  onPick,
  onPunch,
  onClose,
}: {
  name: string;
  date: string;
  current?: AttendanceDay;
  /** Today only: punch this person in or out at the current time. */
  onPunch?: () => void;
  onPick: (entry: {
    status: AttendanceStatus | null;
    inTime?: string | null;
    outTime?: string | null;
    note?: string | null;
    overtimeMinutes?: number | null;
  }) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Placed against the window: inside the scrolling table it would be cut off.
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    const cell = ref.current!.parentElement!.getBoundingClientRect();
    const fit = (at: number, size: number, room: number) => Math.max(8, Math.min(at, room - size - 8));
    setPlace({
      top: fit(cell.bottom + 4, box.height, window.innerHeight),
      left: fit(cell.left + cell.width / 2 - box.width / 2, box.width, window.innerWidth),
    });
  }, []);
  const [inTime, setIn] = useState(current?.inTime ?? '');
  const [outTime, setOut] = useState(current?.outTime ?? '');
  const [overtime, setOvertime] = useState(
    current?.overtimeMinutes == null ? '' : String(Math.round((current.overtimeMinutes / 60) * 100) / 100),
  );
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onClose();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', onClose, true);
    return () => {
      window.removeEventListener('scroll', onClose, true);
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [onClose]);
  const times = {
    inTime: inTime || null,
    outTime: outTime || null,
    note: current?.note ?? null,
    overtimeMinutes: overtime === '' ? null : Math.round(Number(overtime) * 60),
  };
  return (
    <div
      ref={ref}
      style={place ?? { visibility: 'hidden' }}
      className="fixed z-40 w-60 rounded-2xl border border-ink-200 bg-white p-3 text-left shadow-pop"
    >
      <p className="text-xs font-medium text-ink-900">{name}</p>
      <p className="mb-2 text-[11px] text-ink-500">
        {new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        })}
      </p>
      <div className="grid grid-cols-2 gap-1">
        {ORDER.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onPick({ status: s, ...times })}
            className={cx(
              'flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium hover:bg-ink-50',
              current?.status === s && 'bg-ink-100',
            )}
          >
            <span className={cx('size-2 rounded-full', STATUS[s].dot)} />
            {STATUS[s].label}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-ink-100 pt-2">
        <label className="text-[11px] text-ink-500">
          In
          <input
            className="input mt-0.5 h-8 px-2 text-xs"
            type="time"
            value={inTime}
            onChange={(e) => setIn(e.target.value)}
          />
        </label>
        <label className="text-[11px] text-ink-500">
          Out
          <input
            className="input mt-0.5 h-8 px-2 text-xs"
            type="time"
            value={outTime}
            onChange={(e) => setOut(e.target.value)}
          />
        </label>
        <label className="col-span-2 text-[11px] text-ink-500">
          Overtime hours
          <input
            className="input mt-0.5 h-8 px-2 text-xs"
            type="number"
            min="0"
            max="24"
            step="0.25"
            placeholder="From the times"
            value={overtime}
            onChange={(e) => setOvertime(e.target.value)}
          />
        </label>
      </div>
      {onPunch && (
        <button type="button" className="btn-secondary mt-2 h-8 w-full text-xs" onClick={onPunch}>
          Punch in or out now
        </button>
      )}
      <div className="mt-2 flex justify-between">
        {current ? (
          <button
            type="button"
            className="text-xs text-red-700 hover:underline"
            onClick={() => onPick({ status: null })}
          >
            Clear day
          </button>
        ) : (
          <span />
        )}
        {current && (
          <button
            type="button"
            className="text-xs font-medium text-ink-900 hover:underline"
            onClick={() => onPick({ status: current.status, ...times })}
          >
            Save changes
          </button>
        )}
      </div>
    </div>
  );
}

function MyAttendance({ month }: { month: string }) {
  const mine = useQuery({
    queryKey: ['attendance', 'me', month],
    queryFn: () => api.hr.myAttendance(month),
    retry: false,
  });
  if (mine.isPending) return <Skeleton className="h-72 w-full" />;
  if (!mine.data)
    return (
      <Card>
        <EmptyState icon={<CalendarCheck className="size-5" />} title="No attendance to show">
          Your login isn't linked to an employee record yet. Ask the owner to link it under Attendance, Employees.
        </EmptyState>
      </Card>
    );
  return <MyMonth data={mine.data} />;
}

function MyMonth({ data }: { data: AttendanceRegister }) {
  const e = data.employees[0];
  const first = weekday(data.days[0]);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
      <Card>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-ink-500">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={d}>{d}</span>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <span key={`pad${i}`} />
          ))}
          {data.days.map((d) => {
            const r = e.records[d];
            return (
              <div
                key={d}
                className={cx('rounded-xl p-2 text-left', r ? STATUS[r.status].cell : 'bg-ivory text-ink-400')}
              >
                <p className="text-xs font-semibold">{Number(d.slice(8))}</p>
                <p className="mt-1 truncate text-[10px]">{r ? STATUS[r.status].label : '—'}</p>
                {r?.inTime && (
                  <p className="text-[10px] opacity-80">
                    {r.inTime}
                    {r.outTime && `–${r.outTime}`}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="This month">
        <dl className="space-y-1.5 text-sm">
          {ORDER.map((s) => (
            <div key={s} className="flex justify-between">
              <dt className="flex items-center gap-2 text-ink-600">
                <span className={cx('size-2 rounded-full', STATUS[s].dot)} />
                {STATUS[s].label}
              </dt>
              <dd className="tabular-nums">{e.summary[s]}</dd>
            </div>
          ))}
          <div className="flex justify-between border-t border-ink-100 pt-2 font-medium">
            <dt>Payable days</dt>
            <dd>{e.summary.payableDays}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Hours worked</dt>
            <dd className="tabular-nums">{formatHours(e.summary.workedMinutes)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Overtime</dt>
            <dd className="tabular-nums">{formatHours(e.summary.overtimeMinutes)}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}

const payRate = (e: Employee) =>
  e.payProfile.basis === 'HOURLY'
    ? `${formatInr(e.payProfile.hourlyRate)} / hour`
    : e.payProfile.basis === 'DAILY'
      ? `${formatInr(e.payProfile.dailyRate)} / day`
      : `${formatInr(e.monthlySalary)} / month`;

const blank = (companyId: string): EmployeeInput => ({
  companyId,
  name: '',
  monthlySalary: 0,
  allowances: 0,
  deductions: 0,
  status: 'ACTIVE',
});

function EmployeesTab() {
  const employees = useQuery({ queryKey: ['employees'], queryFn: api.hr.employees });
  const [editing, setEditing] = useState<Employee | 'new' | null>(null);
  const list = employees.data ?? [];
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
          <UserPlus className="size-4" /> Add employee
        </button>
      </div>
      <Card className="p-0 sm:p-0">
        {employees.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : !list.length ? (
          <EmptyState
            icon={<Users className="size-5" />}
            title="No employees yet"
            action={
              <button type="button" className="btn-primary" onClick={() => setEditing('new')}>
                <Plus className="size-4" /> Add the first one
              </button>
            }
          >
            Employees don't need a login. Link one to a team member so they can see their own attendance.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Company</th>
                  <th className="hidden md:table-cell">Department</th>
                  <th className="hidden md:table-cell">Reports to</th>
                  <th className="text-right">Pay</th>
                  <th>Login</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} className={e.status === 'INACTIVE' ? 'opacity-50' : undefined}>
                    <td>
                      <p className="font-medium">{e.name}</p>
                      <p className="font-mono text-[11px] text-ink-400">
                        {e.code}
                        {e.designation ? ` · ${e.designation}` : ''}
                      </p>
                    </td>
                    <td className="text-ink-600">{e.company.name}</td>
                    <td className="hidden text-ink-600 md:table-cell">{e.department ?? '—'}</td>
                    <td className="hidden text-ink-600 md:table-cell">{e.manager?.name ?? '—'}</td>
                    <td className="text-right whitespace-nowrap tabular-nums">{payRate(e)}</td>
                    <td>
                      {e.user ? <Badge tone="good">{e.user.email}</Badge> : <span className="text-ink-400">—</span>}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-ghost size-8 p-0"
                        aria-label={`Edit ${e.name}`}
                        onClick={() => setEditing(e)}
                      >
                        <Pencil className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <EmployeeDrawer employee={editing} employees={list} onClose={() => setEditing(null)} />
    </div>
  );
}

function EmployeeDrawer({
  employee,
  employees,
  onClose,
}: {
  employee: Employee | 'new' | null;
  employees: Employee[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { companies } = useSession();
  const users = useQuery({ queryKey: ['users'], queryFn: api.users.list, enabled: !!employee });
  const [form, setForm] = useState<EmployeeInput>(blank(companies[0]?.id ?? ''));
  useEffect(() => {
    if (employee === 'new') setForm(blank(companies[0]?.id ?? ''));
    else if (employee)
      setForm({
        companyId: employee.companyId,
        code: employee.code,
        name: employee.name,
        userId: employee.userId,
        department: employee.department,
        designation: employee.designation,
        managerId: employee.managerId,
        phone: employee.phone,
        email: employee.email,
        joinedOn: employee.joinedOn?.slice(0, 10) ?? null,
        monthlySalary: toNumber(employee.monthlySalary),
        allowances: toNumber(employee.allowances),
        deductions: toNumber(employee.deductions),
        bankDetails: employee.bankDetails,
        payProfile: employee.payProfile,
        status: employee.status,
      });
  }, [employee, companies]);
  const set = <K extends keyof EmployeeInput>(k: K, v: EmployeeInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k: keyof EmployeeInput) => ({
    value: (form[k] as string | null | undefined) ?? '',
    onChange: (e: { target: { value: string } }) => set(k, (e.target.value || null) as never),
  });
  const departments = useMemo(
    () => [...new Set(employees.map((e) => e.department).filter(Boolean))] as string[],
    [employees],
  );

  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, code: form.code || undefined };
      return employee === 'new' || !employee ? api.hr.createEmployee(body) : api.hr.updateEmployee(employee.id, body);
    },
    onSuccess: (e) => {
      void qc.invalidateQueries({ queryKey: ['employees'] });
      void qc.invalidateQueries({ queryKey: ['attendance'] });
      void qc.invalidateQueries({ queryKey: ['payroll'] });
      toast.success(`${e.name} saved as ${e.code}`);
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Drawer
      open={!!employee}
      onClose={onClose}
      title={employee && employee !== 'new' ? `Edit ${employee.name}` : 'Add employee'}
      subtitle="Salary details are only visible to people allowed to manage staff."
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="employee-form" className="btn-gold" disabled={save.isPending}>
            {save.isPending ? <Spinner /> : null} Save employee
          </button>
        </div>
      }
    >
      <form id="employee-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2">
          <input className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="Company">
          <select className="input" value={form.companyId} onChange={(e) => set('companyId', e.target.value)}>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Employee code" hint="Empty: next EMP number">
          <input className="input font-mono uppercase" {...text('code')} />
        </Field>
        <Field label="Department">
          <input className="input" list="departments" placeholder="Sales, Packing, Accounts…" {...text('department')} />
          <datalist id="departments">
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
        <Field label="Designation">
          <input className="input" {...text('designation')} />
        </Field>
        <Field label="Reports to">
          <select
            className="input"
            value={form.managerId ?? ''}
            onChange={(e) => set('managerId', e.target.value || null)}
          >
            <option value="">No one</option>
            {employees
              .filter((e) => employee === 'new' || e.id !== employee?.id)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Joined on">
          <input className="input" type="date" {...text('joinedOn')} />
        </Field>
        <Field label="Phone">
          <input className="input" {...text('phone')} />
        </Field>
        <Field label="Email">
          <input className="input" type="email" {...text('email')} />
        </Field>
        <Field label="Status">
          <select
            className="input"
            value={form.status}
            onChange={(e) => set('status', e.target.value as 'ACTIVE' | 'INACTIVE')}
          >
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Left / inactive</option>
          </select>
        </Field>
        <Field label="Bank details" className="sm:col-span-2">
          <input className="input" placeholder="Account number, IFSC or UPI id" {...text('bankDetails')} />
        </Field>
        <Field
          label="Login"
          className="sm:col-span-2"
          hint="Linking a team member lets them punch in, and see their own attendance and salary slips"
        >
          <select className="input" value={form.userId ?? ''} onChange={(e) => set('userId', e.target.value || null)}>
            <option value="">No login</option>
            {(users.data ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
        </Field>
        <PayTermsFields form={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} />
        <div className="sm:col-span-2">
          <ErrorText error={save.error} />
        </div>
      </form>
    </Drawer>
  );
}
