'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

/** The thin bar above the header; several messages take turns. */
export function Announcement({
  messages,
  link,
  background,
}: {
  messages: string[];
  link?: string;
  background?: string;
}) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 4000);
    return () => clearInterval(t);
  }, [messages.length]);
  const text = (
    <span key={i} className="inline-block animate-[fadein_0.5s_ease]">
      {messages[i]}
    </span>
  );
  return (
    <div
      className="bg-brand-deep px-4 py-2 text-center text-[11px] font-medium tracking-[0.18em] text-white/90 uppercase"
      style={background ? { background } : undefined}
    >
      {link ? (
        <Link href={link} className="hover:underline">
          {text}
        </Link>
      ) : (
        text
      )}
    </div>
  );
}
