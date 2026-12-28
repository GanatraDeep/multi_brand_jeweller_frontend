import type { Me } from '@jeweller/api';

/** Whether this person may manage staff, attendance and pay in at least one company. */
export const canManageStaff = (me: Me) =>
  me.isSuperAdmin || me.memberships.some((m) => m.isCompanyAdmin || m.permissions.includes('hr.manage'));

/** Whether this person may change the books of a company, or the central books when it is null. */
export const canAccount = (me: Me, companyId: string | null) =>
  me.isSuperAdmin ||
  me.memberships.some(
    (m) =>
      (!companyId || m.companyId === companyId) && (m.isCompanyAdmin || m.permissions.includes('accounting.write')),
  );

/** Days are plain "2026-12-20" strings and months "2026-12", in Indian time. */
export const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

const utc = (d: string) => new Date(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(utc(d).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (d: string) => utc(d).getUTCDay();
export const shiftMonth = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1 + by, 1)).toISOString().slice(0, 7);
};
export const monthEnd = (m: string) => addDays(`${shiftMonth(m, 1)}-01`, -1);
export const monthLabel = (m: string, month: 'long' | 'short' = 'long') =>
  utc(`${m}-01`).toLocaleDateString('en-IN', { month, year: 'numeric', timeZone: 'UTC' });
export const dayLabel = (d: string) =>
  utc(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The April a day's financial year started in. */
export const financialYear = (d: string) => {
  const [y, m] = d.split('-').map(Number);
  return m >= 4 ? y : y - 1;
};

/** 485 → "8h 05m". */
export const formatHours = (minutes: number) =>
  minutes ? `${Math.floor(minutes / 60)}h ${String(Math.round(minutes % 60)).padStart(2, '0')}m` : '0h';
