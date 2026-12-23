import type { StickerBlock, StickerBlockKey, StickerConfig, StickerTemplate } from '@jeweller/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Bold, Copy, Plus, Star, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { BLOCK_LABELS, PLACEHOLDERS, SAMPLE_STICKER, STICKER_SIZES } from '../lib/stickers';
import { ShippingSticker } from './ShippingSticker';
import { Badge, Card, cx, ErrorText, Field, Segmented, Spinner, Toggle } from './ui';

const FRAMES: { value: StickerBlock['frame']; label: string }[] = [
  { value: 'none', label: 'Plain' },
  { value: 'line', label: 'Line below' },
  { value: 'box', label: 'Box' },
  { value: 'solid', label: 'Black box' },
];
const ALIGNS: { value: StickerBlock['align']; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Centre' },
  { value: 'right', label: 'Right' },
];
const PX_PER_MM = 96 / 25.4;
const PREVIEW_PX = 300;

const newBlock = (key: StickerBlockKey): StickerBlock => ({
  id: key === 'text' ? `text-${Date.now().toString(36)}` : key,
  key,
  show: true,
  size: key === 'barcode' ? 16 : 9,
  bold: false,
  align: 'left',
  half: false,
  frame: 'line',
  title: '',
  text: '',
});

/** Designs for shipping stickers: paper size, what prints, in what order and how it looks, per brand. */
export function StickerDesigner({ templates }: { templates: StickerTemplate[] }) {
  const qc = useQueryClient();
  const { storefronts } = useSession();
  const [id, setId] = useState(templates[0]!.id);
  const selected = templates.find((t) => t.id === id) ?? templates[0]!;
  const [name, setName] = useState(selected.name);
  const [brands, setBrands] = useState(selected.storefrontIds);
  const [config, setConfig] = useState<StickerConfig>(selected.config);
  const [prepaid, setPrepaid] = useState(false);
  useEffect(() => {
    setName(selected.name);
    setBrands(selected.storefrontIds);
    setConfig(selected.config);
  }, [selected]);

  const refresh = () => qc.invalidateQueries({ queryKey: ['sticker-templates'] });
  const body = { name: name.trim() || 'Untitled', config, storefrontIds: brands };
  const save = useMutation({
    mutationFn: () => api.shipping.updateTemplate(selected.id, body),
    onSuccess: () => {
      void refresh();
      toast.success('Sticker design saved');
    },
  });
  const copy = useMutation({
    mutationFn: () => api.shipping.createTemplate({ name: `${body.name} copy`.slice(0, 60), config }),
    onSuccess: async (t) => {
      await refresh();
      setId(t.id);
      toast.success('Saved as a new design');
    },
  });
  const makeDefault = useMutation({
    mutationFn: () => api.shipping.updateTemplate(selected.id, { isDefault: true }),
    onSuccess: () => {
      void refresh();
      toast.success(`${selected.name} is now the default`);
    },
  });
  const remove = useMutation({
    mutationFn: () => api.shipping.removeTemplate(selected.id),
    onSuccess: () => {
      void refresh();
      toast.success('Design deleted');
    },
  });
  const busy = save.isPending || copy.isPending || makeDefault.isPending || remove.isPending;

  const set = (patch: Partial<StickerConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const setBlock = (i: number, patch: Partial<StickerBlock>) =>
    set({ blocks: config.blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const move = (i: number, by: -1 | 1) => {
    const blocks = [...config.blocks];
    [blocks[i], blocks[i + by]] = [blocks[i + by]!, blocks[i]!];
    set({ blocks });
  };
  const missing = (Object.keys(BLOCK_LABELS) as StickerBlockKey[]).filter(
    (k) => k === 'text' || !config.blocks.some((b) => b.key === k),
  );
  const size =
    STICKER_SIZES.find(
      ({ config: c }) => c.widthMm === config.widthMm && c.heightMm === config.heightMm && c.sheet === config.sheet,
    )?.label ?? 'custom';
  const scale = Math.min(1.2, PREVIEW_PX / (config.widthMm * PX_PER_MM));
  const brand = storefronts.find((s) => s.id === brands[0]) ?? storefronts[0];
  const sample = useMemo(
    () => ({
      ...SAMPLE_STICKER,
      brand: { name: brand?.name ?? 'Your brand', logoUrl: brand?.theme.logoUrl ?? null },
      collect: prepaid ? 0 : SAMPLE_STICKER.collect,
    }),
    [brand, prepaid],
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setId(t.id)}
              className={cx(
                'flex items-center gap-1.5 rounded-full px-4 py-2 text-sm whitespace-nowrap ring-1 transition',
                t.id === selected.id
                  ? 'bg-ink-900 text-white ring-ink-900'
                  : 'bg-white text-ink-700 ring-ink-200 hover:ring-ink-400',
              )}
            >
              {t.isDefault && <Star className="size-3.5 fill-current text-gold-400" />}
              {t.name}
            </button>
          ))}
        </div>

        <Card title="Paper">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Design name">
              <input className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Sticker size">
              <select
                className="input"
                value={size}
                onChange={(e) => {
                  const p = STICKER_SIZES.find((x) => x.label === e.target.value);
                  if (p) set(p.config);
                }}
              >
                {STICKER_SIZES.map((p) => (
                  <option key={p.label}>{p.label}</option>
                ))}
                <option value="custom">Custom size</option>
              </select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['widthMm', 'Width mm', 40, 210],
                  ['heightMm', 'Height mm', 30, 297],
                  ['paddingMm', 'Margin mm', 0, 15],
                ] as const
              ).map(([key, label, min, max]) => (
                <Field key={key} label={label}>
                  <input
                    className="input"
                    type="number"
                    min={min}
                    max={max}
                    value={config[key]}
                    onChange={(e) => set({ [key]: Number(e.target.value) })}
                  />
                </Field>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prints on">
                <select
                  className="input"
                  value={config.sheet}
                  onChange={(e) => set({ sheet: e.target.value as StickerConfig['sheet'] })}
                >
                  <option value="roll">One per page or roll</option>
                  <option value="a4">A4 sheet</option>
                </select>
              </Field>
              {config.sheet === 'a4' && (
                <Field label="Across">
                  <input
                    className="input"
                    type="number"
                    min="1"
                    max="4"
                    value={config.columns}
                    onChange={(e) => set({ columns: Number(e.target.value) })}
                  />
                </Field>
              )}
            </div>
            <Field label="Font">
              <select
                className="input"
                value={config.font}
                onChange={(e) => set({ font: e.target.value as StickerConfig['font'] })}
              >
                <option value="sans">Clean sans</option>
                <option value="serif">Elegant serif</option>
                <option value="mono">Typewriter</option>
              </select>
            </Field>
            <Field label="Barcode holds">
              <select
                className="input"
                value={config.barcodeOf}
                onChange={(e) => set({ barcodeOf: e.target.value as StickerConfig['barcodeOf'] })}
              >
                <option value="tracking">Tracking number, else order number</option>
                <option value="order">Always the order number</option>
              </select>
            </Field>
            <Toggle label="Border around the sticker" checked={config.border} onChange={(border) => set({ border })} />
          </div>
        </Card>

        <Card title="Brands that use this design">
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {storefronts.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-gold-500"
                  checked={brands.includes(s.id)}
                  onChange={(e) => setBrands(e.target.checked ? [...brands, s.id] : brands.filter((x) => x !== s.id))}
                />
                {s.name}
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-500">Brands ticked on no design print with the default one.</p>
        </Card>

        <Card
          title="What prints"
          action={<span className="text-xs text-ink-400">Tick to show, arrows to reorder</span>}
        >
          <ul className="space-y-2">
            {config.blocks.map((b, i) => (
              <li
                key={b.id}
                className={cx(
                  'rounded-xl border p-3',
                  b.show ? 'border-ink-200 bg-white' : 'border-dashed border-ink-200 bg-ivory',
                )}
              >
                <div className="flex items-center gap-2">
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-gold-500"
                      checked={b.show}
                      onChange={(e) => setBlock(i, { show: e.target.checked })}
                    />
                    <span>
                      <span className="font-medium">{BLOCK_LABELS[b.key].label}</span>
                      <span className="block text-xs text-ink-500">{BLOCK_LABELS[b.key].note}</span>
                    </span>
                  </label>
                  <button
                    type="button"
                    className="btn-ghost size-9 px-0"
                    aria-label={`Move ${BLOCK_LABELS[b.key].label} up`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost size-9 px-0"
                    aria-label={`Move ${BLOCK_LABELS[b.key].label} down`}
                    disabled={i === config.blocks.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </button>
                  {b.key === 'text' && (
                    <button
                      type="button"
                      className="btn-ghost size-9 px-0 hover:text-red-600"
                      aria-label="Delete text"
                      disabled={config.blocks.length === 1}
                      onClick={() => set({ blocks: config.blocks.filter((_, j) => j !== i) })}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                {b.show && (
                  <div className="mt-3 space-y-3">
                    {(b.key === 'text' || b.key === 'from') && (
                      <Field
                        label={b.key === 'text' ? 'Text' : 'Address to print'}
                        hint={
                          b.key === 'text'
                            ? `Fills in by itself: ${Object.keys(PLACEHOLDERS)
                                .map((k) => `{${k}}`)
                                .join(' ')}`
                            : "Empty prints the company's name, address and phone from its billing details"
                        }
                      >
                        <textarea
                          className="input"
                          rows={2}
                          maxLength={500}
                          value={b.text}
                          onChange={(e) => setBlock(i, { text: e.target.value })}
                        />
                      </Field>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className="input h-9 w-40"
                        placeholder="Small heading"
                        aria-label="Small heading"
                        maxLength={40}
                        value={b.title}
                        onChange={(e) => setBlock(i, { title: e.target.value })}
                      />
                      <label className="flex items-center gap-1.5 text-xs text-ink-500">
                        {b.key === 'barcode' ? 'Height mm' : 'Size pt'}
                        <input
                          className="input h-9 w-16 px-2 text-center"
                          type="number"
                          min="4"
                          max="60"
                          value={b.size}
                          onChange={(e) => setBlock(i, { size: Number(e.target.value) })}
                        />
                      </label>
                      <select
                        className="input h-9 w-auto py-0"
                        aria-label="Alignment"
                        value={b.align}
                        onChange={(e) => setBlock(i, { align: e.target.value as StickerBlock['align'] })}
                      >
                        {ALIGNS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <select
                        className="input h-9 w-auto py-0"
                        aria-label="Frame"
                        value={b.frame}
                        onChange={(e) => setBlock(i, { frame: e.target.value as StickerBlock['frame'] })}
                      >
                        {FRAMES.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={cx(
                          'flex size-9 items-center justify-center rounded-lg ring-1',
                          b.bold ? 'bg-ink-900 text-white ring-ink-900' : 'text-ink-500 ring-ink-200',
                        )}
                        aria-label="Bold"
                        aria-pressed={b.bold}
                        onClick={() => setBlock(i, { bold: !b.bold })}
                      >
                        <Bold className="size-4" />
                      </button>
                      <label className="flex items-center gap-1.5 text-xs text-ink-500">
                        <input
                          type="checkbox"
                          className="accent-gold-500"
                          checked={b.half}
                          onChange={(e) => setBlock(i, { half: e.target.checked })}
                        />
                        Half width
                      </label>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {config.blocks.length < 20 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {missing.map((k) => (
                <button
                  key={k}
                  type="button"
                  className="btn-secondary h-9"
                  onClick={() => set({ blocks: [...config.blocks, newBlock(k)] })}
                >
                  <Plus className="size-4" /> {BLOCK_LABELS[k].label}
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <Card title="Preview" action={selected.isDefault ? <Badge tone="gold">Default</Badge> : undefined}>
          <div className="mb-3">
            <Segmented
              value={prepaid ? 'prepaid' : 'cod'}
              onChange={(v) => setPrepaid(v === 'prepaid')}
              options={[
                { value: 'cod', label: 'COD order' },
                { value: 'prepaid', label: 'Prepaid' },
              ]}
            />
          </div>
          <div
            className="mx-auto overflow-hidden ring-1 ring-ink-200"
            style={{ width: config.widthMm * PX_PER_MM * scale, height: config.heightMm * PX_PER_MM * scale }}
          >
            <div className="w-fit origin-top-left" style={{ transform: `scale(${scale})` }}>
              <ShippingSticker config={config} sticker={sample} />
            </div>
          </div>
          <p className="mt-3 text-xs text-ink-500">
            A made-up order. Prints at {config.widthMm} × {config.heightMm} mm.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="btn-gold col-span-2" disabled={busy} onClick={() => save.mutate()}>
              {save.isPending ? <Spinner /> : 'Save design'}
            </button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => copy.mutate()}>
              <Copy className="size-4" /> Save as new
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy || selected.isDefault}
              onClick={() => makeDefault.mutate()}
            >
              <Star className="size-4" /> Make default
            </button>
            {!selected.isDefault && (
              <button type="button" className="btn-danger col-span-2" disabled={busy} onClick={() => remove.mutate()}>
                <Trash2 className="size-4" /> Delete this design
              </button>
            )}
          </div>
          <ErrorText error={save.error ?? copy.error ?? makeDefault.error ?? remove.error} />
        </Card>
      </div>
    </div>
  );
}
