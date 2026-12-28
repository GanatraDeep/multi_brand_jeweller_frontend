import {
  formatInr,
  type PayoutMethod,
  type PayrollCompanyMonth,
  type Payslip,
  type PayslipDraft,
  type SlipDetail,
} from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Download, Lock, LockOpen, Plus, Printer, Trash2, Wallet } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatDateTime, titleCase } from '../../lib/format';
import { dayLabel, istToday, monthEnd, monthLabel } from '../../lib/people';
import { useSession } from '../../lib/session';
import { saveBlob } from '../SheetImport';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, Skeleton, Spinner, Toggle } from '../ui';
import { MonthStepper, NumberField, NumberInput } from './fields';
import { PayslipDocument } from './PayslipDocument';

export const PAYOUT_METHODS: PayoutMethod[] = ['BANK_TRANSFER', 'UPI', 'CASH', 'CARD', 'OTHER'];

const lineSum = (lines: SlipDetail['deductions'], ...codes: string[]) =>
  lines.reduce((t, l) => t + (codes.includes(l.code) ? l.amount : 0), 0);

export function SalariesTab({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  const { scope } = useSession();
  const payroll = useQuery({ queryKey: ['payroll', scope, month], queryFn: () => api.payroll.month(month) });
  const excel = useMutation({
    mutationFn: () => api.payroll.monthXlsx(month),
    onSuccess: (b) => saveBlob(b, `payroll-${month}.xlsx`),
  });
  const companies = payroll.data?.companies ?? [];
  const staffed = companies.filter((c) => c.slips.length);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthStepper month={month} onChange={setMonth} />
        <button
          type="button"
          className="btn-secondary"
          onClick={() => excel.mutate()}
          disabled={excel.isPending || !staffed.length}
        >
          {excel.isPending ? <Spinner /> : <Download className="size-4" />} Download Excel
        </button>
      </div>
      <ErrorText error={payroll.error ?? excel.error} />
      {payroll.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        staffed.map((c) => <CompanyPayroll key={c.company.id} data={c} month={month} />)
      )}
      {payroll.data && !staffed.length && (
        <Card>
          <EmptyState
            icon={<Wallet className="size-5" />}
            title="Nobody to pay this month"
            action={
              <Link className="btn-primary" to="/attendance?tab=people">
                Go to employees
              </Link>
            }
          >
            Add employees with their salary, then mark attendance. Salaries appear here as you go.
          </EmptyState>
        </Card>
      )}
    </div>
  );
}

