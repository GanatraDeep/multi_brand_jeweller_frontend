import type { ReactNode } from 'react';

/** Inline **bold** and [label](url). */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let i = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(
      m[1] ? (
        <strong key={`${key}b${i}`}>{m[1]}</strong>
      ) : (
        <a key={`${key}a${i}`} href={m[3]} target="_blank" rel="noreferrer" className="text-gold-700 underline">
          {m[2]}
        </a>
      ),
    );
    last = m.index + m[0].length;
    i++;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Admin preview of the website's simple text format (same rules as the storefront renderer). */
export function MarkdownPreview({ text }: { text: string }) {
  const blocks = text
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .filter((b) => b.trim());
  if (!blocks.length) return <p className="text-sm text-ink-400">Nothing written yet.</p>;
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-ink-800">
      {blocks.map((b, i) => {
        const key = `m${i}`;
        const lines = b.split('\n');
        const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(b.trim());
        if (img)
          return (
            <figure key={key}>
              <img src={img[2]} alt={img[1]} className="w-full rounded-xl object-cover" />
              {img[1] && <figcaption className="mt-1.5 text-center text-xs text-ink-500">{img[1]}</figcaption>}
            </figure>
          );
        if (lines.every((l) => l.trim().startsWith('- ')))
          return (
            <ul key={key} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={`${key}-${l}`}>{inline(l.trim().slice(2), `${key}-${j}`)}</li>
              ))}
            </ul>
          );
        if (lines.every((l) => /^\d+[.)] /.test(l.trim())))
          return (
            <ol key={key} className="list-decimal space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={`${key}-${l}`}>{inline(l.trim().replace(/^\d+[.)] /, ''), `${key}-${j}`)}</li>
              ))}
            </ol>
          );
        if (lines.every((l) => l.startsWith('>')))
          return (
            <blockquote key={key} className="border-l-2 border-gold-500 pl-4 font-display text-lg italic">
              {inline(lines.map((l) => l.replace(/^>\s?/, '')).join(' '), key)}
            </blockquote>
          );
        if (b.startsWith('### '))
          return (
            <h3 key={key} className="pt-2 text-base font-semibold text-ink-900">
              {inline(b.slice(4), key)}
            </h3>
          );
        if (b.startsWith('## '))
          return (
            <h2 key={key} className="pt-3 font-display text-2xl text-ink-900">
              {inline(b.slice(3), key)}
            </h2>
          );
        return (
          <p key={key}>
            {lines.map((l, j) => (
              <span key={`${key}-${j}-${l}`}>
                {j > 0 && <br />}
                {inline(l, `${key}-${j}`)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
