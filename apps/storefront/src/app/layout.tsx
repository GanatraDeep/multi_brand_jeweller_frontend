import type { Metadata } from 'next';
import Link from 'next/link';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { BagProvider } from '@/components/bag/BagProvider';
import { HeaderActions } from '@/components/bag/HeaderActions';
import { OutsidePanel } from '@/components/affiliate/OutsidePanel';
import { RefCapture } from '@/components/affiliate/RefCapture';
import { Announcement } from '@/components/Announcement';
import { SmartLink } from '@/components/SmartLink';
import { getStoreConfig, isLocked, isPrivate } from '@/lib/store';
import { fontHref, themeStyle } from '@/lib/theme';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStoreConfig();
  if (!config) return { title: 'Store not found' };
  const { seo, tagline, faviconUrl } = config.theme;
  return {
    title: { default: seo.title || config.name, template: `%s · ${config.name}` },
    description: seo.description || tagline,
    icons: faviconUrl ? { icon: faviconUrl } : undefined,
    openGraph: seo.imageUrl ? { images: [seo.imageUrl], siteName: config.name } : { siteName: config.name },
  };
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" />
    </svg>
  );
}
function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" strokeLinecap="round" />
    </svg>
  );
}

const SOCIAL_LABELS = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  pinterest: 'Pinterest',
} as const;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const config = await getStoreConfig();

  if (!config) {
    return (
      <html lang="en">
        <body className="flex min-h-screen items-center justify-center bg-stone-50 text-stone-700">
          <p>No store is set up for this address.</p>
        </body>
      </html>
    );
  }

  const d = config.theme;
  const fonts = fontHref(d);
  const year = new Date().getFullYear();
  const centered = d.header.logoAlign === 'center';
  const whatsapp = d.social.whatsapp?.replace(/\D/g, '');

  const logo = d.logoUrl ? (
    <img src={d.logoUrl} alt={config.name} className="h-9 sm:h-11" />
  ) : (
    <span className="font-display text-2xl tracking-tight sm:text-[1.7rem]">{config.name}</span>
  );

  const search = d.header.showSearch && (
    <form action="/shop" className="relative hidden lg:block">
      <input
        name="q"
        placeholder="Search designs"
        aria-label="Search designs"
        className="h-10 w-52 rounded-full border border-stone-200 bg-white/70 pr-4 pl-10 text-sm outline-none focus:border-brand"
      />
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-400">
        <SearchIcon />
      </span>
    </form>
  );

  return (
    <html lang="en" style={themeStyle(d)}>
      <head>
        {fonts && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
            <link rel="stylesheet" href={fonts} />
          </>
        )}
      </head>
      <body className="min-h-screen">
        <BagProvider brand={config.slug} requestOnly={isPrivate(config)} closed={isLocked(config)}>
          {config.affiliates && <RefCapture />}
          <OutsidePanel>
            {d.announcement.enabled && d.announcement.messages.length > 0 && (
              <Announcement
                messages={d.announcement.messages}
                link={d.announcement.link}
                background={d.announcement.background}
              />
            )}
            <header
              className={`${d.header.sticky ? 'sticky top-0' : ''} z-30 border-b border-stone-200/70 backdrop-blur-md`}
              style={{ background: 'color-mix(in oklab, var(--store-bg) 88%, transparent)' }}
            >
              <div
                className={`mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:h-20 sm:px-6 ${centered ? 'justify-between md:grid md:grid-cols-[1fr_auto_1fr]' : 'justify-between'}`}
              >
                <details className="group relative md:hidden">
                  <summary
                    className="-ml-2 flex size-10 cursor-pointer items-center justify-center rounded-full hover:bg-stone-100"
                    aria-label="Menu"
                  >
                    <MenuIcon />
                  </summary>
                  <nav className="absolute top-12 left-0 w-72 rounded-2xl border border-stone-200 bg-white p-2 shadow-xl">
                    {d.header.showSearch && (
                      <form action="/shop" className="p-2">
                        <input
                          name="q"
                          placeholder="Search designs"
                          aria-label="Search designs"
                          className="h-10 w-full rounded-full border border-stone-200 px-4 text-sm outline-none focus:border-brand"
                        />
                      </form>
                    )}
                    {d.header.menu.map((m) => (
                      <div key={m.label + m.url}>
                        <SmartLink
                          href={m.url}
                          newTab={m.newTab}
                          className="block rounded-xl px-4 py-3 text-sm hover:bg-stone-50"
                        >
                          {m.label}
                        </SmartLink>
                        {m.children?.map((c) => (
                          <SmartLink
                            key={c.label + c.url}
                            href={c.url}
                            newTab={c.newTab}
                            className="block rounded-xl py-2 pr-4 pl-8 text-sm text-stone-500 hover:bg-stone-50"
                          >
                            {c.label}
                          </SmartLink>
                        ))}
                      </div>
                    ))}
                  </nav>
                </details>
                {centered && <div className="hidden md:block">{search}</div>}
                <Link href="/" className={centered ? 'md:justify-self-center' : 'md:mr-auto'}>
                  {logo}
                </Link>
                <div className={`flex items-center gap-3 ${centered ? 'md:justify-self-end' : ''}`}>
                  {!centered && search}
                  <HeaderActions shop={config.checkout.enabled} />
                </div>
              </div>
              {d.header.menu.length > 0 && (
                <nav
                  className={`mx-auto hidden max-w-7xl items-center gap-8 px-6 pb-3 text-[13px] font-medium tracking-wide uppercase md:flex ${centered ? 'justify-center' : ''}`}
                >
                  {d.header.menu.map((m) => (
                    <div key={m.label + m.url} className="group relative">
                      <SmartLink
                        href={m.url}
                        newTab={m.newTab}
                        className="py-2 opacity-75 transition hover:text-brand hover:opacity-100"
                      >
                        {m.label}
                      </SmartLink>
                      {!!m.children?.length && (
                        <div className="invisible absolute top-full left-0 z-40 min-w-52 translate-y-1 rounded-2xl border border-stone-200 bg-white p-2 normal-case opacity-0 shadow-xl transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                          {m.children.map((c) => (
                            <SmartLink
                              key={c.label + c.url}
                              href={c.url}
                              newTab={c.newTab}
                              className="block rounded-xl px-4 py-2.5 text-sm font-normal tracking-normal hover:bg-stone-50"
                            >
                              {c.label}
                            </SmartLink>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </nav>
              )}
            </header>
          </OutsidePanel>
          <main>{children}</main>
          <OutsidePanel>
            <footer className="mt-24 bg-stone-950 text-stone-400" style={{ background: d.colors.accent }}>
              <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1fr_2fr]">
                <div className="max-w-sm">
                  <p className="font-display text-2xl text-white">{config.name}</p>
                  {(d.footer.about || d.tagline) && (
                    <p className="mt-3 text-sm leading-relaxed">{d.footer.about || d.tagline}</p>
                  )}
                  <ul className="mt-5 space-y-1.5 text-sm">
                    {d.contact.phone && <li>{d.contact.phone}</li>}
                    {d.contact.email && (
                      <li>
                        <a href={`mailto:${d.contact.email}`} className="hover:text-white">
                          {d.contact.email}
                        </a>
                      </li>
                    )}
                    {d.contact.address && <li className="whitespace-pre-line">{d.contact.address}</li>}
                    {d.contact.hours && <li>{d.contact.hours}</li>}
                  </ul>
                  <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold tracking-wide uppercase">
                    {(Object.keys(SOCIAL_LABELS) as (keyof typeof SOCIAL_LABELS)[]).map((k) =>
                      d.social[k] ? (
                        <a key={k} href={d.social[k]} target="_blank" rel="noreferrer" className="hover:text-white">
                          {SOCIAL_LABELS[k]}
                        </a>
                      ) : null,
                    )}
                    {whatsapp && (
                      <a
                        href={`https://wa.me/${whatsapp}`}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-white"
                      >
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>
                <div className="grid gap-8 sm:grid-cols-3">
                  {d.footer.columns.map((col) => (
                    <div key={col.title}>
                      <p className="text-xs font-semibold tracking-[0.18em] text-white uppercase">{col.title}</p>
                      <ul className="mt-4 space-y-2 text-sm">
                        {col.links.map((l) => (
                          <li key={l.label + l.url}>
                            <SmartLink href={l.url} newTab={l.newTab} className="hover:text-white">
                              {l.label}
                            </SmartLink>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 px-6 py-6 text-xs sm:flex-row sm:px-10">
                <span>{d.footer.copyright || `© ${year} ${config.name}. All rights reserved.`}</span>
                {config.affiliates && (
                  <Link href="/affiliates" className="hover:text-white">
                    {config.affiliates.open ? 'Become an affiliate' : 'Affiliate program'}
                  </Link>
                )}
                {d.footer.showPaymentIcons && !isPrivate(config) && (
                  <span className="flex gap-2 tracking-wide">
                    {['UPI', 'VISA', 'Mastercard', 'RuPay'].map((p) => (
                      <span key={p} className="rounded border border-white/15 px-2 py-0.5 text-[10px] font-semibold">
                        {p}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            </footer>
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noreferrer"
                aria-label="Chat on WhatsApp"
                className="fixed right-5 bottom-5 z-40 grid size-14 place-items-center rounded-full bg-[#25d366] text-white shadow-xl transition hover:scale-105"
              >
                <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" role="img">
                  <title>WhatsApp</title>
                  <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3.9 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
                </svg>
              </a>
            )}
          </OutsidePanel>
          {d.tracking.googleTagId && (
            <>
              <Script
                src={`https://www.googletagmanager.com/gtag/js?id=${d.tracking.googleTagId}`}
                strategy="afterInteractive"
              />
              <Script id="gtag" strategy="afterInteractive">
                {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(d.tracking.googleTagId)});`}
              </Script>
            </>
          )}
          {d.tracking.metaPixelId && (
            <Script id="meta-pixel" strategy="afterInteractive">
              {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(d.tracking.metaPixelId)});fbq('track','PageView');`}
            </Script>
          )}
        </BagProvider>
      </body>
    </html>
  );
}
