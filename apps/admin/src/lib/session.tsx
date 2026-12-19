import type { Me } from '@jeweller/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { api, session } from './api';

interface SessionValue {
  me: Me;
  companyId: string;
  setCompanyId: (id: string) => void;
  logout: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession outside SessionProvider');
  return value;
}

/** Loads the signed-in user and keeps the selected company (sent as X-Company-Id). */
export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const qc = useQueryClient();
  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.auth.me, retry: false });
  const [companyId, setCompanyIdState] = useState(session.getCompanyId() ?? '');

  useEffect(() => {
    const companies = meQuery.data?.companies ?? [];
    if (companies.length && !companies.some((c) => c.id === companyId)) {
      session.setCompanyId(companies[0].id);
      setCompanyIdState(companies[0].id);
    }
  }, [meQuery.data, companyId]);

  if (meQuery.isPending) return <p className="p-8 text-stone-500">Loading…</p>;
  if (meQuery.isError || !meQuery.data) return <>{fallback}</>;

  const value: SessionValue = {
    me: meQuery.data,
    companyId,
    setCompanyId: (id) => {
      session.setCompanyId(id);
      setCompanyIdState(id);
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    },
    logout: () => {
      session.setToken(null);
      qc.clear();
      window.location.assign('/login');
    },
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
