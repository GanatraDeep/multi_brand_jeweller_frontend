import { ApiError, type Me, type Storefront } from '@jeweller/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { Spinner } from '../components/ui';
import { ALL, api, session } from './api';

export interface ScopedCompany {
  id: string;
  name: string;
  color?: string;
  storefronts: Storefront[];
}

interface SessionValue {
  me: Me;
  /** "all" or a company id. */
  scope: string;
  setScope: (scope: string) => void;
  companies: ScopedCompany[];
  storefronts: Storefront[];
  /** Company used by forms when the scope is a single company. */
  scopedCompany: ScopedCompany | null;
  logout: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession outside SessionProvider');
  return value;
}

const isSignedOut = (e: unknown) => e instanceof ApiError && e.status === 401;
const HOUR = 3600_000;

/** Who is signed in. Also keeps the sign-in going: the server sends a new token when the old one is a day old. */
async function loadMe(): Promise<Me> {
  const used = session.getToken();
  // Another tab may have signed in or out meanwhile; its token stays.
  const replace = (next: string | null) => session.getToken() === used && session.setToken(next);
  try {
    const { accessToken, ...me } = await api.auth.me();
    if (accessToken) replace(accessToken);
    return me;
  } catch (e) {
    if (isSignedOut(e)) replace(null);
    throw e;
  }
}

export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const qc = useQueryClient();
  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: loadMe,
    // Only the server saying so means signed out; no internet or a restarting server is waited for.
    retry: (_, e) => !isSignedOut(e),
    retryDelay: (n) => Math.min(1000 * 2 ** n, 5000),
    refetchInterval: 6 * HOUR,
  });
  const sfQuery = useQuery({ queryKey: ['storefronts'], queryFn: api.storefronts.list, enabled: meQuery.isSuccess });
  const [scope, setScopeState] = useState(session.getScope());

  const companies = useMemo<ScopedCompany[]>(() => {
    const sfs = sfQuery.data ?? [];
    return (meQuery.data?.companies ?? []).map((c) => {
      const own = sfs.filter((s) => s.companyId === c.id);
      return { id: c.id, name: c.name, color: own[0]?.theme.colors?.primary, storefronts: own };
    });
  }, [meQuery.data, sfQuery.data]);

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center text-ink-400">
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <Spinner className="size-6" />
          {(meQuery.failureCount > 1 || meQuery.isPaused) && (
            <p className="text-sm text-ink-500">
              Can't reach the server. Check your internet; this page opens by itself when it is back.
            </p>
          )}
        </div>
      </div>
    );
  }
  if (meQuery.isError || !meQuery.data) return <>{fallback}</>;

  const validScope = scope === ALL || companies.some((c) => c.id === scope) ? scope : ALL;

  const value: SessionValue = {
    me: meQuery.data,
    scope: validScope,
    setScope: (s) => {
      session.setScope(s);
      setScopeState(s);
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' && q.queryKey[0] !== 'storefronts' });
    },
    companies,
    storefronts: sfQuery.data ?? [],
    scopedCompany: companies.find((c) => c.id === validScope) ?? null,
    logout: () => {
      session.setToken(null);
      qc.clear();
      window.location.assign('/login');
    },
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
