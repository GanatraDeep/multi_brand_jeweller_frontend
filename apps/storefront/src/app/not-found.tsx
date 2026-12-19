import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-lg">This page does not exist.</p>
      <Link href="/" className="mt-4 inline-block text-brand underline">
        Back to the shop
      </Link>
    </div>
  );
}
