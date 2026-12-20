import type { ReactNode } from 'react';
import { SmartLink } from '@/components/SmartLink';

/** Inline **bold** and [label](url). */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null = re.exec(text);
  let i = 0;
  while (m) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={`${key}b${i}`}>{m[1]}</strong>);
    else
      out.push(
        <SmartLink key={`${key}a${i}`} href={m[3]}>
          {m[2]}
        </SmartLink>,
      );
    last = m.index + m[0].length;
    i++;
    m = re.exec(text);
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * The small text format the studio offers: blank lines split paragraphs, "## " and "### " start headings,
 * lines starting "- " make a list. No HTML is ever rendered from owner text.
 */
export function Markdown({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  return (
    <>
      {blocks.map((b, i) => {
        const key = `m${i}`;
        const lines = b.split('\n');
        if (lines.every((l) => l.trim().startsWith('- '))) {
          return (
            <ul key={key}>
              {lines.map((l, j) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static text
                <li key={j}>{inline(l.trim().slice(2), `${key}-${j}`)}</li>
              ))}
            </ul>
          );
        }
        if (b.startsWith('### ')) return <h3 key={key}>{inline(b.slice(4), key)}</h3>;
        if (b.startsWith('## ')) return <h2 key={key}>{inline(b.slice(3), key)}</h2>;
        return (
          <p key={key}>
            {lines.map((l, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static text
              <span key={j}>
                {j > 0 && <br />}
                {inline(l, `${key}-${j}`)}
              </span>
            ))}
          </p>
        );
      })}
    </>
  );
}
