import type { StoreDesign } from '@jeweller/api';
import type { CSSProperties } from 'react';

const BUNDLED = new Set(['Fraunces', 'Inter']);

/** Google Fonts stylesheet for fonts not bundled with the app, or null. */
export function fontHref(d: StoreDesign) {
  const families = [d.fonts.heading, d.fonts.body].filter((f, i, all) => !BUNDLED.has(f) && all.indexOf(f) === i);
  if (!families.length) return null;
  const q = families.map((f) => `family=${f.replaceAll(' ', '+')}:wght@300;400;500;600;700`).join('&');
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

const fontStack = (f: string) => (BUNDLED.has(f) ? `"${f} Variable"` : `"${f}"`);

/** CSS variables that carry the brand's design into every component. */
export function themeStyle(d: StoreDesign): CSSProperties {
  const radius = d.corners === 'sharp' ? '0px' : d.corners === 'round' ? '1.75rem' : '1rem';
  const btn: Record<string, string> =
    d.buttons === 'outline'
      ? {
          '--btn-bg': 'transparent',
          '--btn-fg': d.colors.primary,
          '--btn-border': d.colors.primary,
          '--btn-radius': radius,
        }
      : d.buttons === 'solid'
        ? { '--btn-radius': d.corners === 'sharp' ? '0px' : '0.6rem' }
        : { '--btn-radius': '9999px' };
  const vars: Record<string, string> = {
    '--brand-primary': d.colors.primary,
    '--brand-accent': d.colors.accent,
    '--store-bg': d.colors.background,
    '--store-text': d.colors.text,
    '--heading-font': fontStack(d.fonts.heading),
    '--body-font': fontStack(d.fonts.body),
    '--store-radius': radius,
    ...btn,
  };
  return vars as CSSProperties;
}

/** Internal links stay in the app; anything with a scheme opens as-is. */
export const isExternal = (url: string) => /^(https?:|mailto:|tel:)/i.test(url);
