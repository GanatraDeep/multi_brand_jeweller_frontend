import type { AttendanceStatus } from './types';

export interface SalaryPart {
  name: string;
  percent: number;
  /** Counts as wages for PF and ESI. */
  wages: boolean;
}

export interface ProfessionalTaxSlab {
  from: number;
  amount: number;
  specialAmount: number | null;
}

/** A company's payroll rules. Rates are percentages, amounts are rupees. */
export interface PayrollSettings {
  dayBasis: 'CALENDAR' | 'WORKING_DAYS';
  hoursPerDay: number;
  shiftStart: string;
  breakMinutes: number;
  halfDayBelowHours: number;
  selfPunch: boolean;
  paidHolidays: boolean;
  paidWeekOffs: boolean;
  overtime: {
    enabled: boolean;
    multiplier: number;
    minimumMinutes: number;
    blockMinutes: number;
    daysPerMonth: number;
  };
  late: { enabled: boolean; graceMinutes: number; latesPerHalfDay: number };
  salarySplit: SalaryPart[];
  wageFloorPercent: number;
  pf: {
    enabled: boolean;
    employeeRate: number;
    employerRate: number;
    pensionRate: number;
    wageCeiling: number;
    insuranceRate: number;
    adminRate: number;
  };
  esi: {
    enabled: boolean;
    employeeRate: number;
    employerRate: number;
    wageCeiling: number;
    exemptDailyWage: number;
  };
  professionalTax: {
    enabled: boolean;
    slabs: ProfessionalTaxSlab[];
    specialMonth: number | null;
    womenExemptUpTo: number | null;
  };
  incomeTax: {
    enabled: boolean;
    standardDeduction: number;
    slabs: { from: number; rate: number }[];
    rebateLimit: number;
    rebateMax: number;
    cessRate: number;
    noPanRate: number;
  };
  deductionCapPercent: number;
  roundNet: boolean;
  slip: { showEmployerShare: boolean; footer: string };
}

export interface PayrollSettingsView {
  companies: { company: { id: string; name: string }; configured: boolean; settings: PayrollSettings }[];
  professionalTaxPresets: (Pick<PayrollSettings['professionalTax'], 'slabs' | 'specialMonth' | 'womenExemptUpTo'> & {
    state: string;
  })[];
}

export interface PayComponent {
  name: string;
  kind: 'EARNING' | 'DEDUCTION';
  calc: 'FIXED' | 'PERCENT';
  value: number;
  prorate: boolean;
  wages: boolean;
}

/** How one employee is paid. Missing keys take the API's defaults. */
export interface PayProfile {
  basis: 'MONTHLY' | 'DAILY' | 'HOURLY';
  dailyRate: number;
  hourlyRate: number;
  hoursPerDay: number | null;
  shiftStart: string | null;
  overtime: boolean;
  components: PayComponent[];
  pf: { enabled: boolean; fullWages: boolean; pension: boolean; extraPercent: number };
  esi: boolean;
  professionalTax: boolean;
  incomeTax: { mode: 'AUTO' | 'FIXED' | 'OFF'; amount: number };
  /** Pay and tax earlier in the financial year starting April of `year`, before payroll was run here. */
  opening: { year: number; income: number; tax: number } | null;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
  pan: string | null;
  uan: string | null;
  esiNumber: string | null;
  leftOn: string | null;
}

export interface SlipLine {
  label: string;
  amount: number;
  code: string;
  note?: string;
}

export interface SlipDetail {
  days: Record<AttendanceStatus, number> & { inMonth: number; unmarked: number; payable: number; late: number };
  workedMinutes: number;
  overtimeMinutes: number;
  earnings: SlipLine[];
  deductions: SlipLine[];
  employer: SlipLine[];
  gross: number;
  totalDeductions: number;
  roundOff: number;
  net: number;
  employerCost: number;
  statutoryWages: number;
  incomeTax: { annualIncome: number; annualTax: number; paidBefore: number } | null;
  recoveries: { advanceId: string; amount: number }[];
  warnings: string[];
}

