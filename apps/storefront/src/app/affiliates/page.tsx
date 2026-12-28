import { formatRate } from '@jeweller/api';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAffiliate, getStoreApi, getStoreConfig } from '@/lib/store';
import { inr } from '@/lib/storeClient';
import { JoinForm } from './JoinForm';

export const metadata: Metadata = { title: 'Affiliate program' };

export default async function AffiliateProgramPage() {
  const [config, api] = await Promise.all([getStoreConfig(), getStoreApi()]);
  if (!config) return null;
  const [p, me] = await Promise.all([api.store.affiliate.program(), getAffiliate()]);
  if (!p.enabled) notFound();

  const rate = formatRate(p.commission);
  const steps = [
    ['Share your link', `Send people to any page of ${config.name} with your own link.`],
    ['They order', `Orders within ${p.cookieDays} days of the click are counted as yours.`],
    [
      'You get paid',
      `${rate} on what they buy, ${p.returnDays ? `${p.returnDays} days after delivery` : 'once it is delivered'}. Withdraw from ${inr(p.minWithdrawal)}.`,
    ],
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
      <div className={`grid items-center gap-10 ${p.page.imageUrl ? 'lg:grid-cols-2' : ''}`}>
        <div className="max-w-2xl">
          <h1 className="font-display text-4xl leading-tight font-light sm:text-5xl">
            {p.page.title || `Earn with ${config.name}`}
          </h1>
          <p className="mt-5 text-lg leading-relaxed whitespace-pre-line opacity-80">
            {p.page.intro || `Share the pieces you love and earn ${rate} on every order you bring us.`}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {me ? (
              <Link href="/affiliate" className="btn-store">
                Open your panel
              </Link>
            ) : (
              <>
                {p.selfRegister && (
                  <a href="#join" className="btn-store">
                    Join the program
                  </a>
                )}
                <Link href="/affiliates/login" className="text-sm font-semibold underline underline-offset-4">
                  Affiliate sign in
                </Link>
              </>
            )}
          </div>
        </div>
        {p.page.imageUrl && (
          <img src={p.page.imageUrl} alt="" className="aspect-[4/3] w-full rounded-store object-cover" />
        )}
      </div>

      <ol className="mt-16 grid gap-8 border-y border-current/10 py-10 sm:grid-cols-3">
        {steps.map(([title, text], i) => (
          <li key={title}>
            <p className="font-display text-2xl">
              <span className="mr-2 text-brand">{i + 1}.</span>
              {title}
            </p>
            <p className="mt-2 text-[15px] leading-relaxed opacity-75">{text}</p>
          </li>
        ))}
      </ol>

      <div className="mt-14 grid gap-12 lg:grid-cols-2">
        <div>
          {p.page.benefits.length > 0 && (
            <>
              <h2 className="font-display text-3xl">Why join</h2>
              <ul className="mt-5 space-y-3">
                {p.page.benefits.map((b) => (
                  <li key={b} className="flex gap-3 leading-relaxed">
                    <span className="text-brand" aria-hidden="true">
                      ✓
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </>
          )}
          {p.page.terms && (
            <details className="mt-8" id="terms">
              <summary className="cursor-pointer font-semibold underline underline-offset-4">Read the terms</summary>
              <p className="mt-4 text-sm leading-relaxed whitespace-pre-line opacity-80">{p.page.terms}</p>
            </details>
          )}
        </div>
        {!me && (
          <div id="join" className="scroll-mt-28">
            {p.selfRegister ? (
              <JoinForm autoApprove={p.autoApprove} brand={config.name} hasTerms={!!p.page.terms} />
            ) : (
              <div className="panel-card text-stone-900">
                <h2 className="font-display text-2xl">By invitation</h2>
                <p className="mt-2 text-stone-600">
                  {config.name} adds affiliates personally. If you would like to join, write to us
                  {config.theme.contact.email && (
                    <>
                      {' at '}
                      <a href={`mailto:${config.theme.contact.email}`} className="text-brand underline">
                        {config.theme.contact.email}
                      </a>
                    </>
                  )}
                  .
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
