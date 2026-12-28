import { cx } from './ui';

export const PRODUCT_NAME = 'Ratnakosh';
export const PRODUCT_TAGLINE = 'Multi-brand jewellery suite';

/** Product mark: a faceted gem. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        'flex items-center justify-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950',
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-[60%]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3h12l4 6-10 12L2 9l4-6Z" />
        <path d="M2 9h20M9 3 7.5 9 12 21M15 3l1.5 6L12 21" />
      </svg>
    </div>
  );
}

/** Support and development credits, Ramira first. */
export function Credits({ tone = 'dark', className }: { tone?: 'dark' | 'light'; className?: string }) {
  const link = tone === 'dark' ? 'text-gold-300 hover:text-gold-100' : 'text-gold-600 hover:text-gold-700';
  return (
    <p className={cx('text-[11px] leading-relaxed', tone === 'dark' ? 'text-ink-400' : 'text-ink-400', className)}>
      Support &amp; managed by{' '}
      <a href="https://ramira.in" target="_blank" rel="noreferrer" className={cx('font-medium', link)}>
        Ramira
      </a>
      <br />
      Developed by{' '}
      <a href="https://divtech.in" target="_blank" rel="noreferrer" className={cx('font-medium', link)}>
        Div Tech
      </a>{' '}
      – Technology &amp; IT Solutions
    </p>
  );
}
