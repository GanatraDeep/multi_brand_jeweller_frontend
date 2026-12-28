import { NextResponse } from 'next/server';
import { CUSTOMER_COOKIE } from '@/lib/store';

export function POST(request: Request) {
  const res = NextResponse.redirect(new URL('/', request.url), 303);
  res.cookies.delete(CUSTOMER_COOKIE);
  return res;
}
