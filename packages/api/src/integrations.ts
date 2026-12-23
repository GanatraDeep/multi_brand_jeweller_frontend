import type { Paged } from './types';

/** Photo catalogues for customers, and calls to outside APIs. */

export interface CatalogueOptions {
  showPrices: boolean;
  showQuantity: boolean;
  /** Amount of the whole catalogue on the cover. */
  showTotal: boolean;
  groupByCategory: boolean;
  perPage: 6 | 9 | 12 | 20;
}

export type CatalogueStep = 'CREATED' | 'PROCESSING' | 'VERIFIED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED';

export interface PhotoCatalogueSettings {
  options: CatalogueOptions;
  /** Made and sent by itself when an order reaches this step; null = only by hand. */
  autoSendAt: CatalogueStep | null;
  message: string;
  maxFileMb: number;
  keepDays: number | null;
  countryCode: string;
}

export type CatalogueStatus = 'QUEUED' | 'BUILDING' | 'READY' | 'FAILED';
export type DeliveryStatus = 'QUEUED' | 'SENDING' | 'RETRYING' | 'SENT' | 'FAILED' | 'CANCELLED';

export interface CatalogueSummary {
  id: string;
  companyId: string;
  saleId: string | null;
  title: string;
  customerName: string | null;
  customerPhone: string | null;
  message: string | null;
  options: CatalogueOptions;
  itemCount: number;
  status: CatalogueStatus;
  /** Items prepared so far. */
  progress: number;
  error: string | null;
  autoSend: boolean;
  views: number;
  lastViewedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  expired: boolean;
  fileCount: number;
}

export interface CatalogueFile {
  name: string;
  part: number;
  parts: number;
  pages: number;
  items: number;
  bytes: number;
  url: string;
}

export interface CatalogueDetail extends Omit<CatalogueSummary, 'fileCount'> {
  /** The customer's page; null until ready. */
  url: string | null;
  files: CatalogueFile[];
  itemsWithoutPhoto: number;
  /** Opens WhatsApp with the message typed in. */
  whatsappLink: string | null;
  /** False on a local setup, where WhatsApp can't open the links. */
  linksArePublic: boolean;
  deliveries: {
    id: string;
    status: DeliveryStatus;
    error: string | null;
    attempts: number;
    createdAt: string;
    finishedAt: string | null;
    nextAttemptAt: string;
    phone: string;
    part: number;
    parts: number;
    integration: { name: string };
  }[];
}

export interface CatalogueInput {
  companyId: string;
  /** Either a saved order… */
  saleId?: string;
  /** …or the lines of one being taken. */
  items?: { sku: string; quantity: number; price?: number }[];
  storefrontId?: string;
  title?: string;
  customerName?: string;
  customerPhone?: string;
  message?: string;
  options?: Partial<CatalogueOptions>;
}

export interface CatalogueChannel {
  id: string;
  name: string;
  /** Only for these brands; empty = all. */
  storefrontIds: string[];
}

export interface PublicCatalogue {
  title: string;
  customerName: string | null;
  createdAt: string;
  itemCount: number;
  pieceCount: number | null;
  amount: number | null;
  categories: { name: string; count: number }[];
  files: { name: string; part: number; parts: number; bytes: number; url: string }[];
  items: {
    sku: string;
    name: string;
    variant: string;
    category: string;
    imageUrl: string | null;
    fullImageUrl: string | null;
    quantity: number | null;
    price: number | null;
  }[];
  total: number;
  page: number;
  pageSize: number;
}

export type IntegrationAuth =
  | { type: 'NONE' }
  /** Secrets left out keep the saved one. */
  | { type: 'BEARER'; token?: string }
  | { type: 'BASIC'; username: string; password?: string }
  | { type: 'API_KEY'; in: 'HEADER' | 'QUERY'; name: string; value?: string };

export interface NameValue {
  name: string;
  value: string;
}

export interface IntegrationVariable {
  name: string;
  value?: string;
  secret: boolean;
}

export interface IntegrationInput {
  name: string;
  preset: string;
  isActive: boolean;
  events: string[];
  filters: { storefrontIds: string[]; sources: string[]; statuses: string[] };
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  auth: IntegrationAuth;
  headers: NameValue[];
  query: NameValue[];
  variables: IntegrationVariable[];
  bodyType: 'JSON' | 'FORM' | 'TEXT' | 'NONE';
  body: string;
  formFields: NameValue[];
  contentType?: string | null;
  /** null removes it, left out keeps it. */
  signingSecret?: string | null;
  successText?: string | null;
  timeoutSeconds: number;
  maxRetries: number;
  ratePerMinute?: number | null;
}

