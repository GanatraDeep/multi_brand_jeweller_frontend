import type { Sticker, StickerBlock, StickerConfig } from '@jeweller/api';
import type { CSSProperties, ReactNode } from 'react';
import { formatDate } from '../lib/format';
import { fillText, toRows } from '../lib/stickers';
import { Barcode } from './Barcode';
import { FitBox } from './FitBox';
import { cx } from './ui';

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const FONTS = { sans: 'font-sans', serif: 'font-display', mono: 'font-mono' };
const BORDER_MM = 0.3;

function content(b: StickerBlock, s: Sticker, parcel: number, config: StickerConfig): ReactNode {
  switch (b.key) {
    case 'brand':
      return (
        <span className="inline-flex items-center gap-[0.4em]">
          {s.brand.logoUrl && <img src={s.brand.logoUrl} alt="" className="h-[2em] w-auto object-contain" />}
          {s.brand.name}
        </span>
      );
    case 'to':
      return (
        <>
          <span className="block text-[1.15em] font-bold">{s.to.name}</span>
          <span className="block">{[s.to.line1, s.to.line2, s.to.landmark].filter(Boolean).join(', ')}</span>
          <span className="block">
            {s.to.city}, {s.to.state}
          </span>
          <span className="block text-[1.15em] font-bold">PIN {s.to.pincode}</span>
          {s.to.phone && <span className="block font-bold">Ph {s.to.phone}</span>}
        </>
      );
    case 'from':
      if (b.text.trim()) return <span className="whitespace-pre-line">{fillText(b.text, s)}</span>;
      return (
        <>
          <span className="block font-bold">{s.from.name}</span>
          {s.from.address && <span className="block whitespace-pre-line">{s.from.address}</span>}
          <span className="block">
            {[s.from.state, s.from.phone && `Ph ${s.from.phone}`].filter(Boolean).join(' · ')}
          </span>
          {s.from.gstin && <span className="block">GSTIN {s.from.gstin}</span>}
        </>
      );
    case 'payment':
      if (s.collect <= 0) return 'PREPAID';
      // The whole amount is collected once, with the first parcel.
      return parcel === 1 ? `COD ${inr(s.collect)}` : 'COD, collected with parcel 1';
    case 'order':
      return (
        <>
          <span className="block font-bold">{s.number}</span>
          <span className="block">{formatDate(s.date)}</span>
        </>
      );
    case 'barcode': {
      const code = (config.barcodeOf === 'tracking' && s.trackingNumber) || s.number;
      return (
        <>
          <Barcode value={code} className="block w-full" style={{ height: `${b.size}mm` }} />
          <span className="mt-[0.5mm] block font-mono tracking-wider" style={{ fontSize: '9pt' }}>
            {code}
          </span>
        </>
      );
    }
    case 'courier':
      if (!s.courier && !s.trackingNumber) return null;
      return (
        <>
          {s.courier && <span className="block font-bold">{s.courier}</span>}
          {s.trackingNumber && <span className="block font-mono">{s.trackingNumber}</span>}
        </>
      );
    case 'items': {
      const more = s.skus - s.items.length;
      return (
        <>
          {s.items.map((i, n) => (
            <span key={n} className="flex justify-between gap-2">
              <span className="truncate">
                {i.sku} {i.name}
              </span>
              <span>× {i.quantity}</span>
            </span>
          ))}
          <span className="block font-bold">
            {more > 0 && `and ${more} more SKUs · `}
            {s.pieces} piece{s.pieces === 1 ? '' : 's'}
          </span>
        </>
      );
    }
    case 'parcel':
      return (
        <>
          {s.packageWeight !== null && <span className="block">{s.packageWeight} kg</span>}
          <span className="block">
            Parcel {parcel} of {s.packageCount}
          </span>
        </>
      );
    case 'text':
      return b.text.trim() ? <span className="whitespace-pre-line">{fillText(b.text, s)}</span> : null;
  }
}

function Block({
  b,
  sticker,
  parcel,
  config,
}: {
  b: StickerBlock;
  sticker: Sticker;
  parcel: number;
  config: StickerConfig;
}) {
  const body = content(b, sticker, parcel, config);
  if (!body) return null;
  const style: CSSProperties = {
    fontSize: b.key === 'barcode' ? '9pt' : `${b.size}pt`,
    fontWeight: b.bold ? 700 : 400,
    textAlign: b.align,
  };
  return (
    <div
      className={cx(
        'min-w-0 leading-[1.25] break-words',
        b.frame === 'box' && 'rounded-[1mm] border border-black p-[1.5mm]',
        b.frame === 'solid' && 'rounded-[1mm] bg-black p-[1.5mm] text-white [print-color-adjust:exact]',
      )}
      style={style}
    >
      {b.title && <span className="block text-[7pt] font-normal tracking-wide uppercase">{b.title}</span>}
      {body}
    </div>
  );
}

/** One shipping sticker at its printed size. Long addresses shrink the text a little instead of being cut off. */
export function ShippingSticker({
  config,
  sticker,
  parcel = 1,
}: {
  config: StickerConfig;
  sticker: Sticker;
  parcel?: number;
}) {
  const rows = toRows(config.blocks.filter((b) => b.show && content(b, sticker, parcel, config)));
  const edge = config.border ? BORDER_MM * 2 : 0;
  return (
    <div
      className={cx('sticker-box overflow-hidden bg-white text-black', FONTS[config.font])}
      style={{
        width: `${config.widthMm}mm`,
        height: `${config.heightMm}mm`,
        padding: `${config.paddingMm}mm`,
        border: config.border ? `${BORDER_MM}mm solid black` : undefined,
      }}
    >
      <FitBox
        heightMm={config.heightMm - config.paddingMm * 2 - edge}
        className="flex flex-col justify-between gap-[1.5mm]"
      >
        {rows.map((row) => (
          <div
            key={row[0]!.id}
            className={cx(
              'grid gap-[2mm]',
              row.length === 2 && 'grid-cols-2',
              row.some((b) => b.frame === 'line') && 'border-b border-black pb-[1.5mm] last:border-b-0 last:pb-0',
            )}
          >
            {row.map((b) => (
              <Block key={b.id} b={b} sticker={sticker} parcel={parcel} config={config} />
            ))}
          </div>
        ))}
      </FitBox>
    </div>
  );
}
