import type { Me } from '@jeweller/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { CARDS, DEFAULT_LAYOUT, type Layout, PANELS, PERIODS } from '../lib/dashboard';
import { cx, Drawer, ErrorText, Segmented, Spinner, Toggle } from './ui';

/** Pick which cards and panels the dashboard shows and in what order. Saved per person. */
export function DashboardEditor({
  open,
  layout,
  onClose,
  onSaved,
}: {
  open: boolean;
  layout: Layout;
  onClose: () => void;
  onSaved: (layout: Layout) => void;
}) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(layout);
  useEffect(() => {
    if (open) setDraft(layout);
  }, [open, layout]);

  const save = useMutation({
    mutationFn: () => api.auth.setPreferences({ dashboard: draft }),
    onSuccess: (preferences) => {
      qc.setQueryData<Me>(['me'], (m) => (m ? { ...m, preferences } : m));
      toast.success('Dashboard saved');
      onSaved(draft);
      onClose();
    },
  });

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Customise dashboard"
      subtitle="Switch things on or off and drag them into your order. Only you see your layout."
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-ghost" onClick={() => setDraft(DEFAULT_LAYOUT)}>
            <RotateCcw className="size-4" /> Reset to default
          </button>
          <div className="ml-auto flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn-gold" disabled={save.isPending} onClick={() => save.mutate()}>
              {save.isPending ? <Spinner /> : 'Save dashboard'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-7">
        <section>
          <h3 className="label">Opens with</h3>
          <Segmented value={draft.days} onChange={(days) => setDraft({ ...draft, days })} options={PERIODS} />
        </section>
        <Picker
          title="Cards"
          items={CARDS}
          chosen={draft.cards}
          onChange={(cards) => setDraft((d) => ({ ...d, cards }))}
        />
        <Picker
          title="Panels"
          items={PANELS}
          chosen={draft.panels}
          onChange={(panels) => setDraft((d) => ({ ...d, panels }))}
        />
        <ErrorText error={save.error} />
      </div>
    </Drawer>
  );
}

function Picker<K extends string>({
  title,
  items,
  chosen,
  onChange,
}: {
  title: string;
  items: readonly { key: K; label: string; about: string }[];
  chosen: K[];
  onChange: (keys: K[]) => void;
}) {
  const [dragging, setDragging] = useState<K | null>(null);
  const [over, setOver] = useState<K | null>(null);
  const move = (key: K, to: number) => {
    if (to < 0 || to >= chosen.length) return;
    const next = chosen.filter((k) => k !== key);
    next.splice(to, 0, key);
    onChange(next);
  };
  const rows = [...chosen.map((k) => items.find((i) => i.key === k)!), ...items.filter((i) => !chosen.includes(i.key))];
  return (
    <section>
      <h3 className="label">{title}</h3>
      <ul className="space-y-1.5">
        {rows.map((item) => {
          const at = chosen.indexOf(item.key);
          const on = at >= 0;
          return (
            <li
              key={item.key}
              draggable={on}
              onDragStart={() => setDragging(item.key)}
              onDragOver={(e) => {
                if (!on || !dragging) return;
                e.preventDefault();
                setOver(item.key);
              }}
              onDragEnd={() => {
                setDragging(null);
                setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging && on) move(dragging, at);
                setDragging(null);
                setOver(null);
              }}
              className={cx(
                'flex items-center gap-2 rounded-xl px-2 py-2 ring-1 transition',
                on ? 'bg-white ring-ink-200' : 'ring-ink-100',
                over === item.key && dragging !== item.key && 'ring-2 ring-gold-400',
                dragging === item.key && 'opacity-40',
              )}
            >
              <GripVertical className={cx('size-4 shrink-0', on ? 'cursor-grab text-ink-300' : 'invisible')} />
              <div className="min-w-0 flex-1">
                <Toggle
                  checked={on}
                  label={item.label}
                  hint={item.about}
                  onChange={(v) => onChange(v ? [...chosen, item.key] : chosen.filter((k) => k !== item.key))}
                />
              </div>
              {on && (
                <>
                  <MoveButton
                    label={`Move ${item.label} up`}
                    disabled={at === 0}
                    onClick={() => move(item.key, at - 1)}
                  >
                    <ArrowUp className="size-4" />
                  </MoveButton>
                  <MoveButton
                    label={`Move ${item.label} down`}
                    disabled={at === chosen.length - 1}
                    onClick={() => move(item.key, at + 1)}
                  >
                    <ArrowDown className="size-4" />
                  </MoveButton>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MoveButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-400 transition hover:bg-ivory hover:text-ink-900 disabled:opacity-25"
    >
      {children}
    </button>
  );
}
