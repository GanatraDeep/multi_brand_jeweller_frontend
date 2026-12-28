import 'server-only';
import type { AffiliateMe } from '@jeweller/api';
import { redirect } from 'next/navigation';
import { getAffiliate, getAffiliateApi, siteOrigin } from './store';

/** For panel pages: the signed-in affiliate and their API, or off to the sign-in page. */
export async function requireAffiliate() {
  const me = await getAffiliate();
  if (!me) redirect('/affiliates/login');
  return { me, api: (await getAffiliateApi()).api };
}

/** The affiliate's link to a page of the website. */
export async function linkTo(me: AffiliateMe, path = '/') {
  const url = new URL(path, me.link ?? (await siteOrigin()));
  url.searchParams.set('ref', me.affiliate.code);
  return url.toString();
}

export const day = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
