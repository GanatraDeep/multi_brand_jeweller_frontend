import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';

const PX_PER_MM = 96 / 25.4;
const MIN_ZOOM = 0.5;

/**
 * Print content that must fit a given height: it is shrunk just enough when it is too tall, and stretched to
 * the full height when it is short, so `mt-auto` children sit at the foot of the paper.
 */
export function FitBox({
  heightMm,
  className,
  children,
}: {
  heightMm: number;
  className?: string;
  children: ReactNode;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const room = heightMm * PX_PER_MM;

  const fit = () => {
    const box = outer.current;
    const el = inner.current;
    if (!box || !el) return;
    el.style.minHeight = '0';
    let zoom = 1;
    el.style.zoom = '1';
    while (box.offsetHeight > room && zoom > MIN_ZOOM) {
      zoom = Math.max(MIN_ZOOM, Math.min(zoom - 0.02, zoom * Math.sqrt(room / box.offsetHeight)));
      el.style.zoom = String(zoom);
    }
    el.style.minHeight = `${Math.floor(room / zoom) - 1}px`;
  };
  // Runs after every render: any change to the content can change its height.
  useLayoutEffect(fit);
  // Text widths change once the web fonts arrive.
  useEffect(() => {
    let live = true;
    void document.fonts?.ready.then(() => live && fit());
    return () => {
      live = false;
    };
  }, []);

  return (
    <div ref={outer}>
      <div ref={inner} className={className}>
        {children}
      </div>
    </div>
  );
}
