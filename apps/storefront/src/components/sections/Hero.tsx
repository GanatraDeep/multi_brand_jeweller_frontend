'use client';

import type { HeroSlide } from '@jeweller/api';
import { useEffect, useRef, useState } from 'react';
import { SmartLink } from '../SmartLink';

const HEIGHT = {
  small: 'min-h-[320px] sm:min-h-[380px]',
  medium: 'min-h-[420px] sm:min-h-[520px]',
  large: 'min-h-[520px] sm:min-h-[640px]',
};

/** Full-width slides with text and a button; slides change on their own and by swipe or dots. */
export function Hero({
  slides,
  height = 'large',
  autoplaySeconds = 6,
}: {
  slides: HeroSlide[];
  height?: keyof typeof HEIGHT;
  autoplaySeconds?: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };
  useEffect(() => {
    if (slides.length < 2 || !autoplaySeconds || paused) return;
    const t = setInterval(() => go((active + 1) % slides.length), autoplaySeconds * 1000);
    return () => clearInterval(t);
  }, [active, paused, slides.length, autoplaySeconds]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: pausing autoplay on hover is a convenience only
    <section className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div
        ref={track}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          setActive(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {slides.map((s, i) => {
          const align = s.align ?? 'left';
          return (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: slides have no id
              key={i}
              className={`relative flex w-full shrink-0 snap-start items-center overflow-hidden bg-brand-deep text-white ${HEIGHT[height]}`}
            >
              {s.imageUrl ? (
                <picture>
                  {s.mobileImageUrl && <source media="(max-width: 640px)" srcSet={s.mobileImageUrl} />}
                  <img src={s.imageUrl} alt="" className="absolute inset-0 size-full object-cover" />
                </picture>
              ) : (
                <>
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.22),transparent_55%)]" />
                  <div className="absolute -right-24 -bottom-24 size-[28rem] rounded-full border border-white/10" />
                  <div className="absolute -right-8 -bottom-8 size-[18rem] rounded-full border border-white/10" />
                </>
              )}
              <div
                className="absolute inset-0 bg-black"
                style={{ opacity: (s.imageUrl ? (s.darken ?? 30) : 0) / 100 }}
              />
              <div
                className={`relative mx-auto flex w-full max-w-7xl flex-col px-6 py-16 sm:px-10 ${align === 'center' ? 'items-center text-center' : align === 'right' ? 'items-end text-right' : 'items-start'}`}
              >
                {s.eyebrow && (
                  <p className="text-xs font-semibold tracking-[0.3em] text-white/75 uppercase">{s.eyebrow}</p>
                )}
                {s.heading && (
                  <h1 className="mt-5 max-w-2xl font-display text-4xl leading-[1.05] font-light sm:text-6xl lg:text-7xl">
                    {s.heading}
                  </h1>
                )}
                {s.text && <p className="mt-6 max-w-lg text-base text-white/80 sm:text-lg">{s.text}</p>}
                {s.buttonLabel && (
                  <SmartLink href={s.buttonUrl || '/shop'} className="btn-store-light mt-10 shadow-lg">
                    {s.buttonLabel}
                  </SmartLink>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {slides.length > 1 && (
        <div className="absolute inset-x-0 bottom-5 flex justify-center gap-2">
          {slides.map((_, i) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: slides have no id
              key={i}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={() => go(i)}
              className={`h-1.5 rounded-full transition-all ${i === active ? 'w-8 bg-white' : 'w-3 bg-white/50'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