function CompanyPayroll({ data, month }: { data: PayrollCompanyMonth; month: string }) {
  const qc = useQueryClient();
  const { me } = useSession();
  const [open, setOpen] = useState<Payslip | null>(null);
  const [paying, setPaying] = useState<Payslip[] | null>(null);
  const [confirming, setConfirming] = useState<'finalize' | 'reopen' | null>(null);
  const final = !!data.finalizedAt;
  const included = data.slips.filter((s) => !s.draft?.skip);
  const total = (pick: (d: SlipDetail) => number) => included.reduce((t, s) => t + pick(s.detail), 0);
  const unpaid = final ? included.filter((s) => !s.paidOn) : [];
  const warned = included.filter((s) => s.detail.warnings.length);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['payroll'] });
    void qc.invalidateQueries({ queryKey: ['advances'] });
  };
  const change = useMutation({
    mutationFn: (what: 'finalize' | 'reopen') => api.payroll[what](data.company.id, month),
    onSuccess: (_r, what) => {
      refresh();
      setConfirming(null);
      toast.success(what === 'finalize' ? `${monthLabel(month)} finalised` : `${monthLabel(month)} is a draft again`);
    },
  });

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 font-display text-lg">
            {data.company.name}
            <Badge tone={final ? (unpaid.length ? 'warn' : 'good') : 'neutral'}>
              {final ? (unpaid.length ? `${unpaid.length} to pay` : 'All paid') : 'Draft'}
            </Badge>
          </h2>
          <p className="text-xs text-ink-500">
            {final
              ? `Finalised ${formatDateTime(data.finalizedAt!)}${data.finalizedBy ? ` by ${data.finalizedBy}` : ''}`
              : 'Worked out live from attendance until you finalise it.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {final ? (
            <>
              <button type="button" className="btn-ghost" onClick={() => setConfirming('reopen')}>
                <LockOpen className="size-4" /> Reopen
              </button>
              <a
                className="btn-secondary"
                href={`/print/payslips/${month}?company=${data.company.id}`}
                target="_blank"
                rel="noreferrer"
              >
                <Printer className="size-4" /> Print all slips
              </a>
              {unpaid.length > 0 && (
                <button type="button" className="btn-gold" onClick={() => setPaying(unpaid)}>
                  <Wallet className="size-4" /> Mark all paid
                </button>
              )}
            </>
          ) : (
            <button type="button" className="btn-gold" onClick={() => setConfirming('finalize')}>
              <Lock className="size-4" /> Finalise month
            </button>
          )}
        </div>
      </div>

      {!final && !data.configured && (
        <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          PF, ESI and professional tax are off for this company.{' '}
          {me.isSuperAdmin ? (
            <Link className="font-medium underline" to="/payroll?tab=rules">
              Check the payroll rules
            </Link>
          ) : (
            'The owner can switch them on in the payroll rules.'
          )}
        </p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-ink-100 py-3 sm:grid-cols-4">
        <Figure label="Gross pay" value={total((d) => d.gross)} />
        <Figure label="Deductions" value={total((d) => d.totalDeductions)} />
        <Figure label="Net to pay" value={total((d) => d.net)} />
        <Figure label="Cost to company" value={total((d) => d.employerCost)} />
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Employee</th>
              <th className="text-right">Days</th>
              <th className="text-right">Gross</th>
              <th className="text-right">PF, ESI</th>
              <th className="text-right">Tax</th>
              <th className="text-right">Advance</th>
              <th className="text-right">Other</th>
              <th className="text-right">Net pay</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.slips.map((s) => {
              const d = s.detail;
              const pfEsi = lineSum(d.deductions, 'pf', 'esi');
              const tax = lineSum(d.deductions, 'pt', 'tds');
              const advance = lineSum(d.deductions, 'advance');
              return (
                <tr key={s.employeeId} className={s.draft?.skip ? 'opacity-50' : undefined}>
                  <td>
                    <button type="button" className="text-left hover:underline" onClick={() => setOpen(s)}>
                      <span className="block font-medium">{s.employee.name}</span>
                      <span className="block text-[11px] text-ink-500">
                        {[s.employee.code, s.employee.designation].filter(Boolean).join(' · ')}
                      </span>
                    </button>
                  </td>
                  <td className="text-right tabular-nums">{d.days.payable}</td>
                  <Money n={d.gross} />
                  <Money n={pfEsi} />
                  <Money n={tax} />
                  <Money n={advance} />
                  <Money n={d.totalDeductions - pfEsi - tax - advance} />
                  <Money n={d.net} strong />
                  <td>
                    {s.draft?.skip ? (
                      <Badge>Left out</Badge>
                    ) : s.paidOn ? (
                      <Badge tone="good">Paid {dayLabel(s.paidOn).replace(/ \d{4}$/, '')}</Badge>
                    ) : final ? (
                      <Badge tone="warn">To pay</Badge>
                    ) : d.warnings.length ? (
                      <button type="button" onClick={() => setOpen(s)} title={d.warnings.join('\n')}>
                        <Badge tone="warn">
                          <AlertTriangle className="size-3" /> Check
                        </Badge>
                      </button>
                    ) : (
                      <Badge>Ready</Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <SlipDrawer slip={open} company={data} onClose={() => setOpen(null)} onPay={(s) => setPaying([s])} />
      <PayDrawer slips={paying} companyId={data.company.id} onClose={() => setPaying(null)} />
      <Drawer
        open={!!confirming}
        onClose={() => setConfirming(null)}
        title={confirming === 'reopen' ? `Reopen ${monthLabel(month)}` : `Finalise ${monthLabel(month)}`}
        subtitle={data.company.name}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setConfirming(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-gold"
              disabled={change.isPending}
              onClick={() => confirming && change.mutate(confirming)}
            >
              {change.isPending && <Spinner />}
              {confirming === 'reopen' ? 'Reopen month' : 'Finalise month'}
            </button>
          </div>
        }
      >
        {confirming === 'reopen' ? (
          <p className="text-sm">
            The slips are withdrawn and worked out again from attendance. Advance recoveries made through them are
            undone.
          </p>
        ) : (
          <div className="space-y-4 text-sm">
            <p>
              This makes {included.filter((s) => s.detail.gross > 0).length} salary slips worth{' '}
              <strong>{formatInr(total((d) => d.net))}</strong>, recovers advances, and locks the month's attendance.
              Staff can then see their slips. You can reopen it until salaries are marked paid.
            </p>
            {month === istToday().slice(0, 7) && istToday() < monthEnd(month) && (
              <Warn>
                {monthLabel(month)} is not over. Days not marked yet are unpaid, unless you mark them ahead first.
              </Warn>
            )}
            {warned.map((s) => (
              <Warn key={s.employeeId}>
                <strong>{s.employee.name}:</strong> {s.detail.warnings.join('. ')}.
              </Warn>
            ))}
          </div>
        )}
        <ErrorText error={change.error} />
      </Drawer>
    </Card>
  );
}

const Warn = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{children}</p>
);

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs text-ink-500">{label}</p>
      <p className="font-display text-xl tabular-nums">{formatInr(value)}</p>
    </div>
  );
}

function Money({ n, strong }: { n: number; strong?: boolean }) {
  return (
    <td className={`text-right tabular-nums ${strong ? 'font-medium' : ''}`}>
      {Math.abs(n) < 0.005 ? <span className="text-ink-300">0</span> : formatInr(n)}
    </td>
  );
}

const emptyDraft: PayslipDraft = { skip: false, adjustments: [], advanceRecovery: null, incomeTax: null, note: null };

function SlipDrawer({
  slip,
  company,
  onClose,
  onPay,
}: {
  slip: Payslip | null;
  company: PayrollCompanyMonth;
  onClose: () => void;
  onPay: (s: Payslip) => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<PayslipDraft>(emptyDraft);
  // The figures refresh after saving, so read the slip again from the latest data.
  const current = slip && (company.slips.find((s) => s.employeeId === slip.employeeId) ?? slip);
  const key = slip?.employeeId;
  useEffect(() => setForm(slip?.draft ?? emptyDraft), [key]);
  const draft = !!current && !current.id;
  const save = useMutation({
    mutationFn: () => api.payroll.saveDraft(company.company.id, current!.employeeId, current!.month, form),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['payroll'] });
      toast.success('Saved');
    },
  });
  const unpay = useMutation({
    mutationFn: () => api.payroll.pay(company.company.id, [current!.id!], null),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['payroll'] }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const set = (patch: Partial<PayslipDraft>) => setForm((f) => ({ ...f, ...patch }));
  const setLine = (i: number, patch: Partial<PayslipDraft['adjustments'][number]>) =>
    set({ adjustments: form.adjustments.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const addLine = (kind: 'EARNING' | 'DEDUCTION') =>
    set({ adjustments: [...form.adjustments, { kind, label: '', amount: 0 }] });

  return (
    <Drawer
      open={!!current}
      onClose={onClose}
      wide
      title={current?.employee.name}
      subtitle={current && `${monthLabel(current.month)} · net pay ${formatInr(current.detail.net)}`}
      footer={
        current && (
          <div className="flex flex-wrap justify-end gap-2">
            {draft ? (
              <button type="submit" form="slip-draft" className="btn-gold" disabled={save.isPending}>
                {save.isPending && <Spinner />} Save changes
              </button>
            ) : (
              <>
                <a className="btn-secondary" href={`/print/payslip/${current.id}`} target="_blank" rel="noreferrer">
                  <Printer className="size-4" /> Print or PDF
                </a>
                {current.paidOn ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => unpay.mutate()}
                    disabled={unpay.isPending}
                  >
                    Mark unpaid
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-gold"
                    onClick={() => {
                      onClose();
                      onPay(current);
                    }}
                  >
                    <Wallet className="size-4" /> Mark paid
                  </button>
                )}
              </>
            )}
          </div>
        )
      }
    >
      {current && (
        <div className="space-y-5">
          {!current.paidOn && current.detail.warnings.map((w) => <Warn key={w}>{w}.</Warn>)}
          {draft && (
            <form id="slip-draft" onSubmit={submit} className="card space-y-4 p-5">
              <h3 className="text-sm font-semibold">Changes for this month only</h3>
              {form.adjustments.map((a, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <select
                    className="input w-32"
                    aria-label="Add or deduct"
                    value={a.kind}
                    onChange={(e) => setLine(i, { kind: e.target.value as typeof a.kind })}
                  >
                    <option value="EARNING">Add</option>
                    <option value="DEDUCTION">Deduct</option>
                  </select>
                  <input
                    className="input min-w-40 flex-1"
                    aria-label="Reason"
                    placeholder={a.kind === 'EARNING' ? 'Bonus, incentive, arrears' : 'Fine, damage, shortage'}
                    required
                    maxLength={60}
                    value={a.label}
                    onChange={(e) => setLine(i, { label: e.target.value })}
                  />
                  <NumberInput
                    className="w-32"
                    aria-label="Amount in rupees"
                    placeholder="₹"
                    required
                    min={0.01}
                    step={0.01}
                    value={a.amount || null}
                    onChange={(n) => setLine(i, { amount: n ?? 0 })}
                  />
                  <button
                    type="button"
                    className="btn-ghost size-10 p-0"
                    aria-label="Remove line"
                    onClick={() => set({ adjustments: form.adjustments.filter((_, j) => j !== i) })}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" onClick={() => addLine('EARNING')}>
                  <Plus className="size-4" /> Bonus or extra pay
                </button>
                <button type="button" className="btn-secondary" onClick={() => addLine('DEDUCTION')}>
                  <Plus className="size-4" /> Deduction
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField
                  label="Advance to recover (₹)"
                  hint="Empty follows the instalments; 0 skips this month"
                  nullable
                  step={0.01}
                  value={form.advanceRecovery}
                  onChange={(n) => set({ advanceRecovery: n })}
                />
                <NumberField
                  label="Income tax (₹)"
                  hint="Empty works it out from the yearly income"
                  nullable
                  step={0.01}
                  value={form.incomeTax}
                  onChange={(n) => set({ incomeTax: n })}
                />
              </div>
              <Toggle
                checked={form.skip}
                onChange={(skip) => set({ skip })}
                label="Leave out of this month"
                hint="No salary slip is made for this person"
              />
              <ErrorText error={save.error} />
            </form>
          )}
          <div className="card overflow-hidden">
            <PayslipDocument slip={current} />
          </div>
          <ErrorText error={unpay.error} />
        </div>
      )}
    </Drawer>
  );
}

function PayDrawer({ slips, companyId, onClose }: { slips: Payslip[] | null; companyId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [paidOn, setPaidOn] = useState(istToday);
  const [method, setMethod] = useState<PayoutMethod>('BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const total = (slips ?? []).reduce((t, s) => t + s.detail.net, 0);
  const pay = useMutation({
    mutationFn: () =>
      api.payroll.pay(
        companyId,
        slips!.map((s) => s.id!),
        { paidOn, method, reference: reference.trim() || null },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['payroll'] });
      toast.success('Marked paid');
      setReference('');
      onClose();
    },
  });
  return (
    <Drawer
      open={!!slips}
      onClose={onClose}
      title="Mark salary paid"
      subtitle={
        slips && `${slips.length === 1 ? slips[0]!.employee.name : `${slips.length} people`} · ${formatInr(total)}`
      }
      footer={
        <div className="flex justify-end">
          <button type="submit" form="pay-form" className="btn-gold" disabled={pay.isPending}>
            {pay.isPending && <Spinner />} Mark paid
          </button>
        </div>
      }
    >
      <form
        id="pay-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          pay.mutate();
        }}
      >
        <p className="text-sm text-ink-500">This records the payment. It does not send any money.</p>
        <Field label="Paid on">
          <input
            className="input"
            type="date"
            required
            max={istToday()}
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
          />
        </Field>
        <Field label="Paid by">
          <select className="input" value={method} onChange={(e) => setMethod(e.target.value as PayoutMethod)}>
            {PAYOUT_METHODS.map((m) => (
              <option key={m} value={m}>
                {titleCase(m)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Reference (optional)">
          <input
            className="input"
            maxLength={100}
            placeholder="UTR or cheque number"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </Field>
        <ErrorText error={pay.error} />
      </form>
    </Drawer>
  );
}
