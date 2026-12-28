'use client';

import { useState } from 'react';
import { inr } from '@/lib/storeClient';

const label = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** A round number at or above the largest value, for the top line of the chart. */
const niceTop = (n: number) => {
  if (n <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(n));
  return ([1, 2, 2.5, 5, 10].find((m) => m * step >= n) ?? 10) * step;
};

/** One value per day as thin bars, with the numbers on hover and in a table. */
export function DayBars({
  title,
  points,
  money,
}: {
  title: string;
  points: { date: string; value: number }[];
  money?: boolean;
}) {
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const show = (n: number) => (money ? inr(n) : n.toLocaleString('en-IN'));
  const total = points.reduce((s, p) => s + p.value, 0);
  const top = niceTop(Math.max(...points.map((p) => p.value)));
  const active = at === null ? null : points[at];

  return (
    <section className="panel-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-stone-600">{title}</h2>
          <p className="mt-0.5 text-2xl font-semibold">{show(Math.round(total * 100) / 100)}</p>
        </div>
        <button type="button" className="text-xs text-stone-500 underline" onClick={() => setTable(!table)}>
          {table ? 'Show chart' : 'Show table'}
        </button>
      </div>
      {table ? (
        <div className="mt-4 h-44 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sr-only">
              <tr>
                <th>Day</th>
                <th>{title}</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.date} className="border-b border-stone-100">
                  <td className="py-1.5 text-stone-600">{label(p.date)}</td>
                  <td className="py-1.5 text-right tabular-nums">{show(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative mt-4" onPointerLeave={() => setAt(null)}>
          <div className="relative h-36 border-b border-stone-300">
            {[1, 0.5].map((f) => (
              <div key={f} className="absolute inset-x-0 border-t border-stone-100" style={{ bottom: `${f * 100}%` }}>
                <span className="absolute top-0.5 left-0 text-[11px] text-stone-400">{show(top * f)}</span>
              </div>
            ))}
            <div className="absolute inset-0 flex items-end gap-0.5 pl-12">
              {points.map((p, i) => (
                <div
                  key={p.date}
                  className="flex h-full min-w-0 flex-1 items-end justify-center"
                  onPointerEnter={() => setAt(i)}
                  onPointerDown={() => setAt(i)}
                >
                  <div
                    className="w-full max-w-5 rounded-t-[4px] bg-brand transition-opacity"
                    style={{
                      height: p.value > 0 ? `max(3px, ${(p.value / top) * 100}%)` : 0,
                      opacity: at === null || at === i ? 1 : 0.45,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1.5 flex justify-between pl-12 text-[11px] text-stone-500">
            <span>{label(points[0]!.date)}</span>
            <span>{label(points[points.length - 1]!.date)}</span>
          </div>
          {active && (
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 rounded-lg bg-stone-900 px-3 py-1.5 text-center text-xs whitespace-nowrap text-white"
              style={{
                left: `clamp(3rem, calc(3rem + (100% - 3rem) * ${(at! + 0.5) / points.length}), calc(100% - 3rem))`,
              }}
            >
              <strong className="block text-sm font-semibold">{show(active.value)}</strong>
              {label(active.date)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
