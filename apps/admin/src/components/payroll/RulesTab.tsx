import type { PayrollSettings, PayrollSettingsView } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { Card, ErrorText, Field, Skeleton, Spinner, Toggle } from '../ui';
import { NumberField, NumberInput } from './fields';

/** Every payroll rate and rule, per company. Owner only. */
export function RulesTab() {
  const { scope } = useSession();
  const view = useQuery({ queryKey: ['payroll-settings', scope], queryFn: api.payroll.settings });
  const [companyId, setCompanyId] = useState('');
  if (!view.data) return view.error ? <ErrorText error={view.error} /> : <Skeleton className="h-96 w-full" />;
  const { companies } = view.data;
  const current = companies.find((c) => c.company.id === companyId) ?? companies[0];
  if (!current) return null;
  return (
    <div className="space-y-5">
      {companies.length > 1 && (
        <Field label="Company" className="max-w-xs">
          <select className="input" value={current.company.id} onChange={(e) => setCompanyId(e.target.value)}>
            {companies.map((c) => (
              <option key={c.company.id} value={c.company.id}>
                {c.company.name}
                {c.configured ? '' : ' (not set up)'}
              </option>
            ))}
          </select>
        </Field>
      )}
      <RulesForm key={current.company.id} current={current} view={view.data} />
    </div>
  );
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function Section({ title, about, children }: { title: string; about?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <h2 className="font-display text-lg">{title}</h2>
      {about && <p className="mt-0.5 max-w-2xl text-sm text-ink-500">{about}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </Card>
  );
}
const Grid = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
);
function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="btn-ghost size-10 shrink-0 p-0" aria-label={label} onClick={onClick}>
      <Trash2 className="size-4" />
    </button>
  );
}

