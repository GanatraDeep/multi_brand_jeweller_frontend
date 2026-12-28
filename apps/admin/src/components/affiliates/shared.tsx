import type { AffiliateStatus, CommissionType, Referral, ReferralStatus, WithdrawalStatus } from '@jeweller/api';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import type { Tone } from '../ui';
import { Badge, Card, cx, Skeleton } from '../ui';

export const AFFILIATE_STATUS: Record<AffiliateStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Awaiting approval', tone: 'warn' },
  ACTIVE: { label: 'Active', tone: 'good' },
  SUSPENDED: { label: 'Suspended', tone: 'bad' },
  REJECTED: { label: 'Turned down', tone: 'neutral' },
};
export const REFERRAL_STATUS: Record<ReferralStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Pending', tone: 'warn' },
  APPROVED: { label: 'In wallet', tone: 'good' },
  REVERSED: { label: 'Reversed', tone: 'bad' },
};
export const WITHDRAWAL_STATUS: Record<WithdrawalStatus, { label: string; tone: Tone }> = {
  REQUESTED: { label: 'To pay', tone: 'warn' },
  PAID: { label: 'Paid', tone: 'good' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
};

export function StatusBadge<K extends string>({
  of,
  value,
}: {
  of: Record<K, { label: string; tone: Tone }>;
  value: K;
}) {
  return <Badge tone={of[value].tone}>{of[value].label}</Badge>;
}

/** Why a pending commission is not in the wallet yet. */
export const waitingText = (r: Pick<Referral, 'status' | 'waitingFor' | 'availableAt'>) => {
  if (r.status !== 'PENDING') return null;
  if (r.waitingFor === 'DELIVERY') return 'After delivery';
  if (r.waitingFor === 'PAYMENT') return 'After full payment';
  return r.availableAt
    ? `On ${new Date(r.availableAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
    : 'In return window';
};

export function Stat({
  label,
  value,
  note,
  onClick,
  highlight,
}: {
  label: string;
  value?: ReactNode;
  note?: ReactNode;
  onClick?: () => void;
  highlight?: boolean;
}) {
  const body = (
    <>
      <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">{label}</p>
      {value === undefined ? (
        <Skeleton className="mt-2 h-8 w-20" />
      ) : (
        <p className="mt-2 font-display text-2xl tabular-nums sm:text-3xl">{value}</p>
      )}
      {note && <p className="mt-1 text-xs text-ink-500">{note}</p>}
    </>
  );
  const look = cx('h-full', highlight && 'border-gold-300 bg-gold-50/50');
  if (!onClick) return <Card className={look}>{body}</Card>;
  return (
    <button type="button" onClick={onClick} className="block h-full text-left">
      <Card className={cx(look, 'transition hover:border-gold-300')}>{body}</Card>
    </button>
  );
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="mb-6 overflow-x-auto border-b border-ink-200" role="tablist">
      <div className="flex min-w-max gap-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={value === o.value}
            onClick={() => onChange(o.value)}
            className={cx(
              '-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition',
              value === o.value ? 'border-gold-500 text-ink-950' : 'border-transparent text-ink-500 hover:text-ink-900',
            )}
          >
            {o.label}
            {!!o.count && (
              <span className="rounded-full bg-gold-100 px-1.5 text-xs text-gold-800 tabular-nums">{o.count}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Percent or rupees, with the number. */
export function RateInput({
  type,
  value,
  onChange,
}: {
  type: CommissionType;
  value: number | undefined;
  onChange: (type: CommissionType, value: number | undefined) => void;
}) {
  return (
    <div className="flex gap-2">
      <select
        className="input w-auto"
        aria-label="Commission type"
        value={type}
        onChange={(e) => onChange(e.target.value as CommissionType, value)}
      >
        <option value="PERCENT">% of the sale</option>
        <option value="FIXED">₹ a piece</option>
      </select>
      <input
        className="input min-w-0 flex-1"
        type="number"
        aria-label="Commission"
        min={0}
        max={type === 'PERCENT' ? 100 : undefined}
        step="any"
        value={value ?? ''}
        onChange={(e) => onChange(type, e.target.value === '' ? undefined : Number(e.target.value))}
      />
    </div>
  );
}

export const copy = (text: string, done = 'Copied') =>
  navigator.clipboard.writeText(text).then(
    () => toast.success(done),
    () => toast.error('Could not copy. Select the text and copy it yourself.'),
  );

export function LoadingRows() {
  return (
    <div className="space-y-3 p-5">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}
