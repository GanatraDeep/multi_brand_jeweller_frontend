import { NextResponse } from 'next/server';
import { BRAND_COOKIE, brandOverrideAllowed } from '@/lib/store';

/**
 * Staging and local development only: /brand/yamiluxe shows the Yamiluxe storefront on this domain.
 * /brand/clear goes back to choosing the brand by domain.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = NextResponse.redirect(new URL('/', request.url));
  if (!brandOverrideAllowed()) return res;
  if (slug === 'clear') res.cookies.delete(BRAND_COOKIE);
  else res.cookies.set(BRAND_COOKIE, slug, { path: '/', httpOnly: true, sameSite: 'lax' });
  return res;
}