function RulesForm({
  current,
  view,
}: {
  current: PayrollSettingsView['companies'][number];
  view: PayrollSettingsView;
}) {
  const qc = useQueryClient();
  const [s, setS] = useState<PayrollSettings>(current.settings);
  const [everywhere, setEverywhere] = useState(false);
  useEffect(() => setS(current.settings), [current.settings]);
  const set = (patch: Partial<PayrollSettings>) => setS((v) => ({ ...v, ...patch }));
  /** Change one key inside a group such as `pf`. */
  const inside =
    <K extends 'overtime' | 'late' | 'pf' | 'esi' | 'professionalTax' | 'incomeTax' | 'slip'>(k: K) =>
    (patch: Partial<PayrollSettings[K]>) =>
      setS((v) => ({ ...v, [k]: { ...v[k], ...patch } }));
  const [overtime, late, pf, esi, pt, tax, slip] = [
    inside('overtime'),
    inside('late'),
    inside('pf'),
    inside('esi'),
    inside('professionalTax'),
    inside('incomeTax'),
    inside('slip'),
  ];
  const split = s.salarySplit.reduce((t, p) => t + p.percent, 0);
  const splitOk = Math.abs(split - 100) < 0.01;
  const save = useMutation({
    mutationFn: () =>
      api.payroll.saveSettings(everywhere ? view.companies.map((c) => c.company.id) : [current.company.id], s),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['payroll-settings'] });
      void qc.invalidateQueries({ queryKey: ['payroll'] });
      void qc.invalidateQueries({ queryKey: ['attendance'] });
      toast.success('Payroll rules saved');
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Section title="Working day">
        <Grid>
          <Field label="Shift starts">
            <input
              className="input"
              type="time"
              required
              value={s.shiftStart}
              onChange={(e) => set({ shiftStart: e.target.value })}
            />
          </Field>
          <NumberField
            label="Hours in a full day"
            hint="After the break"
            min={1}
            max={24}
            value={s.hoursPerDay}
            onChange={(n) => set({ hoursPerDay: n ?? 0 })}
          />
          <NumberField
            label="Unpaid break (minutes)"
            hint="Taken off days longer than 5 hours"
            max={240}
            step={1}
            value={s.breakMinutes}
            onChange={(n) => set({ breakMinutes: n ?? 0 })}
          />
          <NumberField
            label="Half day below (hours)"
            hint="For days punched in and out"
            max={24}
            value={s.halfDayBelowHours}
            onChange={(n) => set({ halfDayBelowHours: n ?? 0 })}
          />
          <Field label="Pay for one day">
            <select
              className="input"
              value={s.dayBasis}
              onChange={(e) => set({ dayBasis: e.target.value as PayrollSettings['dayBasis'] })}
            >
              <option value="CALENDAR">Salary ÷ all days in the month</option>
              <option value="WORKING_DAYS">Salary ÷ working days only</option>
            </select>
          </Field>
        </Grid>
        <Toggle
          checked={s.selfPunch}
          onChange={(selfPunch) => set({ selfPunch })}
          label="Staff can punch in and out from their own login"
          hint="When off, only the office can punch or mark them"
        />
        <Toggle
          checked={s.paidHolidays}
          onChange={(paidHolidays) => set({ paidHolidays })}
          label="Pay daily and hourly staff for holidays"
        />
        <Toggle
          checked={s.paidWeekOffs}
          onChange={(paidWeekOffs) => set({ paidWeekOffs })}
          label="Pay daily and hourly staff for week offs"
        />
      </Section>

      <Section title="Overtime" about="The law asks for at least twice the normal rate.">
        <Toggle checked={s.overtime.enabled} onChange={(enabled) => overtime({ enabled })} label="Pay overtime" />
        {s.overtime.enabled && (
          <Grid>
            <NumberField
              label="Times the normal rate"
              max={10}
              value={s.overtime.multiplier}
              onChange={(n) => overtime({ multiplier: n ?? 0 })}
            />
            <NumberField
              label="Ignore below (minutes)"
              max={240}
              step={1}
              value={s.overtime.minimumMinutes}
              onChange={(n) => overtime({ minimumMinutes: n ?? 0 })}
            />
            <NumberField
              label="Count in blocks of (minutes)"
              hint="Rounded down"
              min={1}
              max={120}
              step={1}
              value={s.overtime.blockMinutes}
              onChange={(n) => overtime({ blockMinutes: n ?? 1 })}
            />
            <NumberField
              label="Days for the hourly rate"
              hint="Monthly salary ÷ these days ÷ hours in a day"
              min={1}
              max={31}
              value={s.overtime.daysPerMonth}
              onChange={(n) => overtime({ daysPerMonth: n ?? 26 })}
            />
          </Grid>
        )}
      </Section>

      <Section title="Late arrivals">
        <Toggle
          checked={s.late.enabled}
          onChange={(enabled) => late({ enabled })}
          label="Deduct pay for late arrivals"
        />
        <Grid>
          <NumberField
            label="Late after (minutes)"
            max={240}
            step={1}
            value={s.late.graceMinutes}
            onChange={(n) => late({ graceMinutes: n ?? 0 })}
          />
          {s.late.enabled && (
            <NumberField
              label="Late days that cost half a day"
              min={1}
              max={31}
              step={1}
              value={s.late.latesPerHalfDay}
              onChange={(n) => late({ latesPerHalfDay: n ?? 1 })}
            />
          )}
        </Grid>
      </Section>

      <Section
        title="Salary split"
        about="How a monthly salary is shown on the slip. Tick the parts that count as wages for PF and ESI, usually basic and dearness allowance."
      >
        {s.salarySplit.map((p, i) => {
          const change = (patch: Partial<typeof p>) =>
            set({ salarySplit: s.salarySplit.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input
                className="input min-w-40 flex-1 sm:max-w-xs"
                aria-label="Part name"
                required
                maxLength={40}
                placeholder="House rent allowance"
                value={p.name}
                onChange={(e) => change({ name: e.target.value })}
              />
              <NumberInput
                className="w-24"
                aria-label="Percent of salary"
                max={100}
                value={p.percent}
                onChange={(n) => change({ percent: n ?? 0 })}
              />
              <span className="text-sm text-ink-500">%</span>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={p.wages} onChange={(e) => change({ wages: e.target.checked })} /> Wages
              </label>
              {s.salarySplit.length > 1 && (
                <RemoveButton
                  label={`Remove ${p.name}`}
                  onClick={() => set({ salarySplit: s.salarySplit.filter((_, j) => j !== i) })}
                />
              )}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              set({
                salarySplit: [
                  ...s.salarySplit,
                  { name: '', percent: Math.max(0, Math.round((100 - split) * 100) / 100), wages: false },
                ],
              })
            }
          >
            <Plus className="size-4" /> Add part
          </button>
          <p className={splitOk ? 'text-sm text-ink-500' : 'text-sm text-red-700'}>
            Adds up to {Math.round(split * 100) / 100}%{splitOk ? '' : ', it must be 100%'}
          </p>
        </div>
        <Grid>
          <NumberField
            label="Wages are at least (% of total pay)"
            hint="50% under the Code on Social Security"
            max={100}
            value={s.wageFloorPercent}
            onChange={(n) => set({ wageFloorPercent: n ?? 0 })}
          />
        </Grid>
      </Section>

      <Section
        title="Provident fund (PF)"
        about="Compulsory from 20 employees. Switch on once you are registered with EPFO."
      >
        <Toggle checked={s.pf.enabled} onChange={(enabled) => pf({ enabled })} label="Deduct PF" />
        {s.pf.enabled && (
          <Grid>
            <NumberField
              label="Wage ceiling (₹ / month)"
              hint="₹25,000 since 17 September 2026"
              value={s.pf.wageCeiling}
              onChange={(n) => pf({ wageCeiling: n ?? 0 })}
            />
            <NumberField
              label="Employee's share (%)"
              max={100}
              value={s.pf.employeeRate}
              onChange={(n) => pf({ employeeRate: n ?? 0 })}
            />
            <NumberField
              label="Employer's share (%)"
              max={100}
              value={s.pf.employerRate}
              onChange={(n) => pf({ employerRate: n ?? 0 })}
            />
            <NumberField
              label="Of that, to pension (%)"
              max={100}
              value={s.pf.pensionRate}
              onChange={(n) => pf({ pensionRate: n ?? 0 })}
            />
            <NumberField
              label="Insurance, EDLI (%)"
              max={100}
              value={s.pf.insuranceRate}
              onChange={(n) => pf({ insuranceRate: n ?? 0 })}
            />
            <NumberField
              label="Admin charges (%)"
              max={100}
              value={s.pf.adminRate}
              onChange={(n) => pf({ adminRate: n ?? 0 })}
            />
          </Grid>
        )}
      </Section>

      <Section title="ESI" about="Health insurance, compulsory from 10 employees, for staff up to the wage ceiling.">
        <Toggle checked={s.esi.enabled} onChange={(enabled) => esi({ enabled })} label="Deduct ESI" />
        {s.esi.enabled && (
          <Grid>
            <NumberField
              label="Wage ceiling (₹ / month)"
              value={s.esi.wageCeiling}
              onChange={(n) => esi({ wageCeiling: n ?? 0 })}
            />
            <NumberField
              label="Employee's share (%)"
              max={100}
              value={s.esi.employeeRate}
              onChange={(n) => esi({ employeeRate: n ?? 0 })}
            />
            <NumberField
              label="Employer's share (%)"
              max={100}
              value={s.esi.employerRate}
              onChange={(n) => esi({ employerRate: n ?? 0 })}
            />
            <NumberField
              label="No employee share up to (₹ / day)"
              value={s.esi.exemptDailyWage}
              onChange={(n) => esi({ exemptDailyWage: n ?? 0 })}
            />
          </Grid>
        )}
      </Section>

      <Section
        title="Professional tax"
        about="A state tax. Start from your state, then correct the bands if they have changed."
      >
        <Toggle
          checked={s.professionalTax.enabled}
          onChange={(enabled) => pt({ enabled })}
          label="Deduct professional tax"
        />
        {s.professionalTax.enabled && (
          <>
            <Field label="Fill in from a state" className="max-w-xs">
              <select
                className="input"
                value=""
                onChange={(e) => {
                  const p = view.professionalTaxPresets.find((x) => x.state === e.target.value);
                  if (p) pt({ slabs: p.slabs, specialMonth: p.specialMonth, womenExemptUpTo: p.womenExemptUpTo });
                }}
              >
                <option value="">Choose…</option>
                {view.professionalTaxPresets.map((p) => (
                  <option key={p.state}>{p.state}</option>
                ))}
              </select>
            </Field>
            {s.professionalTax.slabs.map((b, i) => {
              const change = (patch: Partial<typeof b>) =>
                pt({ slabs: s.professionalTax.slabs.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div key={i} className="flex flex-wrap items-end gap-3">
                  <NumberField label="Monthly pay from (₹)" value={b.from} onChange={(n) => change({ from: n ?? 0 })} />
                  <NumberField label="Tax (₹)" value={b.amount} onChange={(n) => change({ amount: n ?? 0 })} />
                  {s.professionalTax.specialMonth && (
                    <NumberField
                      label={`In ${MONTHS[s.professionalTax.specialMonth - 1]} (₹)`}
                      nullable
                      placeholder="Same"
                      value={b.specialAmount}
                      onChange={(n) => change({ specialAmount: n })}
                    />
                  )}
                  <RemoveButton
                    label="Remove band"
                    onClick={() => pt({ slabs: s.professionalTax.slabs.filter((_, j) => j !== i) })}
                  />
                </div>
              );
            })}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => pt({ slabs: [...s.professionalTax.slabs, { from: 0, amount: 0, specialAmount: null }] })}
            >
              <Plus className="size-4" /> Add band
            </button>
            <Grid>
              <Field label="Month with a different amount">
                <select
                  className="input"
                  value={s.professionalTax.specialMonth ?? ''}
                  onChange={(e) => pt({ specialMonth: e.target.value ? Number(e.target.value) : null })}
                >
                  <option value="">None</option>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </Field>
              <NumberField
                label="Women pay none up to (₹)"
                hint="Empty when your state has no such rule"
                nullable
                value={s.professionalTax.womenExemptUpTo}
                onChange={(n) => pt({ womenExemptUpTo: n })}
              />
            </Grid>
          </>
        )}
      </Section>

      <Section
        title="Income tax (TDS)"
        about="Yearly tax under the new regime, spread over the months left. For staff on the old regime, enter a fixed amount on the employee. Surcharge above ₹50 lakh is not included."
      >
        <Toggle checked={s.incomeTax.enabled} onChange={(enabled) => tax({ enabled })} label="Deduct income tax" />
        {s.incomeTax.enabled && (
          <>
            {s.incomeTax.slabs.map((b, i) => {
              const change = (patch: Partial<typeof b>) =>
                tax({ slabs: s.incomeTax.slabs.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div key={i} className="flex flex-wrap items-end gap-3">
                  <NumberField
                    label="Yearly income above (₹)"
                    value={b.from}
                    onChange={(n) => change({ from: n ?? 0 })}
                  />
                  <NumberField label="Rate (%)" max={100} value={b.rate} onChange={(n) => change({ rate: n ?? 0 })} />
                  <RemoveButton
                    label="Remove slab"
                    onClick={() => tax({ slabs: s.incomeTax.slabs.filter((_, j) => j !== i) })}
                  />
                </div>
              );
            })}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => tax({ slabs: [...s.incomeTax.slabs, { from: 0, rate: 0 }] })}
            >
              <Plus className="size-4" /> Add slab
            </button>
            <Grid>
              <NumberField
                label="Standard deduction (₹)"
                value={s.incomeTax.standardDeduction}
                onChange={(n) => tax({ standardDeduction: n ?? 0 })}
              />
              <NumberField
                label="No tax up to (₹ taxable)"
                value={s.incomeTax.rebateLimit}
                onChange={(n) => tax({ rebateLimit: n ?? 0 })}
              />
              <NumberField
                label="Largest rebate (₹)"
                value={s.incomeTax.rebateMax}
                onChange={(n) => tax({ rebateMax: n ?? 0 })}
              />
              <NumberField
                label="Health and education cess (%)"
                max={100}
                value={s.incomeTax.cessRate}
                onChange={(n) => tax({ cessRate: n ?? 0 })}
              />
              <NumberField
                label="Lowest rate without a PAN (%)"
                max={100}
                value={s.incomeTax.noPanRate}
                onChange={(n) => tax({ noPanRate: n ?? 0 })}
              />
            </Grid>
          </>
        )}
      </Section>

      <Section title="Advances and salary slip">
        <Grid>
          <NumberField
            label="Deductions at most (% of pay)"
            hint="Advance recovery stops here and carries over; 50% by law"
            max={100}
            value={s.deductionCapPercent}
            onChange={(n) => set({ deductionCapPercent: n ?? 0 })}
          />
        </Grid>
        <Toggle
          checked={s.roundNet}
          onChange={(roundNet) => set({ roundNet })}
          label="Round net pay to the nearest rupee"
        />
        <Toggle
          checked={s.slip.showEmployerShare}
          onChange={(showEmployerShare) => slip({ showEmployerShare })}
          label="Show the employer's PF and ESI share on the slip"
        />
        <Field label="Text at the bottom of the slip">
          <textarea
            className="input"
            rows={2}
            maxLength={500}
            value={s.slip.footer}
            onChange={(e) => slip({ footer: e.target.value })}
          />
        </Field>
      </Section>

      <div className="sticky bottom-0 -mx-4 border-t border-ink-200 bg-ivory px-4 py-3 sm:mx-0 sm:px-0">
        <ErrorText error={save.error} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-lg text-xs text-ink-500">
            Rates are those in force in December 2026. Finalised months keep the rules they were made with.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {view.companies.length > 1 && (
              <Toggle
                checked={everywhere}
                onChange={setEverywhere}
                label={`Use for all ${view.companies.length} companies`}
              />
            )}
            <button type="submit" className="btn-gold" disabled={save.isPending || !splitOk}>
              {save.isPending && <Spinner />} Save rules
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
