import { type AdvanceKind, formatInr, type PayoutMethod, type SalaryAdvance } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HandCoins, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { titleCase } from '../../lib/format';
import { dayLabel, istToday, monthLabel } from '../../lib/people';
import { useSession } from '../../lib/session';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, Segmented, Skeleton, Spinner } from '../ui';
import { NumberField } from './fields';
import { PAYOUT_METHODS } from './SalariesTab';

const KIND: Record<AdvanceKind, { label: string; hint: string }> = {
  ADVANCE: { label: 'Advance', hint: 'Salary paid early' },
  LOAN: { label: 'Loan', hint: 'Paid back over several months' },
  DUE: { label: 'Due', hint: 'Owed without money paid out: goods taken, damage, a shortage' },
};

export function AdvancesTab() {
  const { scope } = useSession();
  const advances = useQuery({ queryKey: ['advances', scope], queryFn: api.payroll.advances });
  const [show, setShow] = useState<'open' | 'all'>('open');
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const all = advances.data ?? [];
  const list = show === 'open' ? all.filter((a) => a.balance > 0) : all;
  const owed = all.reduce((t, a) => t + a.balance, 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          value={show}
          onChange={setShow}
          options={[
            { value: 'open', label: 'Still due' },
            { value: 'all', label: 'All' },
          ]}
        />
        <p className="text-sm text-ink-500">
          Staff owe <span className="font-display text-lg text-ink-950">{formatInr(owed)}</span>
        </p>
        <button type="button" className="btn-gold sm:ml-auto" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Add advance or due
        </button>
      </div>
      <ErrorText error={advances.error} />
      <Card>
        {advances.isPending ? (
          <Skeleton className="h-40" />
        ) : !list.length ? (
          <EmptyState icon={<HandCoins className="size-5" />} title={all.length ? 'Nothing due' : 'No advances yet'}>
            Record an advance, a loan or a due here and it is taken from salary in the instalments you choose.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Per month</th>
                  <th className="text-right">Recovered</th>
                  <th className="text-right">Still due</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <button type="button" className="text-left hover:underline" onClick={() => setOpenId(a.id)}>
                        <span className="block font-medium">{a.employee.name}</span>
                        <span className="block text-[11px] text-ink-500">
                          {[a.employee.code, a.employee.company.name, a.note].filter(Boolean).join(' · ')}
                        </span>
                      </button>
                    </td>
                    <td>{KIND[a.kind].label}</td>
                    <td className="whitespace-nowrap">{dayLabel(a.date)}</td>
                    <td className="text-right tabular-nums">{formatInr(a.amount)}</td>
                    <td className="text-right tabular-nums">
                      {a.instalment ? formatInr(a.instalment) : 'All at once'}
                    </td>
                    <td className="text-right tabular-nums">{formatInr(a.recovered)}</td>
                    <td className="text-right font-medium tabular-nums">
                      {a.balance > 0 ? formatInr(a.balance) : <Badge tone="good">Cleared</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <AddDrawer open={adding} onClose={() => setAdding(false)} />
      <AdvanceDrawer advance={all.find((a) => a.id === openId) ?? null} onClose={() => setOpenId(null)} />
    </div>
  );
}

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['advances'] });
    void qc.invalidateQueries({ queryKey: ['payroll'] });
  };
}

function AddDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const refresh = useRefresh();
  const { scope } = useSession();
  const employees = useQuery({ queryKey: ['employees', scope], queryFn: api.hr.employees, enabled: open });
  const blank = () => ({
    employeeId: '',
    kind: 'ADVANCE' as AdvanceKind,
    date: istToday(),
    amount: 0,
    instalment: null as number | null,
    startMonth: istToday().slice(0, 7),
    method: 'CASH' as PayoutMethod,
    note: '',
  });
  const [form, setForm] = useState(blank);
  useEffect(() => setForm(blank()), [open]);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const active = (employees.data ?? []).filter((e) => e.status === 'ACTIVE');
  const save = useMutation({
    mutationFn: () => {
      const companyId = active.find((e) => e.id === form.employeeId)!.companyId;
      return api.payroll.createAdvance(companyId, {
        ...form,
        method: form.kind === 'DUE' ? null : form.method,
        note: form.note.trim() || null,
      });
    },
    onSuccess: () => {
      refresh();
      toast.success('Saved');
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add advance or due"
      footer={
        <div className="flex justify-end">
          <button type="submit" form="advance-form" className="btn-gold" disabled={save.isPending}>
            {save.isPending && <Spinner />} Save
          </button>
        </div>
      }
    >
      <form id="advance-form" className="space-y-4" onSubmit={submit}>
        <Field label="Employee">
          <select
            className="input"
            required
            value={form.employeeId}
            onChange={(e) => set({ employeeId: e.target.value })}
          >
            <option value="">Choose…</option>
            {active.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} ({e.code}, {e.company.name})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Type" hint={KIND[form.kind].hint}>
          <select className="input" value={form.kind} onChange={(e) => set({ kind: e.target.value as AdvanceKind })}>
            {(Object.keys(KIND) as AdvanceKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND[k].label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Amount (₹)"
            required
            min={0.01}
            step={0.01}
            value={form.amount || null}
            onChange={(n) => set({ amount: n ?? 0 })}
          />
          <Field label="Date">
            <input
              className="input"
              type="date"
              required
              value={form.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </Field>
          <NumberField
            label="Recover per month (₹)"
            hint="Empty takes it all from the next salary"
            nullable
            min={0.01}
            step={0.01}
            value={form.instalment}
            onChange={(n) => set({ instalment: n })}
          />
          <Field label="Start from salary of">
            <input
              className="input"
              type="month"
              required
              value={form.startMonth}
              onChange={(e) => set({ startMonth: e.target.value })}
            />
          </Field>
          {form.kind !== 'DUE' && (
            <Field label="Paid by">
              <select
                className="input"
                value={form.method}
                onChange={(e) => set({ method: e.target.value as PayoutMethod })}
              >
                {PAYOUT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {titleCase(m)}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <Field label="Note (optional)">
          <input className="input" maxLength={300} value={form.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <ErrorText error={save.error} />
      </form>
    </Drawer>
  );
}

function AdvanceDrawer({ advance, onClose }: { advance: SalaryAdvance | null; onClose: () => void }) {
  const refresh = useRefresh();
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(istToday);
  const [plan, setPlan] = useState<{ instalment: number | null; startMonth: string }>({
    instalment: null,
    startMonth: '',
  });
  useEffect(() => {
    setAmount(null);
    if (advance) setPlan({ instalment: advance.instalment, startMonth: advance.startMonth });
  }, [advance?.id]);
  const companyId = advance?.employee.company.id ?? '';
  const done = (text: string) => () => {
    refresh();
    toast.success(text);
  };
  const repay = useMutation({
    mutationFn: () => api.payroll.repayAdvance(companyId, advance!.id, { amount: amount!, date, note: 'Paid back' }),
    onSuccess: () => {
      done('Repayment saved')();
      setAmount(null);
    },
  });
  const update = useMutation({
    mutationFn: () => api.payroll.updateAdvance(companyId, advance!.id, plan),
    onSuccess: done('Plan saved'),
  });
  const remove = useMutation({
    mutationFn: () => api.payroll.removeAdvance(companyId, advance!.id),
    onSuccess: () => {
      done('Deleted')();
      onClose();
    },
  });
  return (
    <Drawer
      open={!!advance}
      onClose={onClose}
      title={advance?.employee.name}
      subtitle={advance && `${KIND[advance.kind].label} of ${formatInr(advance.amount)} on ${dayLabel(advance.date)}`}
    >
      {advance && (
        <div className="space-y-5">
          {advance.note && <p className="text-sm">{advance.note}</p>}
          <Card title={advance.balance > 0 ? `${formatInr(advance.balance)} still due` : 'Cleared'}>
            {advance.recoveries.length ? (
              <ul className="divide-y divide-ink-100 text-sm">
                {advance.recoveries.map((r) => (
                  <li key={r.id} className="flex justify-between gap-4 py-2">
                    <span>
                      {r.throughSalary ? 'From salary' : 'Paid back directly'}
                      <span className="block text-xs text-ink-500">{dayLabel(r.date)}</span>
                    </span>
                    <span className="tabular-nums">{formatInr(r.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">
                Nothing recovered yet. Starts with the salary of {monthLabel(advance.startMonth)}.
              </p>
            )}
          </Card>
          {advance.balance > 0 && (
            <>
              <Card title="Recovery plan">
                <form
                  className="grid items-end gap-4 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    update.mutate();
                  }}
                >
                  <NumberField
                    label="Per month (₹)"
                    hint="Empty takes it all at once"
                    nullable
                    min={0.01}
                    step={0.01}
                    value={plan.instalment}
                    onChange={(n) => setPlan((p) => ({ ...p, instalment: n }))}
                  />
                  <Field label="Start from salary of" hint="Move it later to pause">
                    <input
                      className="input"
                      type="month"
                      required
                      value={plan.startMonth}
                      onChange={(e) => setPlan((p) => ({ ...p, startMonth: e.target.value }))}
                    />
                  </Field>
                  <button type="submit" className="btn-secondary sm:col-span-2" disabled={update.isPending}>
                    Save plan
                  </button>
                </form>
                <ErrorText error={update.error} />
              </Card>
              <Card title="Paid back directly">
                <form
                  className="grid items-end gap-4 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    repay.mutate();
                  }}
                >
                  <NumberField
                    label="Amount (₹)"
                    required
                    nullable
                    min={0.01}
                    max={advance.balance}
                    step={0.01}
                    value={amount}
                    onChange={setAmount}
                  />
                  <Field label="Date">
                    <input
                      className="input"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </Field>
                  <button type="submit" className="btn-secondary sm:col-span-2" disabled={repay.isPending}>
                    Save repayment
                  </button>
                </form>
                <ErrorText error={repay.error} />
              </Card>
            </>
          )}
          {!advance.recoveries.length && (
            <button type="button" className="btn-danger" onClick={() => remove.mutate()} disabled={remove.isPending}>
              <Trash2 className="size-4" /> Delete, added by mistake
            </button>
          )}
          <ErrorText error={remove.error} />
        </div>
      )}
    </Drawer>
  );
}
