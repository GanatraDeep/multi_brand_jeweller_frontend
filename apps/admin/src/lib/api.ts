import { createApiClient } from '@jeweller/api';

declare global {
  interface Window {
    __APP_CONFIG__?: { apiUrl?: string };
  }
}

const TOKEN_KEY = 'jeweller.token';
const SCOPE_KEY = 'jeweller.scope';

/** "all" = every brand the user can see (the default); otherwise a company id. */
export const ALL = 'all';

export const session = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
  getScope: () => localStorage.getItem(SCOPE_KEY) ?? ALL,
  setScope: (s: string) => localStorage.setItem(SCOPE_KEY, s),
};

/** Where the API is served, as an absolute address. */
export const API_BASE = new URL(
  window.__APP_CONFIG__?.apiUrl ?? 'http://localhost:3000',
  window.location.href,
).href.replace(/\/$/, '');

export const api = createApiClient({
  baseUrl: window.__APP_CONFIG__?.apiUrl ?? 'http://localhost:3000',
  getToken: session.getToken,
  getCompanyId: () => {
    const scope = session.getScope();
    return scope === ALL ? null : scope;
  },
});
