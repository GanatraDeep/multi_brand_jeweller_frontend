import { formatInr, type Payslip, type SlipLine } from '@jeweller/api';
import { titleCase } from '../../lib/format';
import { dayLabel, formatHours, monthLabel } from '../../lib/people';
import { rupeesInWords } from '../../lib/words';

const BASIS = { MONTHLY: 'Monthly salary', DAILY: 'Daily wages', HOURLY: 'Hourly wages' };

/** A salary slip as printed on A4. Drafts carry a clear mark so nobody mistakes one for the real slip. */
export function PayslipDocument({ slip }: { slip: Payslip }) {
  const { employee: e, detail: d, company } = slip;
  const p = e.terms.profile;
  const rate =
    p.basis === 'MONTHLY'
      ? `${formatInr(e.terms.monthlySalary)} a month`
      : p.basis === 'DAILY'
        ? `${formatInr(p.dailyRate)} a day`
        : `${formatInr(p.hourlyRate)} an hour`;
  const facts: [string, string | null | undefined][] = [
    ['Employee', e.name],
    ['Employee code', e.code],
    ['Designation', e.designation],
    ['Department', e.department],
    ['Joined on', e.terms.joinedOn && dayLabel(e.terms.joinedOn)],
    [BASIS[p.basis], rate],
    ['PAN', p.pan],
    ['UAN (PF)', p.uan],
    ['ESI number', p.esiNumber],
    ['Bank details', e.bankDetails],
  ];
  const leave = d.days.PAID_LEAVE + d.days.UNPAID_LEAVE;
  const attendance: [string, string | number][] = [
    ['Days in month', d.days.inMonth],
    ['Present', d.days.PRESENT],
    ['Half days', d.days.HALF_DAY],
    ['Absent', d.days.ABSENT],
    ['Leave', leave ? `${leave} (${d.days.PAID_LEAVE} paid)` : 0],
    ['Week offs, holidays', d.days.WEEK_OFF + d.days.HOLIDAY],
    ['Payable days', d.days.payable],
    ['Hours worked', formatHours(d.workedMinutes)],
    ['Overtime', formatHours(d.overtimeMinutes)],
  ];
  return (
    <article className="bg-white p-5 sm:p-8 text-[13px] leading-snug text-ink-900 print:p-0">
      <header className="flex items-start justify-between gap-6 border-b-2 border-ink-900 pb-4">
        <div>
          <h1 className="font-display text-2xl">{company.name}</h1>
          {company.address && <p className="mt-1 max-w-80 whitespace-pre-line text-ink-500">{company.address}</p>}
          {(company.phone || company.email) && (
            <p className="text-ink-500">{[company.phone, company.email].filter(Boolean).join(' · ')}</p>
          )}
        </div>
        <div className="text-right">
          <p className="font-display text-xl">Salary slip</p>
          <p className="font-medium">{monthLabel(slip.month)}</p>
          {slip.number ? (
            <p className="text-ink-500">No. {slip.number}</p>
          ) : (
            <p className="mt-1 inline-block border border-red-300 px-2 py-0.5 font-medium text-red-700">
              Draft, not final
            </p>
          )}
        </div>
      </header>

      <dl className="grid gap-x-8 gap-y-1.5 py-4 sm:grid-cols-2 print:grid-cols-2">
        {facts
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-28 shrink-0 text-ink-500">{k}</dt>
              <dd className="min-w-0 font-medium break-words">{v}</dd>
            </div>
          ))}
      </dl>

      <dl className="grid grid-cols-3 gap-px border border-ink-200 bg-ink-200 sm:grid-cols-9 print:grid-cols-9">
        {attendance.map(([k, v]) => (
          <div key={k} className="flex flex-col justify-between bg-white px-2 py-1.5">
            <dt className="text-[10px] leading-tight text-ink-500">{k}</dt>
            <dd className="mt-1 text-xs font-medium whitespace-nowrap tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid border border-ink-200 sm:grid-cols-2 print:grid-cols-2">
        <Lines title="Earnings" lines={d.earnings} total={['Gross pay', d.gross]} />
        <Lines
          title="Deductions"
          lines={d.deductions}
          total={['Total deductions', d.totalDeductions]}
          className="border-t border-ink-200 sm:border-t-0 sm:border-l print:border-t-0 print:border-l"
        />
      </div>

      <div className="mt-4 flex items-center justify-between gap-6 bg-ivory px-4 py-3 [print-color-adjust:exact]">
        <div>
          <p className="font-medium">Net pay</p>
          <p className="text-ink-500">{rupeesInWords(Math.max(0, d.net))}</p>
          {!!d.roundOff && <p className="text-[11px] text-ink-500">Includes round off of {formatInr(d.roundOff)}</p>}
        </div>
        <p className="font-display text-2xl whitespace-nowrap tabular-nums">{formatInr(d.net)}</p>
      </div>
      {slip.paidOn && (
        <p className="mt-2">
          Paid on {dayLabel(slip.paidOn)}
          {slip.paymentMethod && ` by ${titleCase(slip.paymentMethod).toLowerCase().replace('upi', 'UPI')}`}
          {slip.paymentReference && `, reference ${slip.paymentReference}`}
        </p>
      )}

      {company.showEmployerShare !== false && d.employer.length > 0 && (
        <div className="mt-4">
          <p className="font-medium">Paid by the employer, over and above your salary</p>
          <ul className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-ink-500">
            {d.employer.map((l) => (
              <li key={l.label}>
                {l.label} <span className="tabular-nums text-ink-900">{formatInr(l.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <footer className="mt-14 flex items-end justify-between gap-8 text-ink-500">
        <p className="max-w-96 whitespace-pre-line">{company.footer}</p>
        <p className="w-48 shrink-0 border-t border-ink-400 pt-1 text-center">Authorised signatory</p>
      </footer>
    </article>
  );
}

function Lines({
  title,
  lines,
  total,
  className,
}: {
  title: string;
  lines: SlipLine[];
  total: [string, number];
  className?: string;
}) {
  return (
    <div className={`flex flex-col ${className ?? ''}`}>
      <p className="border-b border-ink-200 px-3 py-1.5 font-medium">{title}</p>
      <ul className="flex-1 space-y-1.5 px-3 py-2">
        {lines.map((l, i) => (
          <li key={`${l.label}${i}`} className="flex justify-between gap-4">
            <span>
              {l.label}
              {l.note && <span className="block text-[11px] text-ink-500">{l.note}</span>}
            </span>
            <span className="tabular-nums">{formatInr(l.amount)}</span>
          </li>
        ))}
        {!lines.length && <li className="text-ink-400">None</li>}
      </ul>
      <p className="flex justify-between border-t border-ink-200 px-3 py-1.5 font-medium">
        {total[0]} <span className="tabular-nums">{formatInr(total[1])}</span>
      </p>
    </div>
  );
}
