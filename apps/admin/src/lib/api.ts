import { createApiClient } from '@jeweller/api';

declare global {
  interface Window {
    __APP_CONFIG__?: { apiUrl?: string };
  }
}

const TOKEN_KEY = 'jeweller.token';
const COMPANY_KEY = 'jeweller.companyId';

export const session = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
  getCompanyId: () => localStorage.getItem(COMPANY_KEY),
  setCompanyId: (id: string) => localStorage.setItem(COMPANY_KEY, id),
};

export const api = createApiClient({
  baseUrl: window.__APP_CONFIG__?.apiUrl ?? 'http://localhost:3000',
  getToken: session.getToken,
  getCompanyId: session.getCompanyId,
});
