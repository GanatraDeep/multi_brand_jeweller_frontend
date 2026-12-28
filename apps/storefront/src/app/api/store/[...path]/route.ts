import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { apiUrl, brandHeaders, CUSTOMER_COOKIE } from '@/lib/store';

/**
 * The browser's door to the store API: the bag, checkout, orders and sign-in. It adds the brand
 * and the customer's sign-in (kept in an httpOnly cookie) and passes only these paths through.
 */
const ALLOWED = /^(cart|cart\/quote|checkout|orders\/[\w-]+(\/razorpay|\/cancel)?|account(\/code|\/verify)?)$/;

async function proxy(request: Request, path: string[]) {
  const joined = path.join('/');
  if (!ALLOWED.test(joined)) return NextResponse.json({ message: 'Not found' }, { status: 404 });
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  const body = request.method === 'GET' ? undefined : await request.text();
  const res = await fetch(`${apiUrl()}/store/${joined}${new URL(request.url).search}`, {
    method: request.method,
    headers: {
      ...(await brandHeaders()),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Accept: 'application/json',
    },
    body,
    cache: 'no-store',
  });
  const text = await res.text();

  // A successful sign-in: keep the token in a cookie the page's scripts cannot read.
  if (joined === 'account/verify' && res.ok) {
    const data = JSON.parse(text) as { token: string; customer: unknown };
    const out = NextResponse.json({ customer: data.customer });
    out.cookies.set(CUSTOMER_COOKIE, data.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: new URL(request.url).protocol === 'https:',
      path: '/',
      maxAge: 30 * 24 * 3600,
    });
    return out;
  }
  const out = new NextResponse(text, { status: res.status, headers: { 'Content-Type': 'application/json' } });
  if (res.status === 401 && token && joined.startsWith('account')) out.cookies.delete(CUSTOMER_COOKIE);
  return out;
}

type Ctx = { params: Promise<{ path: string[] }> };
export async function GET(request: Request, { params }: Ctx) {
  return proxy(request, (await params).path);
}
export async function POST(request: Request, { params }: Ctx) {
  return proxy(request, (await params).path);
}
export async function PATCH(request: Request, { params }: Ctx) {
  return proxy(request, (await params).path);
}
