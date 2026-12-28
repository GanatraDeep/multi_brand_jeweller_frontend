import type { ListView, Me } from '@jeweller/api';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { api } from './api';
import { useSession } from './session';

/**
 * A person's saved settings for one list page (layout, image size, columns, page size), merged over defaults.
 * Changes show at once and are saved to their account a moment later.
 */
export function useListView(page: string, defaults: Required<ListView>) {
  const { me } = useSession();
  const qc = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const view: Required<ListView> = { ...defaults, ...me.preferences?.views?.[page] };
  const set = (patch: Partial<ListView>) => {
    const views = { ...me.preferences?.views, [page]: { ...me.preferences?.views?.[page], ...patch } };
    qc.setQueryData<Me>(['me'], (m) => (m ? { ...m, preferences: { ...m.preferences, views } } : m));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void api.auth.setPreferences({ views }), 600);
  };
  const reset = () => {
    const views = { ...me.preferences?.views };
    delete views[page];
    qc.setQueryData<Me>(['me'], (m) => (m ? { ...m, preferences: { ...m.preferences, views } } : m));
    void api.auth.setPreferences({ views });
  };
  return { view, set, reset };
}

/**
 * The current page number, kept in the address (?page=9) so it survives deletes, reloads and the back button.
 * When the list shrinks below the current page, it moves to the last page that still exists.
 */
export function useUrlPage(totalItems: number | undefined, pageSize: number) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pages = Math.max(1, Math.ceil((totalItems ?? 0) / pageSize));
  const setPage = (p: number) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (p <= 1) next.delete('page');
        else next.set('page', String(p));
        return next;
      },
      { replace: true },
    );
  useEffect(() => {
    if (totalItems !== undefined && page > pages) setPage(pages);
  }, [totalItems, page, pages]);
  return { page, pages, setPage };
}
