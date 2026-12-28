import type { Me, SidebarLayout, SidebarRow } from '@jeweller/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Heading,
  IndentDecrease,
  IndentIncrease,
  ListTree,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { type DragEvent, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { buildSidebar, DEFAULT_SIDEBAR, NAV_BY_KEY, newId, normalizeSidebar } from '../lib/nav';
import { useSession } from '../lib/session';
import { SidebarNav } from './Layout';
import { cx, Drawer, ErrorText, Spinner } from './ui';

/** Whether a link at index i can be tucked under a sub-heading (one exists above it in the same section). */
function canNest(rows: SidebarRow[], i: number) {
  for (let j = i - 1; j >= 0; j--) {
    if (rows[j].t === 's') return true;
    if (rows[j].t === 'h') return false;
  }
  return false;
}

/**
 * Arrange the sidebar: headings start sections, sub-headings start folders inside them,
 * links can be dragged anywhere, renamed, tucked under a sub-heading, or hidden. Saved per person.
 */
export function SidebarEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me } = useSession();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<SidebarLayout>(() => normalizeSidebar(me.preferences?.sidebar, me.isSuperAdmin));
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  useEffect(() => {
    if (open) setDraft(normalizeSidebar(me.preferences?.sidebar, me.isSuperAdmin));
  }, [open, me]);

  const preview = useMemo(() => buildSidebar(draft), [draft]);
  const rows = draft.rows;
  const setRows = (next: SidebarRow[]) => setDraft((d) => ({ ...d, rows: next }));
  const update = (i: number, patch: Partial<SidebarRow>) =>
    setRows(rows.map((r, j) => (j === i ? ({ ...r, ...patch } as SidebarRow) : r)));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= rows.length || from === to) return;
    const next = [...rows];
    const [r] = next.splice(from, 1);
    next.splice(to, 0, r);
    setRows(next);
  };
  const remove = (i: number) => setRows(rows.filter((_, j) => j !== i));
  const add = (t: 'h' | 's') =>
    setRows([{ t, id: newId(), title: t === 'h' ? 'New heading' : 'New sub-heading' }, ...rows]);
  const toggleHidden = (key: string) =>
    setDraft((d) => ({
      ...d,
      hidden: d.hidden.includes(key) ? d.hidden.filter((k) => k !== key) : [...d.hidden, key],
    }));

  const save = useMutation({
    mutationFn: (layout: SidebarLayout | null) => api.auth.setPreferences({ sidebar: layout }),
    onSuccess: (prefs) => {
      qc.setQueryData<Me>(['me'], (m) => (m ? { ...m, preferences: prefs } : m));
      toast.success('Sidebar saved');
      onClose();
    },
  });

  const onDrop = (e: DragEvent, i: number) => {
    e.preventDefault();
    if (dragFrom !== null) move(dragFrom, i);
    setDragFrom(null);
    setDragOver(null);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      wide
      title="Customise sidebar"
      subtitle="Drag to reorder. Headings start a section; sub-headings make a folder that links can sit in. Only you see your layout."
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setDraft(normalizeSidebar(DEFAULT_SIDEBAR, me.isSuperAdmin))}
          >
            <RotateCcw className="size-4" /> Reset to default
          </button>
          <div className="ml-auto flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn-gold" disabled={save.isPending} onClick={() => save.mutate(draft)}>
              {save.isPending ? <Spinner /> : 'Save sidebar'}
            </button>
          </div>
        </div>
      }
    >
      <div className="grid gap-5 md:grid-cols-[1fr_15rem]">
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            <button type="button" className="btn-secondary h-9" onClick={() => add('h')}>
              <Heading className="size-4" /> Add heading
            </button>
            <button type="button" className="btn-secondary h-9" onClick={() => add('s')}>
              <ListTree className="size-4" /> Add sub-heading
            </button>
          </div>
          <ul className="space-y-1.5">
            {rows.map((r, i) => {
              const key = r.t === 'l' ? r.key : r.id;
              const item = r.t === 'l' ? NAV_BY_KEY.get(r.key) : undefined;
              const hidden = r.t === 'l' && draft.hidden.includes(r.key);
              const nested = r.t === 'l' && r.sub && canNest(rows, i);
              return (
                <li
                  key={key}
                  draggable
                  onDragStart={() => setDragFrom(i)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(i);
                  }}
                  onDragEnd={() => {
                    setDragFrom(null);
                    setDragOver(null);
                  }}
                  onDrop={(e) => onDrop(e, i)}
                  className={cx(
                    'flex items-center gap-2 rounded-xl px-2 py-1.5 ring-1 transition',
                    r.t === 'h' && 'mt-3 bg-ink-950 text-white ring-ink-950',
                    r.t === 's' && 'ml-4 bg-gold-50 ring-gold-100',
                    r.t === 'l' && 'bg-white ring-ink-100',
                    nested && 'ml-10',
                    r.t === 'l' && !nested && 'ml-4',
                    hidden && 'opacity-50',
                    dragOver === i && dragFrom !== i && 'ring-2 ring-gold-400',
                    dragFrom === i && 'opacity-40',
                  )}
                >
                  <GripVertical
                    className={cx('size-4 shrink-0 cursor-grab', r.t === 'h' ? 'text-ink-400' : 'text-ink-300')}
                  />
                  {r.t === 'l' ? (
                    <>
                      {item && <item.icon className="size-4 shrink-0 text-ink-400" />}
                      <input
                        aria-label={`Name for ${item?.label}`}
                        className="h-8 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-sm outline-none focus:bg-ivory"
                        placeholder={item?.label}
                        value={r.label ?? ''}
                        onChange={(e) => update(i, { label: e.target.value || undefined })}
                      />
                      {canNest(rows, i) && (
                        <IconBtn
                          label={r.sub ? 'Move out of the sub-heading' : 'Put under the sub-heading above'}
                          onClick={() => update(i, { sub: !r.sub })}
                        >
                          {r.sub ? <IndentDecrease className="size-4" /> : <IndentIncrease className="size-4" />}
                        </IconBtn>
                      )}
                      <IconBtn label={hidden ? 'Show' : 'Hide'} onClick={() => toggleHidden(r.key)}>
                        {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </IconBtn>
                    </>
                  ) : (
                    <>
                      <input
                        aria-label={r.t === 'h' ? 'Heading' : 'Sub-heading'}
                        className={cx(
                          'h-8 min-w-0 flex-1 rounded-lg bg-transparent px-2 outline-none',
                          r.t === 'h'
                            ? 'text-xs font-semibold tracking-[0.15em] uppercase focus:bg-white/10'
                            : 'text-sm font-medium focus:bg-white',
                        )}
                        maxLength={60}
                        value={r.title}
                        onChange={(e) => update(i, { title: e.target.value })}
                      />
                      <IconBtn label="Delete" dark={r.t === 'h'} onClick={() => remove(i)}>
                        <Trash2 className="size-4" />
                      </IconBtn>
                    </>
                  )}
                  <IconBtn label="Move up" dark={r.t === 'h'} onClick={() => move(i, i - 1)}>
                    <ArrowUp className="size-4" />
                  </IconBtn>
                  <IconBtn label="Move down" dark={r.t === 'h'} onClick={() => move(i, i + 1)}>
                    <ArrowDown className="size-4" />
                  </IconBtn>
                </li>
              );
            })}
          </ul>
          <ErrorText error={save.error} />
        </div>
        <div>
          <p className="label">Preview</p>
          <div className="sticky top-0 rounded-2xl bg-ink-950 p-3 text-ink-300">
            <SidebarNav sections={preview} />
          </div>
        </div>
      </div>
    </Drawer>
  );
}

function IconBtn({
  label,
  onClick,
  children,
  dark,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cx(
        'flex size-8 shrink-0 items-center justify-center rounded-lg transition',
        dark ? 'text-ink-400 hover:bg-white/10 hover:text-white' : 'text-ink-400 hover:bg-ivory hover:text-ink-900',
      )}
    >
      {children}
    </button>
  );
}
