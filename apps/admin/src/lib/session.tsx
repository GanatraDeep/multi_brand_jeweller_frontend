import type { Me, Storefront } from '@jeweller/api';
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

export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const qc = useQueryClient();
  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.auth.me, retry: false });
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
        <Spinner className="size-6" />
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
