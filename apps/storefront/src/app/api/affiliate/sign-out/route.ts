import { NextResponse } from 'next/server';
import { AFFILIATE_COOKIE } from '@/lib/store';

export function POST() {
  // A relative address, so it is right behind a proxy too.
  const res = new NextResponse(null, { status: 303, headers: { Location: '/affiliates/login' } });
  res.cookies.delete(AFFILIATE_COOKIE);
  return res;
}
