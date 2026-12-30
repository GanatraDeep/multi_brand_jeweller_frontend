import type { StoreAccessState, StoreConfig } from '@jeweller/api';
import type { ReactNode } from 'react';
import { SignIn } from '@/app/account/SignIn';
import { getStoreApi } from '@/lib/store';
import { RequestAccess } from './RequestAccess';

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

/** Until when this visitor can see the products, when that is limited. */
export function AccessNote({ access }: { access: StoreAccessState }) {
  if (!access.expiresAt) return null;
  return (
    <p className="mt-6 rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand-deep">
      You can see the collection until {when(access.expiresAt)}.
    </p>
  );
}

function Contact({ config }: { config: StoreConfig }) {
  const { phone, email } = config.theme.contact;
  const whatsapp = config.theme.social.whatsapp?.replace(/\D/g, '');
  if (!phone && !email && !whatsapp) return null;
  const link = 'text-brand underline';
  return (
    <p className="mt-8 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-stone-200 pt-6 text-sm">
      <span className="opacity-70">Questions?</span>
      {phone && (
        <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className={link}>
          {phone}
        </a>
      )}
      {whatsapp && (
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className={link}>
          WhatsApp
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className={link}>
          {email}
        </a>
      )}
    </p>
  );
}

function SignOut() {
  return (
    <form action="/api/account/sign-out" method="post" className="mt-6 text-center">
      <button type="submit" className="text-sm underline opacity-70 hover:opacity-100">
        Sign out
      </button>
    </form>
  );
}

/** Shown in place of a private brand's products: sign in, ask for access, or where that request stands. */
export async function PrivateGate({
  config,
  next,
  linkEnded,
  startWithId,
  inAccount,
}: {
  config: StoreConfig;
  /** Where to go once they are let in. */
  next: string;
  linkEnded?: boolean;
  startWithId?: boolean;
  /** On the account page, which already greets them and has its own sign-out. */
  inAccount?: boolean;
}) {
  const a = await (await getStoreApi()).store.access();
  let title: string;
  let text: string;
  let body: ReactNode = null;

  if (!a.customer) {
    title = 'Sign in to see our collection';
    text = a.allowRequests
      ? 'We show our designs and prices to approved customers. Sign in, tell us about you, and we will let you know.'
      : 'We show our designs and prices to customers we have invited. Contact us for a link or an account.';
    body = <SignIn next={next} loginId startWithId={startWithId} />;
  } else if (a.status === 'PENDING') {
    title = 'Your request is with us';
    text = `Thank you, ${a.customer.name}. We will email you at ${a.customer.email} once you can see the collection.`;
    body = (
      <a href={next} className="btn-store h-12 w-full">
        Check again
      </a>
    );
  } else if (a.status === 'REJECTED') {
    title = 'We could not approve your account';
    text = a.note ?? 'Please contact us if you have a question.';
  } else if (a.status === 'REVOKED') {
    title = 'Your access has ended';
    text = 'Please contact us if you would like to see the collection again.';
  } else {
    const ended = a.status === 'ENDED';
    title = ended ? 'Your access has ended' : 'Ask to see our collection';
    text = ended ? `It worked until ${when(a.expiresAt!)}.` : 'Tell us about you. We check each request ourselves.';
    if (!a.allowRequests || !a.customer.email) text = `${ended ? `${text} ` : ''}Please contact us for access.`;
    else body = <RequestAccess customer={a.customer} again={ended} />;
  }

  return (
    <section className={inAccount ? 'mt-8' : 'mx-auto max-w-xl px-4 pt-12 sm:px-6 sm:pt-20'}>
      <div
        className={
          inAccount
            ? 'max-w-xl rounded-3xl border border-stone-200 bg-white p-6 sm:p-8'
            : 'rounded-3xl border border-stone-200 bg-white p-6 text-stone-900 sm:p-10'
        }
      >
        {!inAccount && (
          <p className="text-center text-xs font-semibold tracking-[0.3em] text-brand uppercase">{config.name}</p>
        )}
        <h1 className={`font-display text-3xl font-light sm:text-4xl ${inAccount ? '' : 'mt-3 text-center'}`}>
          {title}
        </h1>
        {linkEnded && !a.customer && (
          <p role="status" className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-center text-sm text-amber-800">
            The link you opened has ended. Please ask for a new one.
          </p>
        )}
        {a.welcome && !a.customer && (
          <p className={`mt-4 leading-relaxed whitespace-pre-line ${inAccount ? '' : 'text-center'}`}>{a.welcome}</p>
        )}
        <p className={`mt-3 text-sm leading-relaxed opacity-70 ${inAccount ? '' : 'text-center'}`}>{text}</p>
        {body && <div className="mt-8">{body}</div>}
        {a.customer && !inAccount && <SignOut />}
        <Contact config={config} />
      </div>
    </section>
  );
}
