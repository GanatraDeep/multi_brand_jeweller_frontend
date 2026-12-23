import type {
  Integration,
  IntegrationInput,
  IntegrationMeta,
  IntegrationVariable,
  NameValue,
  PlaygroundPreview,
  PlaygroundResult,
} from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Eye, FlaskConical, Plus, Send, Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { DeliveryLog, RequestView, ResponseView } from '../components/DeliveryLog';
import {
  Badge,
  Card,
  cx,
  ErrorText,
  Field,
  PageHeader,
  PasswordInput,
  Segmented,
  Skeleton,
  Spinner,
  Toggle,
} from '../components/ui';
import { api } from '../lib/api';
import { ORDER_STEPS, titleCase } from '../lib/format';
import { fromPreset, fromSaved, type Placeholder, placeholders, withTestPhone } from '../lib/integrations';
import { useSession } from '../lib/session';

const SAVED = 'Saved. Type to replace it.';
const SOURCES = ['ERP', 'WEBSITE', 'DESKTOP_APP', 'PHONE', 'MANUAL'];

export function IntegrationEditorPage() {
  const { id = 'new' } = useParams();
  const [params] = useSearchParams();
  const isNew = id === 'new';
  const meta = useQuery({ queryKey: ['integration-meta'], queryFn: api.integrations.meta, staleTime: Infinity });
  const saved = useQuery({
    queryKey: ['integration', id],
    queryFn: () => api.integrations.get(id),
    enabled: !isNew,
    refetchOnWindowFocus: false,
  });
  const error = meta.error ?? saved.error;
  if (error) return <ErrorText error={error} />;
  if (!meta.data || (!isNew && !saved.data)) return <Skeleton className="h-96 w-full" />;
  return <Editor key={id} meta={meta.data} saved={saved.data ?? null} presetKey={params.get('preset')} />;
}

function Editor({
  meta,
  saved,
  presetKey,
}: {
  meta: IntegrationMeta;
  saved: Integration | null;
  presetKey: string | null;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const preset = meta.presets.find((p) => p.key === (saved?.preset ?? presetKey));
  const [form, setForm] = useState<IntegrationInput>(() => (saved ? fromSaved(saved) : fromPreset(preset)));
  const [tab, setTab] = useState<'setup' | 'playground' | 'log'>('setup');
  const [confirming, setConfirming] = useState(false);
  const set = (patch: Partial<IntegrationInput>) => setForm((f) => ({ ...f, ...patch }));

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['integrations'] });
    void qc.invalidateQueries({ queryKey: ['catalogue-channels'] });
  };
  const save = useMutation({
    mutationFn: () => (saved ? api.integrations.update(saved.id, form) : api.integrations.create(form)),
    onSuccess: (i) => {
      qc.setQueryData(['integration', i.id], i);
      setForm(fromSaved(i));
      refresh();
      toast.success(i.isActive ? `${i.name} saved and on` : `${i.name} saved. Turn it on when you are ready.`);
      if (!saved) navigate(`/settings/integrations/${i.id}`, { replace: true });
    },
  });
  const remove = useMutation({
    mutationFn: () => api.integrations.remove(saved!.id),
    onSuccess: () => {
      refresh();
      toast.success(`Deleted ${saved!.name}`);
      navigate('/settings/integrations');
    },
  });

  return (
    <div>
      <Link
        to="/settings/integrations"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900"
      >
        <ArrowLeft className="size-4" /> WhatsApp & APIs
      </Link>
      <PageHeader
        title={saved ? saved.name : 'New integration'}
        subtitle={preset?.key === 'custom' ? undefined : preset?.name}
        actions={
          <>
            {saved &&
              (confirming ? (
                <>
                  <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
                    Keep it
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate()}
                  >
                    Delete it and its log
                  </button>
                </>
              ) : (
                <button type="button" className="btn-secondary" onClick={() => setConfirming(true)}>
                  <Trash2 className="size-4" /> Delete
                </button>
              ))}
            <button type="button" className="btn-gold" disabled={save.isPending} onClick={() => save.mutate()}>
              {save.isPending && <Spinner />} Save
            </button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Segmented
          value={tab}
          options={[
            { value: 'setup' as const, label: 'Setup' },
            { value: 'playground' as const, label: 'Playground' },
            ...(saved ? [{ value: 'log' as const, label: 'Sent log' }] : []),
          ]}
          onChange={setTab}
        />
        <Toggle checked={form.isActive} onChange={(isActive) => set({ isActive })} label="On" />
      </div>
      <ErrorText error={save.error ?? remove.error} />
      {/* Kept mounted, so data typed in the playground survives a look at the setup. */}
      <div className={cx('mt-4', tab !== 'setup' && 'hidden')}>
        <Setup form={form} set={set} meta={meta} saved={saved} preset={preset} />
      </div>
      <div className={cx('mt-4', tab !== 'playground' && 'hidden')}>
        <Playground form={form} meta={meta} saved={saved} />
      </div>
      {tab === 'log' && saved && (
        <Card className="mt-4">
          <DeliveryLog integrationId={saved.id} events={meta.events} />
        </Card>
      )}
    </div>
  );
}

