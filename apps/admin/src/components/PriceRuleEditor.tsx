import type { PriceRule, PriceStepOp } from '@jeweller/api';
import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Toggle } from './ui';

/** A rule while it is edited: numbers stay text, so a box can be empty. */
export interface RuleDraft {
  bands: { upTo: string; steps: { op: PriceStepOp; value: string }[] }[];
  roundTo: string;
  roundMode: PriceRule['round']['mode'];
}

const OPS: { value: PriceStepOp; label: string }[] = [
  { value: 'ADD', label: 'Add ₹' },
  { value: 'SUBTRACT', label: 'Take off ₹' },
  { value: 'ADD_PERCENT', label: 'Add %' },
  { value: 'SUBTRACT_PERCENT', label: 'Take off %' },
];
const ROUNDING = ['0', '1', '5', '10', '50', '100'];

export const newRule = (): RuleDraft => ({
  bands: [{ upTo: '', steps: [{ op: 'ADD', value: '' }] }],
  roundTo: '0',
  roundMode: 'NEAREST',
});

export const toRuleDraft = (r: PriceRule): RuleDraft => ({
  bands: r.bands.map((b) => ({
    upTo: b.upTo === null ? '' : String(b.upTo),
    steps: b.steps.map((s) => ({ op: s.op, value: String(s.value) })),
  })),
  roundTo: String(r.round.to),
  roundMode: r.round.mode,
});

/** Empty steps are dropped; the last range always covers every higher price. */
export const fromRuleDraft = (d: RuleDraft): PriceRule => ({
  bands: d.bands.map((b, i) => ({
    upTo: i === d.bands.length - 1 ? null : Number(b.upTo),
    steps: b.steps.filter((s) => s.value !== '').map((s) => ({ op: s.op, value: Number(s.value) })),
  })),
  round: { to: Number(d.roundTo), mode: d.roundMode },
});

/** Why a rule can't be saved yet, or null. */
export function ruleProblem(d: RuleDraft): string | null {
  let last = 0;
  for (const b of d.bands.slice(0, -1)) {
    if (!(Number(b.upTo) > last)) return 'each price range must end higher than the one before it';
    last = Number(b.upTo);
  }
  const tooMuch = d.bands.some((b) => b.steps.some((s) => s.op === 'SUBTRACT_PERCENT' && Number(s.value) > 100));
  return tooMuch ? "you can't take off more than 100%" : null;
}

export function PriceRuleEditor({
  title,
  hint,
  rule,
  onChange,
  result,
}: {
  title: ReactNode;
  hint: string;
  rule: RuleDraft | null;
  onChange: (r: RuleDraft | null) => void;
  /** The price this rule gives for the example, already formatted. */
  result: string | null;
}) {
  const setBand = (i: number, patch: Partial<RuleDraft['bands'][number]>) =>
    rule && onChange({ ...rule, bands: rule.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const addRange = () => {
    if (!rule) return;
    const last = rule.bands[rule.bands.length - 1];
    onChange({ ...rule, bands: [...rule.bands.slice(0, -1), { upTo: '', steps: last.steps }, last] });
  };
  return (
    <div className="rounded-xl border border-ink-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <Toggle checked={!!rule} onChange={(on) => onChange(on ? newRule() : null)} label={title} hint={hint} />
        {result && <span className="font-display text-lg text-ink-950 tabular-nums">{result}</span>}
      </div>
      {rule && (
        <div className="mt-4 space-y-3 sm:pl-12">
          {rule.bands.map((b, i) => {
            const lastBand = i === rule.bands.length - 1;
            return (
              <div key={i} className={rule.bands.length > 1 ? 'rounded-xl bg-ivory p-3' : undefined}>
                {rule.bands.length > 1 && (
                  <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-600">
                    {lastBand ? (
                      <span className="flex-1">Any higher price</span>
                    ) : (
                      <label className="flex flex-1 items-center gap-2">
                        Base price up to ₹
                        <input
                          className="input h-8 w-24"
                          type="number"
                          min="0"
                          step="0.01"
                          value={b.upTo}
                          onChange={(e) => setBand(i, { upTo: e.target.value })}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      className="btn-ghost size-7 px-0"
                      aria-label="Remove this price range"
                      onClick={() => onChange({ ...rule, bands: rule.bands.filter((_, j) => j !== i) })}
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {b.steps.map((s, k) => {
                    const setStep = (patch: Partial<typeof s>) =>
                      setBand(i, { steps: b.steps.map((x, j) => (j === k ? { ...x, ...patch } : x)) });
                    return (
                      <div key={k} className="flex items-center gap-1.5">
                        {k > 0 && <span className="text-xs text-ink-400">then</span>}
                        <select
                          className="input h-9 w-auto"
                          aria-label="What to do"
                          value={s.op}
                          onChange={(e) => setStep({ op: e.target.value as PriceStepOp })}
                        >
                          {OPS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                        <input
                          className="input h-9 w-24"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          aria-label="Amount"
                          value={s.value}
                          onChange={(e) => setStep({ value: e.target.value })}
                        />
                        <button
                          type="button"
                          className="text-ink-400 hover:text-red-600"
                          aria-label="Remove this step"
                          onClick={() => setBand(i, { steps: b.steps.filter((_, j) => j !== k) })}
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    );
                  })}
                  {!b.steps.length && <span className="text-sm text-ink-500">Same as the base price</span>}
                  {b.steps.length < 5 && (
                    <button
                      type="button"
                      className="text-sm font-medium text-gold-600 hover:text-gold-700"
                      onClick={() => setBand(i, { steps: [...b.steps, { op: 'ADD', value: '' }] })}
                    >
                      + step
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-600">
            <span className="flex items-center gap-2">
              Round
              <select
                className="input h-9 w-auto"
                aria-label="Round to"
                value={rule.roundTo}
                onChange={(e) => onChange({ ...rule, roundTo: e.target.value })}
              >
                {[...new Set([...ROUNDING, rule.roundTo])].map((r) => (
                  <option key={r} value={r}>
                    {r === '0' ? 'No rounding' : `to ₹${r}`}
                  </option>
                ))}
              </select>
              {rule.roundTo !== '0' && (
                <select
                  className="input h-9 w-auto"
                  aria-label="Rounding direction"
                  value={rule.roundMode}
                  onChange={(e) => onChange({ ...rule, roundMode: e.target.value as RuleDraft['roundMode'] })}
                >
                  <option value="NEAREST">nearest</option>
                  <option value="UP">always up</option>
                  <option value="DOWN">always down</option>
                </select>
              )}
            </span>
            {rule.bands.length < 10 && (
              <button
                type="button"
                className="inline-flex items-center gap-1 font-medium text-gold-600 hover:text-gold-700"
                onClick={addRange}
              >
                <Plus className="size-3.5" /> Different rule by price range
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
