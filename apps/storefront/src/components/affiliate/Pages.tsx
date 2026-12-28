import Link from 'next/link';

/** Previous and next, keeping the other filters in the address. */
export function Pages({
  path,
  page,
  pageSize,
  total,
  query = {},
  param = 'page',
}: {
  path: string;
  page: number;
  pageSize: number;
  total: number;
  query?: Record<string, string | undefined>;
  param?: string;
}) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const to = (n: number) => {
    const q = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1]));
    q.set(param, String(n));
    return `${path}?${q}`;
  };
  return (
    <nav className="mt-5 flex items-center justify-between gap-3 text-sm" aria-label="Pages">
      {page > 1 ? (
        <Link href={to(page - 1)} className="btn-panel-quiet">
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-stone-500">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={to(page + 1)} className="btn-panel-quiet">
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export const pageOf = (v?: string) => Math.max(1, Math.floor(Number(v)) || 1);
