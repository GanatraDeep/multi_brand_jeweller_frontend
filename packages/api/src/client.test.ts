import { describe, expect, it, vi } from 'vitest';
import { ApiError, buildUrl, createApiClient } from './client';
import { formatInr } from './format';

describe('buildUrl', () => {
  it('joins base and path and drops empty query values', () => {
    expect(buildUrl('https://api.test', '/store/products', { sort: 'newest', category: '', page: 2 })).toBe(
      'https://api.test/store/products?sort=newest&page=2',
    );
  });
});

describe('createApiClient', () => {
  it('sends the token and company headers', async () => {
    const fetchMock = vi.fn(async () => new Response('[]', { status: 200 }));
    const api = createApiClient({
      baseUrl: 'https://api.test',
      getToken: () => 't',
      getCompanyId: () => 'c',
      fetch: fetchMock,
    });
    await api.sales.list();
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ Authorization: 'Bearer t', 'X-Company-Id': 'c' });
  });

  it('throws ApiError with the server message', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ message: 'Not enough stock' }), { status: 409 }));
    const api = createApiClient({ baseUrl: 'https://api.test', fetch: fetchMock });
    await expect(api.sales.create({ items: [{ sku: 'RG001', quantity: 1 }] })).rejects.toMatchObject({
      status: 409,
      message: 'Not enough stock',
    });
    await expect(api.store.config()).rejects.toBeInstanceOf(ApiError);
  });
});

describe('formatInr', () => {
  it('uses Indian grouping', () => {
    expect(formatInr('123456.5')).toBe('₹1,23,456.50');
  });
});
