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
 * lines starting "- " (or "1. ") make a list, "> " a quote, and a line like ![caption](image link) a picture.
 * No HTML is ever rendered from owner text.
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
                <li key={j}>{inline(l.trim().slice(2), `${key}-${j}`)}</li>
              ))}
            </ul>
          );
        }
        const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(b.trim());
        if (img) {
          return (
            <figure key={key}>
              <img src={img[2]} alt={img[1]} loading="lazy" />
              {img[1] && <figcaption>{img[1]}</figcaption>}
            </figure>
          );
        }
        if (lines.every((l) => /^\d+[.)] /.test(l.trim()))) {
          return (
            <ol key={key}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.trim().replace(/^\d+[.)] /, ''), `${key}-${j}`)}</li>
              ))}
            </ol>
          );
        }
        if (lines.every((l) => l.startsWith('>'))) {
          return <blockquote key={key}>{inline(lines.map((l) => l.replace(/^>\s?/, '')).join(' '), key)}</blockquote>;
        }
        if (b.startsWith('### ')) return <h3 key={key}>{inline(b.slice(4), key)}</h3>;
        if (b.startsWith('## ')) return <h2 key={key}>{inline(b.slice(3), key)}</h2>;
        return (
          <p key={key}>
            {lines.map((l, j) => (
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
