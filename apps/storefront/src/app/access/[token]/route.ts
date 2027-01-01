import { ApiError } from '@jeweller/api';
import { ACCESS_COOKIE, getStoreApi } from '@/lib/store';

/**
 * A temporary link to a private store: remembers it in a cookie until it ends and opens the shop.
 * The address is relative, because behind the proxy `request.url` is not the brand's own domain.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const go = (to: string, cookie?: string) =>
    new Response(null, {
      status: 303,
      headers: { Location: to, 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) },
    });
  // Only what a token looks like goes into the cookie.
  if (!/^[\w-]{1,60}$/.test(token)) return go('/?link=ended');
  try {
    const { expiresAt } = await (await getStoreApi()).store.openLink(token);
    const seconds = Math.max(1, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
    const https = (request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol).startsWith('https');
    return go(
      '/shop',
      `${ACCESS_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${https ? '; Secure' : ''}`,
    );
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return go('/?link=ended');
    throw e;
  }
}
