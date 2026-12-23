import { formatInr, type Payslip } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { Printer, Wallet } from 'lucide-react';
import { useParams, useSearchParams } from 'react-router';
import { AdvancesTab } from '../components/payroll/AdvancesTab';
import { PayslipDocument } from '../components/payroll/PayslipDocument';
import { RulesTab } from '../components/payroll/RulesTab';
import { SalariesTab } from '../components/payroll/SalariesTab';
import { StaffReportTab } from '../components/payroll/StaffReportTab';
import { Badge, Card, EmptyState, ErrorText, PageHeader, Segmented, Skeleton } from '../components/ui';
import { api } from '../lib/api';
import { canManageStaff, istToday, monthLabel } from '../lib/people';
import { useSession } from '../lib/session';

type Tab = 'salaries' | 'advances' | 'reports' | 'rules';

export function PayrollPage() {
  const { me } = useSession();
  return canManageStaff(me) ? <ManagePayroll owner={me.isSuperAdmin} /> : <MySalary />;
}

function ManagePayroll({ owner }: { owner: boolean }) {
  const [params, setParams] = useSearchParams();
  const tabs: { value: Tab; label: string }[] = [
    { value: 'salaries', label: 'Salaries' },
    { value: 'advances', label: 'Advances' },
    { value: 'reports', label: 'Reports' },
    ...(owner ? [{ value: 'rules' as const, label: 'Rules' }] : []),
  ];
  const tab = tabs.find((t) => t.value === params.get('tab'))?.value ?? 'salaries';
  const month = params.get('month') ?? istToday().slice(0, 7);
  const setParam = (k: string, v: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.set(k, v);
        return n;
      },
      { replace: true },
    );
  return (
    <>
      <PageHeader
        title="Payroll"
        subtitle="Salaries from attendance, advances, PF and tax, and salary slips."
        actions={<Segmented value={tab} onChange={(t) => setParam('tab', t)} options={tabs} />}
      />
      {tab === 'salaries' && <SalariesTab month={month} setMonth={(m) => setParam('month', m)} />}
      {tab === 'advances' && <AdvancesTab />}
      {tab === 'reports' && <StaffReportTab />}
      {tab === 'rules' && <RulesTab />}
    </>
  );
}

function MySalary() {
  const slips = useQuery({ queryKey: ['my-payslips'], queryFn: api.payroll.mySlips });
  return (
    <>
      <PageHeader title="My salary" subtitle="Your salary slips, once the office finalises each month." />
      <ErrorText error={slips.error} />
      <Card>
        {slips.isPending ? (
          <Skeleton className="h-40" />
        ) : !slips.data?.length ? (
          <EmptyState icon={<Wallet className="size-5" />} title="No salary slips yet">
            They appear here after the month is finalised. If you expected one, ask the office to link your login to
            your employee record.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-ink-100">
            {slips.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="min-w-40 flex-1 font-medium">{monthLabel(s.month)}</span>
                {s.paidOn ? <Badge tone="good">Paid</Badge> : <Badge tone="warn">To be paid</Badge>}
                <span className="font-display text-lg tabular-nums">{formatInr(s.detail.net)}</span>
                <a className="btn-secondary" href={`/print/payslip/${s.id}`} target="_blank" rel="noreferrer">
                  <Printer className="size-4" /> View or print
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

/** One slip on its own page. Staff open their own; managers open anyone's. */
export function PayslipPrintPage() {
  const { id } = useParams();
  const { me } = useSession();
  const manage = canManageStaff(me);
  const slip = useQuery({
    queryKey: ['payslip', id, manage],
    queryFn: async () => {
      if (manage) return api.payroll.slip(id!);
      const mine = (await api.payroll.mySlips()).find((s) => s.id === id);
      if (!mine) throw new Error('Salary slip not found');
      return mine;
    },
  });
  return <PrintSlips slips={slip.data && [slip.data]} error={slip.error} />;
}

/** Every finalised slip of one company's month, one per sheet. */
export function PayslipsPrintPage() {
  const { month } = useParams();
  const [params] = useSearchParams();
  const payroll = useQuery({ queryKey: ['payroll', 'print', month], queryFn: () => api.payroll.month(month!) });
  const company = payroll.data?.companies.find((c) => c.company.id === params.get('company'));
  return <PrintSlips slips={payroll.data && (company?.finalizedAt ? company.slips : [])} error={payroll.error} />;
}

function PrintSlips({ slips, error }: { slips: Payslip[] | undefined; error: unknown }) {
  return (
    <div className="min-h-screen bg-ink-100 py-8 print:bg-white print:py-0">
      <style>{'@page { size: A4; margin: 12mm; }'}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end px-4 print:hidden">
        <button type="button" className="btn-gold" onClick={() => window.print()} disabled={!slips?.length}>
          <Printer className="size-4" /> Print or save as PDF
        </button>
      </div>
      <div className="mx-auto max-w-[210mm] space-y-6 print:space-y-0">
        <ErrorText error={error} />
        {!slips && !error && <Skeleton className="h-[200mm] w-full" />}
        {slips && !slips.length && <p className="text-center text-ink-500">No finalised salary slips here.</p>}
        {slips?.map((s) => (
          <div key={s.id} className="shadow-pop break-after-page last:break-after-auto print:shadow-none">
            <PayslipDocument slip={s} />
          </div>
        ))}
      </div>
    </div>
  );
}
