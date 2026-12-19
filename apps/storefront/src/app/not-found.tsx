import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-32 text-center">
      <p className="text-xs font-semibold tracking-[0.3em] text-brand uppercase">404</p>
      <p className="mt-4 font-display text-4xl font-light">This page has moved on</p>
      <Link
        href="/"
        className="mt-8 inline-block rounded-full bg-stone-900 px-7 py-3.5 text-sm font-semibold text-white hover:bg-stone-800"
      >
        Back to the shop
      </Link>
    </div>
  );
}