export interface Integration extends Omit<IntegrationInput, 'auth' | 'variables' | 'signingSecret'> {
  id: string;
  auth:
    | { type: 'NONE' }
    | { type: 'BEARER'; hasSecret: boolean }
    | { type: 'BASIC'; username: string; hasSecret: boolean }
    | { type: 'API_KEY'; in: 'HEADER' | 'QUERY'; name: string; hasSecret: boolean };
  variables: (IntegrationVariable & { hasValue: boolean })[];
  hasSigningSecret: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationListItem extends Integration {
  /** Deliveries of the last 7 days. */
  week: { sent: number; failed: number; waiting: number };
  lastDelivery: { status: DeliveryStatus; createdAt: string; error: string | null } | null;
}

export interface IntegrationEventInfo {
  name: string;
  label: string;
  description: string;
  sample: Record<string, unknown>;
}

export interface IntegrationPreset {
  key: string;
  name: string;
  description: string;
  steps: string[];
  docsUrl?: string;
  config: Partial<IntegrationInput>;
}

export interface IntegrationMeta {
  events: IntegrationEventInfo[];
  presets: IntegrationPreset[];
  filters: { name: string; help: string }[];
}

export interface PlaygroundInput {
  integration: IntegrationInput;
  /** The saved integration being edited, so its secrets can be used. */
  integrationId?: string;
  event: string;
  context: Record<string, unknown>;
}

/** A request with its secrets masked. */
export interface SentRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | null;
}

export interface PlaygroundPreview {
  request: SentRequest;
  /** Placeholders that had no value. */
  missing: string[];
}

export interface PlaygroundResult extends PlaygroundPreview {
  ok: boolean;
  error: string | null;
  response: { status: number; headers: Record<string, string>; body: string; durationMs: number } | null;
}

export interface Delivery {
  id: string;
  integrationId: string;
  integration: { id: string; name: string };
  event: string;
  refId: string | null;
  summary: string;
  status: DeliveryStatus;
  attempts: number;
  nextAttemptAt: string;
  lastAttemptAt: string | null;
  responseStatus: number | null;
  durationMs: number | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface DeliveryDetail extends Delivery {
  integration: { id: string; name: string; isActive: boolean };
  context: Record<string, unknown>;
  request: SentRequest | null;
  responseHeaders: Record<string, string> | null;
  responseBody: string | null;
}

type Query = Record<string, string | number | boolean | undefined>;
type RequestFn = <T>(
  method: string,
  path: string,
  body?: unknown,
  query?: Query,
  company?: string | null,
) => Promise<T>;

export const catalogueApi = (request: RequestFn) => ({
  settings: () => request<PhotoCatalogueSettings>('GET', '/admin/catalogues/settings'),
  saveSettings: (body: PhotoCatalogueSettings) =>
    request<PhotoCatalogueSettings>('PUT', '/admin/catalogues/settings', body),
  /** Integrations staff can send a catalogue with. */
  channels: () => request<CatalogueChannel[]>('GET', '/admin/catalogues/channels'),
  list: (saleId?: string) => request<CatalogueSummary[]>('GET', '/admin/catalogues', undefined, { saleId }),
  get: (id: string) => request<CatalogueDetail>('GET', `/admin/catalogues/${id}`),
  /** Prepared on the server; follow it with get until it is READY. */
  create: (body: CatalogueInput) => request<CatalogueDetail>('POST', '/admin/catalogues', body),
  send: (id: string, companyId: string, body: { integrationId: string; phone: string; message?: string }) =>
    request<{ queued: true; phone: string }>('POST', `/admin/catalogues/${id}/send`, { ...body, companyId }),
  retry: (id: string, companyId: string) =>
    request<CatalogueDetail>('POST', `/admin/catalogues/${id}/retry`, { companyId }),
  remove: (id: string, companyId: string) =>
    request<void>('DELETE', `/admin/catalogues/${id}`, undefined, undefined, companyId),
});

export const integrationApi = (request: RequestFn) => ({
  list: () => request<{ items: IntegrationListItem[]; linksArePublic: boolean }>('GET', '/admin/integrations'),
  meta: () => request<IntegrationMeta>('GET', '/admin/integrations/meta'),
  get: (id: string) => request<Integration>('GET', `/admin/integrations/${id}`),
  create: (body: IntegrationInput) => request<Integration>('POST', '/admin/integrations', body),
  update: (id: string, body: IntegrationInput) => request<Integration>('PUT', `/admin/integrations/${id}`, body),
  setActive: (id: string, isActive: boolean) =>
    request<Integration>('PATCH', `/admin/integrations/${id}/active`, { isActive }),
  remove: (id: string) => request<void>('DELETE', `/admin/integrations/${id}`),
  /** Data to try an integration with; phone and email are always empty. */
  sample: (event: string, real: boolean) =>
    request<{ real: boolean; context: Record<string, unknown> }>('GET', '/admin/integrations/sample', undefined, {
      event,
      real,
    }),
  preview: (body: PlaygroundInput) => request<PlaygroundPreview>('POST', '/admin/integrations/preview', body),
  /** Really sends the request once. */
  test: (body: PlaygroundInput) => request<PlaygroundResult>('POST', '/admin/integrations/test', body),
  deliveries: (
    q: { integrationId?: string; status?: DeliveryStatus; event?: string; page?: number; pageSize?: number } = {},
  ) => request<Paged<Delivery>>('GET', '/admin/integrations/deliveries', undefined, q),
  delivery: (id: string) => request<DeliveryDetail>('GET', `/admin/integrations/deliveries/${id}`),
  resend: (id: string) => request<DeliveryDetail>('POST', `/admin/integrations/deliveries/${id}/resend`),
  cancel: (id: string) => request<DeliveryDetail>('POST', `/admin/integrations/deliveries/${id}/cancel`),
});
