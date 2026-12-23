import type { Integration, IntegrationInput, IntegrationPreset } from '@jeweller/api';

const EMPTY: IntegrationInput = {
  name: '',
  preset: 'custom',
  isActive: false,
  events: [],
  filters: { storefrontIds: [], sources: [], statuses: [] },
  method: 'POST',
  url: '',
  auth: { type: 'NONE' },
  headers: [],
  query: [],
  variables: [],
  bodyType: 'JSON',
  body: '',
  formFields: [],
  contentType: null,
  successText: null,
  timeoutSeconds: 20,
  maxRetries: 4,
  ratePerMinute: null,
};

export const fromPreset = (p: IntegrationPreset | undefined): IntegrationInput => ({
  ...EMPTY,
  ...p?.config,
  preset: p?.key ?? 'custom',
});

/** Saved integration → form. Secrets stay out: leaving them out when saving keeps them. */
export function fromSaved(i: Integration): IntegrationInput {
  const { id: _i, createdAt: _c, updatedAt: _u, hasSigningSecret: _s, auth, variables, ...rest } = i;
  const { hasSecret: _h, ...plainAuth } = auth as typeof auth & { hasSecret?: boolean };
  return {
    ...rest,
    auth: plainAuth as IntegrationInput['auth'],
    variables: variables.map((v) =>
      v.secret ? { name: v.name, secret: true } : { name: v.name, value: v.value, secret: false },
    ),
  };
}

export interface Placeholder {
  text: string;
  example: string;
}

/** Lists the placeholders of an event's example data. Lists become a ready {{#each}} block. */
export function placeholders(data: Record<string, unknown>, prefix = ''): Placeholder[] {
  return Object.entries(data).flatMap(([key, value]): Placeholder[] => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      const row = (value[0] ?? {}) as Record<string, unknown>;
      const fields = Object.keys(row);
      return [
        {
          text: `{{#each ${path} join=","}}{{${fields[0] ?? 'this'}}}{{/each}}`,
          example: `repeats for each: ${fields.join(', ')}`,
        },
      ];
    }
    if (value && typeof value === 'object') return placeholders(value as Record<string, unknown>, path);
    return [{ text: `{{${path}}}`, example: String(value ?? '') }];
  });
}

/** Puts the tester's own number wherever the event has a customer's or supplier's. */
export function withTestPhone(context: Record<string, unknown>, raw: string) {
  const out = { ...context };
  for (const who of ['customer', 'supplier']) {
    const party = out[who] as Record<string, unknown> | undefined;
    if (!party) continue;
    const code = String(party.countryCode ?? '91');
    let phone = raw.replace(/\D/g, '');
    if (phone.length === 10 && !raw.trim().startsWith('+')) phone = code + phone;
    out[who] = { ...party, phone, phoneLocal: phone.startsWith(code) ? phone.slice(code.length) : phone };
  }
  return out;
}