function Setup({
  form,
  set,
  meta,
  saved,
  preset,
}: {
  form: IntegrationInput;
  set: (patch: Partial<IntegrationInput>) => void;
  meta: IntegrationMeta;
  saved: Integration | null;
  preset: IntegrationMeta['presets'][number] | undefined;
}) {
  const { storefronts } = useSession();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const hasText = form.bodyType === 'JSON' || form.bodyType === 'TEXT';
  const toggleIn = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const setFilter = (patch: Partial<IntegrationInput['filters']>) => set({ filters: { ...form.filters, ...patch } });

  /** Puts a placeholder at the cursor of the payload, or on the clipboard when there is none. */
  const insert = (text: string) => {
    const el = bodyRef.current;
    if (!hasText || !el) {
      navigator.clipboard.writeText(text).then(
        () => toast.success(`Copied ${text}`),
        () => toast.error('Could not copy'),
      );
      return;
    }
    const start = el.selectionStart;
    set({ body: form.body.slice(0, start) + text + form.body.slice(el.selectionEnd) });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-6">
        {!!preset?.steps.length && (
          <div className="rounded-2xl bg-gold-50 px-5 py-4 text-sm text-ink-700 ring-1 ring-gold-100">
            <ol className="list-decimal space-y-1.5 pl-4">
              {preset.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {preset.docsUrl && (
              <a
                className="mt-3 inline-flex items-center gap-1.5 font-medium text-gold-700 hover:underline"
                href={preset.docsUrl}
                target="_blank"
                rel="noreferrer"
              >
                Provider’s guide <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        )}
        <Card title="When it runs">
          <div className="space-y-5">
            <Field label="Name" hint="Staff see it on the send button">
              <input
                className="input"
                maxLength={80}
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {meta.events.map((e) => (
                <Check
                  key={e.name}
                  checked={form.events.includes(e.name)}
                  onChange={() => set({ events: toggleIn(form.events, e.name) })}
                  label={e.label}
                  hint={e.description}
                />
              ))}
            </div>
            <details open={Object.values(form.filters).some((f) => f.length)}>
              <summary className="cursor-pointer text-sm font-medium text-ink-700">Only for some orders</summary>
              <div className="mt-3 space-y-4">
                <Chips
                  label="Brands"
                  none="Every brand"
                  options={storefronts.map((s) => ({ value: s.id, label: s.name }))}
                  value={form.filters.storefrontIds}
                  onToggle={(v) => setFilter({ storefrontIds: toggleIn(form.filters.storefrontIds, v) })}
                />
                <Chips
                  label="Channels"
                  none="Every channel"
                  options={SOURCES.map((s) => ({ value: s, label: titleCase(s) }))}
                  value={form.filters.sources}
                  onToggle={(v) => setFilter({ sources: toggleIn(form.filters.sources, v) })}
                />
                <Chips
                  label="Order steps"
                  none="Every step"
                  options={ORDER_STEPS.map((s) => ({ value: s, label: titleCase(s) }))}
                  value={form.filters.statuses}
                  onToggle={(v) => setFilter({ statuses: toggleIn(form.filters.statuses, v) })}
                />
              </div>
            </details>
          </div>
        </Card>

        <Card title="Variables">
          <p className="-mt-2 mb-4 text-sm text-ink-500">
            Values used in the request as <Mono>{'{{vars.name}}'}</Mono>. Secret ones are encrypted and never shown
            again.
          </p>
          <Variables value={form.variables} saved={saved} onChange={(variables) => set({ variables })} />
        </Card>

        <Card title="Request">
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
              <Field label="Method">
                <select
                  className="input"
                  value={form.method}
                  onChange={(e) => set({ method: e.target.value as IntegrationInput['method'] })}
                >
                  {['POST', 'GET', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              <Field label="Address">
                <input
                  className="input font-mono"
                  placeholder="https://api.example.com/send"
                  value={form.url}
                  onChange={(e) => set({ url: e.target.value })}
                />
              </Field>
            </div>
            <AuthFields form={form} set={set} saved={saved} />
            <Pairs label="Headers" add="Add header" value={form.headers} onChange={(headers) => set({ headers })} />
            <Pairs
              label="Query parameters"
              add="Add parameter"
              value={form.query}
              onChange={(query) => set({ query })}
            />
            {form.method !== 'GET' && (
              <div>
                <p className="label">Payload</p>
                <Segmented
                  value={form.bodyType}
                  options={[
                    { value: 'JSON', label: 'JSON' },
                    { value: 'FORM', label: 'Form' },
                    { value: 'TEXT', label: 'Text / XML' },
                    { value: 'NONE', label: 'None' },
                  ]}
                  onChange={(bodyType) => set({ bodyType })}
                />
                {form.bodyType === 'TEXT' && (
                  <Field label="Content type" className="mt-3 max-w-xs">
                    <input
                      className="input font-mono"
                      placeholder="text/plain"
                      value={form.contentType ?? ''}
                      onChange={(e) => set({ contentType: e.target.value || null })}
                    />
                  </Field>
                )}
                {hasText && (
                  <textarea
                    ref={bodyRef}
                    className="input mt-3 font-mono text-xs leading-relaxed"
                    rows={18}
                    spellCheck={false}
                    aria-label="Payload"
                    value={form.body}
                    onChange={(e) => set({ body: e.target.value })}
                  />
                )}
                {form.bodyType === 'FORM' && (
                  <div className="mt-3">
                    <Pairs
                      label="Fields"
                      add="Add field"
                      value={form.formFields}
                      onChange={(formFields) => set({ formFields })}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        <Card title="Reliability and security">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Wait for an answer (seconds)">
              <NumberInput
                min={1}
                max={60}
                value={form.timeoutSeconds}
                onChange={(n) => set({ timeoutSeconds: n ?? 20 })}
              />
            </Field>
            <Field
              label="Tries after a failure"
              hint="30 seconds, 2 minutes, 10 minutes… apart, when the server is down or busy"
            >
              <NumberInput min={0} max={8} value={form.maxRetries} onChange={(n) => set({ maxRetries: n ?? 0 })} />
            </Field>
            <Field label="Most calls a minute" hint="Empty: no limit">
              <NumberInput
                min={1}
                max={6000}
                value={form.ratePerMinute ?? null}
                onChange={(ratePerMinute) => set({ ratePerMinute })}
              />
            </Field>
            <Field label="Answer must contain" hint="For APIs that answer 200 even when it failed">
              <input
                className="input"
                placeholder={'e.g. "success":true'}
                value={form.successText ?? ''}
                onChange={(e) => set({ successText: e.target.value || null })}
              />
            </Field>
            <Field
              label="Signing secret"
              className="sm:col-span-2"
              hint={
                <>
                  Optional. Adds <Mono>x-ratnakosh-signature</Mono>: HMAC-SHA256 of “timestamp.payload”, so your server
                  can check the call came from here.
                </>
              }
            >
              <PasswordInput
                autoComplete="new-password"
                placeholder={saved?.hasSigningSecret && form.signingSecret !== null ? SAVED : 'At least 8 characters'}
                value={form.signingSecret ?? ''}
                onChange={(e) => set({ signingSecret: e.target.value || undefined })}
              />
            </Field>
            {saved?.hasSigningSecret && (
              <Toggle
                checked={form.signingSecret !== null}
                onChange={(on) => set({ signingSecret: on ? undefined : null })}
                label="Sign requests"
              />
            )}
          </div>
        </Card>
      </div>
      <PlaceholderList form={form} meta={meta} onPick={insert} inserts={hasText} />
    </div>
  );
}

const Mono = ({ children }: { children: ReactNode }) => (
  <code className="rounded bg-ink-100 px-1 py-0.5 font-mono text-[0.85em]">{children}</code>
);

function NumberInput({
  value,
  onChange,
  min,
  max,
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  min: number;
  max: number;
}) {
  return (
    <input
      className="input"
      type="number"
      min={min}
      max={max}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
    />
  );
}

function Check({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input type="checkbox" className="mt-1 accent-gold-500" checked={checked} onChange={onChange} />
      <span>
        <span className="block text-sm font-medium text-ink-900">{label}</span>
        <span className="block text-xs text-ink-500">{hint}</span>
      </span>
    </label>
  );
}

function Chips({
  label,
  none,
  options,
  value,
  onToggle,
}: {
  label: string;
  none: string;
  options: { value: string; label: string }[];
  value: string[];
  onToggle: (v: string) => void;
}) {
  return (
    <div>
      <p className="label">
        {label} {!value.length && <span className="tracking-normal normal-case">({none.toLowerCase()})</span>}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value.includes(o.value)}
            onClick={() => onToggle(o.value)}
            className={cx(
              'rounded-full px-3 py-1 text-sm ring-1 transition ring-inset',
              value.includes(o.value)
                ? 'bg-ink-900 text-white ring-ink-900'
                : 'bg-white text-ink-700 ring-ink-200 hover:ring-ink-400',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function AuthFields({
  form,
  set,
  saved,
}: {
  form: IntegrationInput;
  set: (patch: Partial<IntegrationInput>) => void;
  saved: Integration | null;
}) {
  const a = form.auth;
  const hint = saved && saved.auth.type === a.type && 'hasSecret' in saved.auth && saved.auth.hasSecret ? SAVED : '';
  const pick = (type: IntegrationInput['auth']['type']) =>
    set({
      auth:
        type === 'BASIC'
          ? { type, username: '' }
          : type === 'API_KEY'
            ? { type, in: 'HEADER', name: 'X-API-Key' }
            : { type },
    });
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Sign-in">
        <select
          className="input"
          value={a.type}
          onChange={(e) => pick(e.target.value as IntegrationInput['auth']['type'])}
        >
          <option value="NONE">None, or set in headers</option>
          <option value="BEARER">Bearer token</option>
          <option value="BASIC">Username and password</option>
          <option value="API_KEY">API key</option>
        </select>
      </Field>
      {a.type === 'BEARER' && (
        <Field label="Token" hint="Paste it, or use a secret variable">
          <PasswordInput
            autoComplete="new-password"
            placeholder={hint || '{{vars.access_token}}'}
            value={a.token ?? ''}
            onChange={(e) => set({ auth: { ...a, token: e.target.value || undefined } })}
          />
        </Field>
      )}
      {a.type === 'BASIC' && (
        <>
          <Field label="Username">
            <input
              className="input"
              value={a.username}
              onChange={(e) => set({ auth: { ...a, username: e.target.value } })}
            />
          </Field>
          <Field label="Password">
            <PasswordInput
              autoComplete="new-password"
              placeholder={hint}
              value={a.password ?? ''}
              onChange={(e) => set({ auth: { ...a, password: e.target.value || undefined } })}
            />
          </Field>
        </>
      )}
      {a.type === 'API_KEY' && (
        <>
          <Field label="Goes in">
            <select
              className="input"
              value={a.in}
              onChange={(e) => set({ auth: { ...a, in: e.target.value as 'HEADER' | 'QUERY' } })}
            >
              <option value="HEADER">Header</option>
              <option value="QUERY">Address (query parameter)</option>
            </select>
          </Field>
          <Field label="Key name">
            <input
              className="input font-mono"
              value={a.name}
              onChange={(e) => set({ auth: { ...a, name: e.target.value } })}
            />
          </Field>
          <Field label="Key">
            <PasswordInput
              autoComplete="new-password"
              placeholder={hint}
              value={a.value ?? ''}
              onChange={(e) => set({ auth: { ...a, value: e.target.value || undefined } })}
            />
          </Field>
        </>
      )}
    </div>
  );
}

function Pairs({
  label,
  add,
  value,
  onChange,
}: {
  label: string;
  add: string;
  value: NameValue[];
  onChange: (v: NameValue[]) => void;
}) {
  const update = (i: number, patch: Partial<NameValue>) =>
    onChange(value.map((row, n) => (n === i ? { ...row, ...patch } : row)));
  return (
    <div>
      <p className="label">{label}</p>
      <div className="space-y-2">
        {value.map((row, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[2fr_3fr_auto]">
            <input
              className="input font-mono"
              placeholder="Name"
              aria-label={`${label} name`}
              value={row.name}
              onChange={(e) => update(i, { name: e.target.value })}
            />
            <input
              className="input order-last col-span-2 font-mono sm:order-none sm:col-span-1"
              placeholder="Value or {{placeholder}}"
              aria-label={`${label} value`}
              value={row.value}
              onChange={(e) => update(i, { value: e.target.value })}
            />
            <RemoveButton onClick={() => onChange(value.filter((_, n) => n !== i))} />
          </div>
        ))}
        <button
          type="button"
          className="btn-ghost h-8 px-2 text-xs"
          onClick={() => onChange([...value, { name: '', value: '' }])}
        >
          <Plus className="size-3.5" /> {add}
        </button>
      </div>
    </div>
  );
}

const RemoveButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    className="btn-ghost size-10 px-0 text-ink-400 hover:text-red-600"
    aria-label="Remove"
    onClick={onClick}
  >
    <Trash2 className="size-4" />
  </button>
);

function Variables({
  value,
  saved,
  onChange,
}: {
  value: IntegrationVariable[];
  saved: Integration | null;
  onChange: (v: IntegrationVariable[]) => void;
}) {
  const update = (i: number, patch: Partial<IntegrationVariable>) =>
    onChange(value.map((row, n) => (n === i ? { ...row, ...patch } : row)));
  return (
    <div className="space-y-2">
      {value.map((v, i) => {
        const kept = saved?.variables.some((s) => s.name === v.name && s.secret && s.hasValue);
        return (
          <div
            key={i}
            className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 sm:grid-cols-[2fr_3fr_auto_auto]"
          >
            <input
              className="input font-mono"
              placeholder="name"
              aria-label="Variable name"
              value={v.name}
              onChange={(e) => update(i, { name: e.target.value.replace(/\W/g, '_') })}
            />
            <div className="order-last col-span-3 sm:order-none sm:col-span-1">
              {v.secret ? (
                <PasswordInput
                  autoComplete="new-password"
                  aria-label={`Value of ${v.name}`}
                  placeholder={kept ? SAVED : 'Value'}
                  value={v.value ?? ''}
                  onChange={(e) => update(i, { value: e.target.value || undefined })}
                />
              ) : (
                <input
                  className="input"
                  aria-label={`Value of ${v.name}`}
                  placeholder="Value"
                  value={v.value ?? ''}
                  onChange={(e) => update(i, { value: e.target.value })}
                />
              )}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-ink-600">
              <input
                type="checkbox"
                className="accent-gold-500"
                checked={v.secret}
                onChange={(e) => update(i, { secret: e.target.checked })}
              />
              Secret
            </label>
            <RemoveButton onClick={() => onChange(value.filter((_, n) => n !== i))} />
          </div>
        );
      })}
      <button
        type="button"
        className="btn-ghost h-8 px-2 text-xs"
        onClick={() => onChange([...value, { name: '', value: '', secret: false }])}
      >
        <Plus className="size-3.5" /> Add variable
      </button>
    </div>
  );
}

function PlaceholderList({
  form,
  meta,
  onPick,
  inserts,
}: {
  form: IntegrationInput;
  meta: IntegrationMeta;
  onPick: (text: string) => void;
  inserts: boolean;
}) {
  const [search, setSearch] = useState('');
  const all = useMemo(() => {
    const found = new Map<string, Placeholder>();
    for (const e of meta.events.filter((x) => !form.events.length || form.events.includes(x.name)))
      for (const p of placeholders(e.sample)) if (!found.has(p.text)) found.set(p.text, p);
    return [...found.values()];
  }, [meta.events, form.events]);
  const shown = [
    ...form.variables.filter((v) => v.name).map((v) => ({ text: `{{vars.${v.name}}}`, example: 'your variable' })),
    ...all,
  ].filter((p) => p.text.toLowerCase().includes(search.toLowerCase()));
  return (
    <Card title="Placeholders" className="lg:sticky lg:top-20">
      <p className="-mt-2 mb-3 text-xs text-ink-500">
        {inserts ? 'Click one to put it in the payload at the cursor.' : 'Click one to copy it.'} They are filled in
        when the event happens.
      </p>
      <input
        className="input h-9"
        placeholder="Find, e.g. phone"
        aria-label="Find a placeholder"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ul className="mt-3 max-h-96 space-y-0.5 overflow-y-auto">
        {shown.map((p) => (
          <li key={p.text}>
            <button
              type="button"
              className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-ivory"
              onClick={() => onPick(p.text)}
            >
              <span className="block font-mono text-xs break-all text-ink-900">{p.text}</span>
              <span className="block truncate text-xs text-ink-400">{p.example || '—'}</span>
            </button>
          </li>
        ))}
      </ul>
      <details className="mt-4 text-xs text-ink-600">
        <summary className="cursor-pointer font-medium">Formatting and conditions</summary>
        <ul className="mt-2 space-y-1.5">
          <li>
            <Mono>{'{{#if order.due}}…{{else}}…{{/if}}'}</Mono>
          </li>
          <li>
            <Mono>{'{{#each order.items limit=10 join=","}}…{{/each}}'}</Mono>
          </li>
          {meta.filters.map((f) => (
            <li key={f.name}>
              <Mono>{`{{… | ${f.name}}}`}</Mono> {f.help}
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

function Playground({
  form,
  meta,
  saved,
}: {
  form: IntegrationInput;
  meta: IntegrationMeta;
  saved: Integration | null;
}) {
  const qc = useQueryClient();
  const [event, setEvent] = useState(form.events[0] ?? meta.events[0]!.name);
  const [real, setReal] = useState(false);
  const [phone, setPhone] = useState('');
  const [text, setText] = useState('');
  const [shown, setShown] = useState<PlaygroundPreview | PlaygroundResult | null>(null);
  const sample = useQuery({
    queryKey: ['integration-sample', event, real],
    queryFn: () => api.integrations.sample(event, real),
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (sample.data) setText(JSON.stringify(sample.data.context, null, 2));
  }, [sample.data]);

  const input = () => {
    let context: Record<string, unknown>;
    try {
      context = JSON.parse(text);
    } catch {
      throw new Error('The event data is not valid JSON. Pick the event again to reset it.');
    }
    return {
      integration: form,
      integrationId: saved?.id,
      event,
      context: phone.trim() ? withTestPhone(context, phone) : context,
    };
  };
  const preview = useMutation({
    mutationFn: async () => api.integrations.preview(input()),
    onMutate: () => setShown(null),
    onSuccess: setShown,
  });
  const test = useMutation({
    mutationFn: async () => {
      const used = JSON.stringify([form.url, form.body, form.formFields, form.headers, form.query]);
      if (!phone.trim() && /\b(customer|supplier)\.phone/.test(used))
        throw new Error('Enter your own WhatsApp number to send the test to.');
      return api.integrations.test(input());
    },
    onMutate: () => setShown(null),
    onSuccess: (r) => {
      setShown(r);
      void qc.invalidateQueries({ queryKey: ['deliveries'] });
      if (r.ok) toast.success('The API accepted the test');
      else toast.error('The test failed', { description: r.error ?? undefined });
    },
  });
  const busy = preview.isPending || test.isPending;
  const missing = shown?.missing.filter((m) => !m.startsWith('vars.')) ?? [];
  const missingVars = shown?.missing.filter((m) => m.startsWith('vars.')) ?? [];

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <Card
        title={
          <span className="flex items-center gap-2">
            <FlaskConical className="size-4" /> Try it
          </span>
        }
      >
        <div className="space-y-4">
          <p className="-mt-2 text-sm text-ink-500">
            Uses the setup as it is on screen, saved or not. Customers are never contacted: their phone and email are
            left out of the data.
          </p>
          <Field label="Event">
            <select className="input" value={event} onChange={(e) => setEvent(e.target.value)}>
              {meta.events.map((e) => (
                <option key={e.name} value={e.name}>
                  {e.label}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <p className="label">Data</p>
            <Segmented
              value={real ? 'real' : 'example'}
              options={[
                { value: 'example', label: 'Example' },
                { value: 'real', label: 'Latest real one' },
              ]}
              onChange={(v) => setReal(v === 'real')}
            />
            {real && sample.data && !sample.data.real && (
              <p className="mt-2 text-xs text-amber-800">Nothing like this has happened yet, so this is an example.</p>
            )}
          </div>
          <Field label="Send tests to" hint="Your own number. It replaces the customer’s in the data below.">
            <input
              className="input"
              inputMode="tel"
              placeholder="98250 12345"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          <Field label="Event data (you can edit it)">
            <textarea
              className="input font-mono text-xs leading-relaxed"
              rows={16}
              spellCheck={false}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => preview.mutate()}>
              {preview.isPending ? <Spinner /> : <Eye className="size-4" />} Preview request
            </button>
            <button type="button" className="btn-gold" disabled={busy} onClick={() => test.mutate()}>
              {test.isPending ? <Spinner /> : <Send className="size-4" />} Send test
            </button>
          </div>
          <ErrorText error={sample.error} />
        </div>
      </Card>
      <Card title="Result">
        {(preview.error || test.error) && !shown && <ErrorText error={preview.error ?? test.error} />}
        {!shown && !preview.error && !test.error && (
          <p className="text-sm text-ink-500">
            {busy ? 'Working…' : 'Preview shows the exact request without sending it. Send test calls the API once.'}
          </p>
        )}
        {shown && (
          <div className="space-y-5">
            {'ok' in shown ? (
              <div>
                <Badge tone={shown.ok ? 'good' : 'bad'}>{shown.ok ? 'Accepted' : 'Failed'}</Badge>
                {shown.error && <p className="mt-2 text-sm text-red-700">{shown.error}</p>}
              </div>
            ) : (
              <Badge tone="info">Preview, not sent</Badge>
            )}
            {missingVars.length > 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Missing variables: {missingVars.join(', ')}
              </p>
            )}
            {missing.length > 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Empty in this event: {missing.join(', ')}
              </p>
            )}
            {'response' in shown && shown.response && <ResponseView response={shown.response} />}
            <RequestView request={shown.request} />
          </div>
        )}
      </Card>
    </div>
  );
}
