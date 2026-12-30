import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ACCESS_COOKIE, AFFILIATE_COOKIE, apiUrl, brandHeaders, CUSTOMER_COOKIE, REF_COOKIE } from '@/lib/store';

/**
 * The browser's door to the store API: the bag, checkout, orders, sign-in, private stores and the affiliate panel. It adds
 * the brand and the visitor's sign-in (kept in httpOnly cookies) and passes only these paths through.
 */
const ALLOWED =
  /^(cart(\/quote)?|checkout|orders\/[\w-]+(\/razorpay|\/cancel)?|account(\/code|\/verify)?|access\/(request|login)|order-requests|affiliate\/(click|register|login|forgot|reset|me|payout|password|withdrawals|coupons(\/[\w-]+)?))$/;

/** Answers that carry a new sign-in token, and the cookie it goes into. */
const SIGNS_IN: Record<string, string> = {
  'account/verify': CUSTOMER_COOKIE,
  'access/login': CUSTOMER_COOKIE,
  'affiliate/register': AFFILIATE_COOKIE,
  'affiliate/login': AFFILIATE_COOKIE,
  'affiliate/reset': AFFILIATE_COOKIE,
  'affiliate/password': AFFILIATE_COOKIE,
};
const DAY = 24 * 3600;
/** The brand's desktop app adds this to its user agent, so its orders count as app orders. */
const DESKTOP_APP = /\bRatnakoshDesktop\//;

async function proxy(request: Request, path: string[]) {
  const joined = path.join('/');
  if (!ALLOWED.test(joined)) return NextResponse.json({ message: 'Not found' }, { status: 404 });
  const jar = await cookies();
  const session = joined.startsWith('affiliate/') ? AFFILIATE_COOKIE : CUSTOMER_COOKIE;
  const token = jar.get(session)?.value;
  const link = jar.get(ACCESS_COOKIE)?.value;
  const ref = joined === 'checkout' ? jar.get(REF_COOKIE)?.value : undefined;
  const body = request.method === 'GET' ? undefined : await request.text();
  const res = await fetch(`${apiUrl()}/store/${joined}${new URL(request.url).search}`, {
    method: request.method,
    headers: {
      ...(await brandHeaders()),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(link ? { 'X-Store-Access': link } : {}),
      ...(ref ? { 'X-Affiliate-Ref': ref } : {}),
      ...(DESKTOP_APP.test(request.headers.get('user-agent') ?? '') ? { 'X-Sale-Channel': 'desktop-app' } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Accept: 'application/json',
    },
    body,
    cache: 'no-store',
  });
  const text = await res.text();
  const cookie = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: new URL(request.url).protocol === 'https:',
    path: '/',
  };

  // A successful sign-in: keep the token in a cookie the page's scripts cannot read.
  if (SIGNS_IN[joined] && res.ok) {
    const { token: signedIn, ...rest } = JSON.parse(text) as { token: string };
    const out = NextResponse.json(rest);
    out.cookies.set(SIGNS_IN[joined], signedIn, { ...cookie, maxAge: 30 * DAY });
    return out;
  }
  // The shopper came through an affiliate's link: remember whose, for as long as the brand's rules say.
  if (joined === 'affiliate/click' && res.ok) {
    const click = JSON.parse(text) as { valid: false } | { valid: true; code: string; days: number };
    const out = NextResponse.json({ valid: click.valid });
    if (click.valid) out.cookies.set(REF_COOKIE, click.code, { ...cookie, maxAge: click.days * DAY });
    return out;
  }
  const out = new NextResponse(text, { status: res.status, headers: { 'Content-Type': 'application/json' } });
  if (res.status === 401 && token && /^(account|affiliate)/.test(joined)) out.cookies.delete(session);
  return out;
}

type Ctx = { params: Promise<{ path: string[] }> };
const handler = async (request: Request, { params }: Ctx) => proxy(request, (await params).path);
export { handler as GET, handler as PATCH, handler as POST, handler as PUT };
