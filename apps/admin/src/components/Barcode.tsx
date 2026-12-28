import JsBarcode from 'jsbarcode';
import { useEffect, useRef } from 'react';

/**
 * Code 128 barcode of a SKU, stretched to fill its box. Code 128 holds letters, digits
 * and dashes, and every USB or Bluetooth barcode gun reads it out of the box.
 * The human-readable code is printed by the label itself, so it never stretches.
 */
export function Barcode({
  value,
  className,
  style,
}: {
  value: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    try {
      JsBarcode(svg, value, {
        format: 'CODE128',
        height: 60,
        width: 2,
        margin: 0,
        displayValue: false,
        background: 'transparent',
      });
      const w = svg.getAttribute('width');
      const h = svg.getAttribute('height');
      svg.setAttribute('viewBox', `0 0 ${Number.parseFloat(w ?? '0')} ${Number.parseFloat(h ?? '0')}`);
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.setAttribute('preserveAspectRatio', 'none');
    } catch {
      // Characters Code 128 can't encode: leave the space blank rather than crash the page.
    }
  }, [value]);
  return <svg ref={ref} className={className} style={style} role="img" aria-label={`Barcode ${value}`} />;
}
