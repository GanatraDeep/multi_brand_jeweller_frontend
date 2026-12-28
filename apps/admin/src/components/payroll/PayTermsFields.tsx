import type { EmployeeInput, PayComponent, PayProfile } from '@jeweller/api';
import { Plus, Trash2 } from 'lucide-react';
import { financialYear, istToday } from '../../lib/people';
import { Field, Toggle } from '../ui';
import { NumberField, NumberInput } from './fields';

export const DEFAULT_PAY_PROFILE: PayProfile = {
  basis: 'MONTHLY',
  dailyRate: 0,
  hourlyRate: 0,
  hoursPerDay: null,
  shiftStart: null,
  overtime: true,
  components: [],
  pf: { enabled: true, fullWages: false, pension: true, extraPercent: 0 },
  esi: true,
  professionalTax: true,
  incomeTax: { mode: 'AUTO', amount: 0 },
  opening: null,
  gender: null,
  pan: null,
  uan: null,
  esiNumber: null,
  leftOn: null,
};
export const fullProfile = (p?: Partial<PayProfile>): PayProfile => ({ ...DEFAULT_PAY_PROFILE, ...p });

/** The pay part of the employee form: basis and rates, extra lines, PF, ESI and tax. */
export function PayTermsFields({
  form,
  onChange,
}: {
  form: EmployeeInput;
  onChange: (patch: Partial<EmployeeInput>) => void;
}) {
  const p = fullProfile(form.payProfile);
  const set = (patch: Partial<PayProfile>) => onChange({ payProfile: { ...p, ...patch } });
  const text = (k: 'pan' | 'uan' | 'esiNumber' | 'leftOn' | 'shiftStart') => ({
    value: p[k] ?? '',
    onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value || null }),
  });
  const year = financialYear(istToday());
  const setLine = (i: number, patch: Partial<PayComponent>) =>
    set({ components: p.components.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  return (
    <>
      <h3 className="mt-2 border-t border-ink-200 pt-5 font-display text-lg sm:col-span-2">Pay</h3>
      <Field label="Paid by">
        <select
          className="input"
          value={p.basis}
          onChange={(e) => set({ basis: e.target.value as PayProfile['basis'] })}
        >
          <option value="MONTHLY">Fixed monthly salary</option>
          <option value="DAILY">Day</option>
          <option value="HOURLY">Hour</option>
        </select>
      </Field>
      {p.basis === 'MONTHLY' ? (
        <NumberField
          label="Monthly salary (₹)"
          step={0.01}
          value={form.monthlySalary ?? 0}
          onChange={(n) => onChange({ monthlySalary: n ?? 0 })}
        />
      ) : p.basis === 'DAILY' ? (
        <NumberField
          label="Rate per day (₹)"
          step={0.01}
          value={p.dailyRate}
          onChange={(n) => set({ dailyRate: n ?? 0 })}
        />
      ) : (
        <NumberField
          label="Rate per hour (₹)"
          step={0.01}
          value={p.hourlyRate}
          onChange={(n) => set({ hourlyRate: n ?? 0 })}
        />
      )}
      <NumberField
        label="Allowances (₹ / month)"
        hint="Paid in full, whatever the attendance"
        step={0.01}
        value={form.allowances ?? 0}
        onChange={(n) => onChange({ allowances: n ?? 0 })}
      />
      <NumberField
        label="Fixed deductions (₹ / month)"
        hint="Record advances under Payroll instead"
        step={0.01}
        value={form.deductions ?? 0}
        onChange={(n) => onChange({ deductions: n ?? 0 })}
      />
      <NumberField
        label="Hours in a full day"
        hint="Empty follows the company's shift"
        nullable
        min={1}
        max={24}
        value={p.hoursPerDay}
        onChange={(hoursPerDay) => set({ hoursPerDay })}
      />
      <Field label="Shift starts" hint="Empty follows the company's shift">
        <input className="input" type="time" {...text('shiftStart')} />
      </Field>
      <div className="sm:col-span-2">
        <Toggle checked={p.overtime} onChange={(overtime) => set({ overtime })} label="Gets paid for overtime" />
      </div>

      <div className="space-y-3 sm:col-span-2">
        <p className="label mb-0">Extra lines on every slip</p>
        {p.components.map((c, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-ink-200 bg-white p-3">
            <div className="flex gap-2">
              <input
                className="input min-w-0 flex-1"
                aria-label="Name"
                required
                maxLength={40}
                placeholder="Travel, canteen, commission"
                value={c.name}
                onChange={(e) => setLine(i, { name: e.target.value })}
              />
              <button
                type="button"
                className="btn-ghost size-10 shrink-0 p-0"
                aria-label={`Remove ${c.name || 'line'}`}
                onClick={() => set({ components: p.components.filter((_, j) => j !== i) })}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                className="input"
                aria-label="Add or deduct"
                value={c.kind}
                onChange={(e) => setLine(i, { kind: e.target.value as PayComponent['kind'] })}
              >
                <option value="EARNING">Add</option>
                <option value="DEDUCTION">Deduct</option>
              </select>
              <NumberInput aria-label="Amount" value={c.value} onChange={(n) => setLine(i, { value: n ?? 0 })} />
              <select
                className="input"
                aria-label="Unit"
                value={c.calc}
                onChange={(e) => setLine(i, { calc: e.target.value as PayComponent['calc'] })}
              >
                <option value="FIXED">₹ a month</option>
                <option value="PERCENT">% of salary</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {c.calc === 'FIXED' && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={c.prorate}
                    onChange={(e) => setLine(i, { prorate: e.target.checked })}
                  />
                  Less for unpaid days
                </label>
              )}
              {c.kind === 'EARNING' && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={c.wages} onChange={(e) => setLine(i, { wages: e.target.checked })} />
                  Counts for PF and ESI
                </label>
              )}
            </div>
          </div>
        ))}
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            set({
              components: [
                ...p.components,
                { name: '', kind: 'EARNING', calc: 'FIXED', value: 0, prorate: true, wages: false },
              ],
            })
          }
        >
          <Plus className="size-4" /> Add line
        </button>
      </div>

      <h3 className="mt-2 border-t border-ink-200 pt-5 font-display text-lg sm:col-span-2">PF, ESI and tax</h3>
      <div className="space-y-3 sm:col-span-2">
        <p className="text-sm text-ink-500">These apply when the company's payroll rules have them switched on.</p>
        <Toggle
          checked={p.pf.enabled}
          onChange={(enabled) => set({ pf: { ...p.pf, enabled } })}
          label="In the provident fund"
        />
        {p.pf.enabled && (
          <div className="space-y-3 pl-12">
            <Toggle
              checked={p.pf.fullWages}
              onChange={(fullWages) => set({ pf: { ...p.pf, fullWages } })}
              label="PF on full wages, above the ceiling"
              hint="Needs the employee's and employer's joint option"
            />
            <Toggle
              checked={p.pf.pension}
              onChange={(pension) => set({ pf: { ...p.pf, pension } })}
              label="Member of the pension scheme"
            />
            <NumberField
              label="Voluntary PF on top (%)"
              max={100}
              value={p.pf.extraPercent}
              onChange={(n) => set({ pf: { ...p.pf, extraPercent: n ?? 0 } })}
            />
          </div>
        )}
        <Toggle
          checked={p.esi}
          onChange={(esi) => set({ esi })}
          label="Covered by ESI"
          hint="Only up to the ESI wage ceiling"
        />
        <Toggle
          checked={p.professionalTax}
          onChange={(professionalTax) => set({ professionalTax })}
          label="Pays professional tax"
        />
      </div>
      <Field label="Income tax">
        <select
          className="input"
          value={p.incomeTax.mode}
          onChange={(e) =>
            set({ incomeTax: { ...p.incomeTax, mode: e.target.value as PayProfile['incomeTax']['mode'] } })
          }
        >
          <option value="AUTO">Work it out (new regime)</option>
          <option value="FIXED">Fixed amount a month</option>
          <option value="OFF">Do not deduct</option>
        </select>
      </Field>
      {p.incomeTax.mode === 'FIXED' && (
        <NumberField
          label="Tax per month (₹)"
          value={p.incomeTax.amount}
          onChange={(n) => set({ incomeTax: { ...p.incomeTax, amount: n ?? 0 } })}
        />
      )}
      <Field label="PAN">
        <input className="input font-mono uppercase" maxLength={20} {...text('pan')} />
      </Field>
      <Field label="PF number (UAN)">
        <input className="input font-mono" maxLength={20} {...text('uan')} />
      </Field>
      <Field label="ESI number">
        <input className="input font-mono" maxLength={30} {...text('esiNumber')} />
      </Field>
      <Field label="Gender" hint="Some states exempt women from professional tax">
        <select
          className="input"
          value={p.gender ?? ''}
          onChange={(e) => set({ gender: (e.target.value || null) as PayProfile['gender'] })}
        >
          <option value="">Not set</option>
          <option value="FEMALE">Female</option>
          <option value="MALE">Male</option>
          <option value="OTHER">Other</option>
        </select>
      </Field>
      <Field label="Last working day" hint="Set it when someone leaves">
        <input className="input" type="date" {...text('leftOn')} />
      </Field>
      {p.incomeTax.mode === 'AUTO' && (
        <>
          <NumberField
            label={`Earned earlier in FY ${year}-${String(year + 1).slice(2)} (₹)`}
            hint="Pay since April from before payroll ran here"
            value={p.opening?.year === year ? p.opening.income : 0}
            onChange={(n) =>
              set({ opening: { year, income: n ?? 0, tax: p.opening?.year === year ? p.opening.tax : 0 } })
            }
          />
          <NumberField
            label="Income tax already deducted (₹)"
            hint="In the same months"
            value={p.opening?.year === year ? p.opening.tax : 0}
            onChange={(n) =>
              set({ opening: { year, tax: n ?? 0, income: p.opening?.year === year ? p.opening.income : 0 } })
            }
          />
        </>
      )}
    </>
  );
}
