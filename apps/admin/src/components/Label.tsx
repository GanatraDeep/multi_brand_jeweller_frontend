import type { LabelConfig, LabelField } from '@jeweller/api';
import type { CSSProperties } from 'react';
import type { LabelItem } from '../lib/labels';
import { Barcode } from './Barcode';

const inr = (n: number) => `${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function fieldText(f: LabelField, item: LabelItem, config: LabelConfig, brandName?: string): string | null {
  const price = config.priceStorefrontId ? item.prices.get(config.priceStorefrontId) : undefined;
  const prefix = f.text ? `${f.text} ` : '';
  switch (f.key) {
    case 'name':
      return item.name;
    case 'sku':
      return `${prefix}${item.sku}`;
    case 'variant':
      return item.variant ? `${prefix}${item.variant}` : null;
    case 'category':
      return `${prefix}${item.category}`;
    case 'brand':
      return brandName ?? null;
    case 'price':
      return price ? `${f.text ?? '₹'}${inr(price.price)}` : null;
    case 'mrp':
      return price ? `${f.text ?? 'MRP'} ₹${inr(price.mrp)}` : null;
    case 'text':
      return f.text || null;
    default:
      return null;
  }
}

/** One barcode label at its real printed size (millimetres and points). */
export function Label({ config, item, brandName }: { config: LabelConfig; item: LabelItem; brandName?: string }) {
  const style: CSSProperties = {
    width: `${config.widthMm}mm`,
    height: `${config.heightMm}mm`,
    padding: `${config.paddingMm}mm`,
    textAlign: config.align,
    alignItems: config.align === 'center' ? 'center' : 'flex-start',
  };
  return (
    <div
      className="label-box flex flex-col justify-evenly overflow-hidden bg-white leading-[1.1] text-black"
      style={style}
    >
      {config.fields
        .filter((f) => f.show)
        .map((f) => {
          if (f.key === 'barcode') {
            return (
              <div key="barcode" className="flex w-full min-h-0 flex-col items-center">
                <Barcode value={item.sku} className="w-full" style={{ height: `${f.size}mm` }} />
                {f.showCode !== false && (
                  <span className="font-mono tracking-wider" style={{ fontSize: '6.5pt', marginTop: '0.4mm' }}>
                    {item.sku}
                  </span>
                )}
              </div>
            );
          }
          const text = fieldText(f, item, config, brandName);
          if (!text) return null;
          return (
            <span
              key={f.key}
              className={`block w-full overflow-hidden text-ellipsis ${f.key === 'name' ? 'line-clamp-2' : 'whitespace-nowrap'}`}
              style={{ fontSize: `${f.size}pt`, fontWeight: f.bold ? 700 : 400 }}
            >
              {text}
            </span>
          );
        })}
    </div>
  );
}
