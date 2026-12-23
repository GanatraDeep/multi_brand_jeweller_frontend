import type { PaymentStatus, SaleSource, SaleStatus, SourceGroup } from '@jeweller/api';
import type { Tone } from '../components/ui';

export const PAYMENT_METHODS = ['CASH', 'UPI', 'BANK_TRANSFER', 'CARD', 'CREDIT', 'OTHER'] as const;

const ACRONYMS = new Set(['upi', 'erp', 'd2c', 'b2b', 'gst']);

export const titleCase = (s: string) =>
  s
    .toLowerCase()
    .split('_')
    .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');

export const paymentTone = (s: PaymentStatus): Tone =>
  s === 'PAID' ? 'good' : s === 'PARTIAL' ? 'warn' : s === 'ON_HOLD' ? 'info' : 'bad';

export const ORDER_STEPS: SaleStatus[] = [
  'CREATED',
  'PROCESSING',
  'VERIFIED',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
];

export const statusTone = (s: SaleStatus): Tone =>
  s === 'COMPLETED' || s === 'DELIVERED'
    ? 'good'
    : s === 'CANCELLED'
      ? 'bad'
      : s === 'CREATED'
        ? 'gold'
        : s === 'SHIPPED'
          ? 'info'
          : 'warn';

export const nextStep = (s: SaleStatus): SaleStatus | null => {
  const i = ORDER_STEPS.indexOf(s);
  return i >= 0 && i < ORDER_STEPS.length - 1 ? ORDER_STEPS[i + 1] : null;
};

export const STEP_ACTION: Record<string, string> = {
  PROCESSING: 'Start processing',
  VERIFIED: 'Mark verified',
  PACKED: 'Mark packed',
  SHIPPED: 'Mark shipped',
  DELIVERED: 'Mark delivered',
  COMPLETED: 'Mark completed',
};

export const formatDate = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDateTime = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** ₹12.4L / ₹3.2Cr style for tight spaces. */
export function compactInr(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return `₹${Math.round(n)}`;
}

/** Initials for a profile without a photo. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

export const SOURCES: { value: SourceGroup; label: string }[] = [
  { value: 'WEBSITE', label: 'Website' },
  { value: 'DESKTOP_APP', label: 'App' },
  { value: 'VIDEO_CALL', label: 'Video call' },
  { value: 'PHONE', label: 'Phone' },
  { value: 'OFFLINE', label: 'Offline' },
];
/** Orders staff entered before sources existed count as offline. */
export const sourceGroup = (s: SaleSource): SourceGroup => (s === 'ERP' || s === 'MANUAL' ? 'OFFLINE' : s);
export const sourceLabel = (s: SaleSource) => SOURCES.find((x) => x.value === sourceGroup(s))!.label;