/** One month's changes for one person while the month is still a draft. */
export interface PayslipDraft {
  skip: boolean;
  adjustments: { label: string; kind: 'EARNING' | 'DEDUCTION'; amount: number }[];
  advanceRecovery: number | null;
  incomeTax: number | null;
  note: string | null;
}

export type PayoutMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'OTHER';

export interface Payslip {
  /** Null while the month is a draft. */
  id: string | null;
  number: string | null;
  month: string;
  employeeId: string;
  employee: {
    code: string;
    name: string;
    department: string | null;
    designation: string | null;
    phone: string | null;
    email: string | null;
    bankDetails: string | null;
    terms: {
      monthlySalary: number;
      allowances: number;
      deductions: number;
      joinedOn: string | null;
      profile: PayProfile;
    };
  };
  company: {
    id: string;
    name: string;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    showEmployerShare?: boolean;
    footer?: string;
  };
  detail: SlipDetail;
  paidOn: string | null;
  paymentMethod: PayoutMethod | null;
  paymentReference: string | null;
  draft?: PayslipDraft | null;
}

export interface PayrollCompanyMonth {
  company: { id: string; name: string };
  /** False until the owner has saved payroll rules for this company. */
  configured: boolean;
  finalizedAt: string | null;
  finalizedBy: string | null;
  slips: Payslip[];
}

export interface PayrollMonth {
  month: string;
  companies: PayrollCompanyMonth[];
}

export type AdvanceKind = 'ADVANCE' | 'LOAN' | 'DUE';

export interface SalaryAdvance {
  id: string;
  employeeId: string;
  kind: AdvanceKind;
  date: string;
  amount: number;
  instalment: number | null;
  startMonth: string;
  method: PayoutMethod | null;
  reference: string | null;
  note: string | null;
  createdBy: string | null;
  recovered: number;
  balance: number;
  employee: { id: string; name: string; code: string; company: { id: string; name: string } };
  recoveries: { id: string; date: string; amount: number; note: string | null; throughSalary: boolean }[];
}

export interface SalaryAdvanceInput {
  employeeId: string;
  kind: AdvanceKind;
  date: string;
  amount: number;
  instalment: number | null;
  startMonth: string;
  method?: PayoutMethod | null;
  reference?: string | null;
  note?: string | null;
}

export interface PunchState {
  /** False when the login has no employee record; the other fields are then missing. */
  linked: boolean;
  date?: string;
  punchedIn?: boolean;
  inTime?: string | null;
  outTime?: string | null;
  punches?: { kind: 'IN' | 'OUT'; at: string }[];
}

export interface StaffAttendanceTotals {
  present: number;
  halfDays: number;
  absent: number;
  paidLeave: number;
  unpaidLeave: number;
  offs: number;
  late: number;
  payable: number;
  workedMinutes: number;
  overtimeMinutes: number;
  earned: number;
}

export interface StaffSalaryTotals {
  slips: number;
  gross: number;
  overtime: number;
  pf: number;
  esi: number;
  professionalTax: number;
  incomeTax: number;
  advance: number;
  otherDeductions: number;
  deductions: number;
  net: number;
  paid: number;
  employerPf: number;
  employerEsi: number;
  employerCost: number;
}

export interface StaffPayTotals {
  attendance: StaffAttendanceTotals;
  salary: StaffSalaryTotals;
}

export interface PayrollReportQuery {
  from: string;
  to: string;
  employeeId?: string;
  group?: 'day' | 'week' | 'month';
}

export interface PayrollReport {
  from: string;
  to: string;
  group: 'day' | 'week' | 'month';
  /** Whole months in the range; only their finalised salaries are counted. */
  salaryMonths: string[];
  employees: (StaffPayTotals & {
    id: string;
    code: string;
    name: string;
    department: string | null;
    designation: string | null;
    company: { id: string; name: string };
  })[];
  periods: (StaffPayTotals & { from: string; to: string })[];
  totals: StaffPayTotals;
  /** Day by day; sent for one person or one day. */
  log: {
    date: string;
    employeeId: string;
    code: string;
    name: string;
    status: AttendanceStatus;
    inTime: string | null;
    outTime: string | null;
    workedMinutes: number;
    overtimeMinutes: number;
    late: boolean;
    earned: number;
    note: string | null;
  }[];
}
