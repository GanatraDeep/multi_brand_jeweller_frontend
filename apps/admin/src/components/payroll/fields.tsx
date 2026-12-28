import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { monthLabel, shiftMonth } from '../../lib/people';
import { cx, Field } from '../ui';

/** A number box that lets you clear it or type "8." on the way to 8.33. */
export function NumberInput({
  value,
  onChange,
  nullable,
  className,
  ...rest
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  /** Empty means "not set" instead of 0. */
  nullable?: boolean;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  min?: number;
  max?: number;
  step?: number | 'any';
  'aria-label'?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      min={0}
      step="any"
      {...rest}
      type="number"
      inputMode="decimal"
      className={cx('input', className)}
      value={text ?? (value == null ? '' : String(value))}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value === '' ? (nullable ? null : 0) : Number(e.target.value));
      }}
      onBlur={() => setText(null)}
    />
  );
}

export function NumberField({
  label,
  hint,
  className,
  ...input
}: { label: string; hint?: string; className?: string } & Omit<Parameters<typeof NumberInput>[0], 'className'>) {
  return (
    <Field label={label} hint={hint} className={className}>
      <NumberInput {...input} />
    </Field>
  );
}

export function Stepper({ label, onStep, unit }: { label: string; onStep: (by: 1 | -1) => void; unit: string }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn-secondary size-10 p-0"
        aria-label={`Previous ${unit}`}
        onClick={() => onStep(-1)}
      >
        <ChevronLeft className="size-4" />
      </button>
      <p className="min-w-40 text-center font-display text-xl">{label}</p>
      <button type="button" className="btn-secondary size-10 p-0" aria-label={`Next ${unit}`} onClick={() => onStep(1)}>
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}

export function MonthStepper({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return <Stepper unit="month" label={monthLabel(month)} onStep={(by) => onChange(shiftMonth(month, by))} />;
}
