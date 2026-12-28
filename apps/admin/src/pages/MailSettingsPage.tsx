import type {
  MailAccount,
  MailAccountInput,
  MailOverview,
  MailProvider,
  MailPurpose,
  OrderEmailStage,
} from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  KeyRound,
  LogIn,
  Mail,
  Pencil,
  Plus,
  Receipt,
  Send,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Badge,
  Card,
  cx,
  Drawer,
  EmptyState,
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
import { formatDate } from '../lib/format';
import { useSession } from '../lib/session';

const PROVIDERS: { value: MailProvider; label: string }[] = [
  { value: 'GMAIL', label: 'Gmail' },
  { value: 'HOSTINGER', label: 'Hostinger' },
  { value: 'OTHER', label: 'Other' },
];

const PURPOSES: { value: MailPurpose; label: string; note: string; icon: ReactNode }[] = [
  {
    value: 'PASSWORD_RESET',
    label: 'Forgot password',
    note: 'Codes to reset a team member’s password',
    icon: <KeyRound className="size-4" />,
  },
  {
    value: 'LOGIN_CODE',
    label: 'Sign-in codes',
    note: 'One-time codes to sign in without a password',
    icon: <LogIn className="size-4" />,
  },
  {
    value: 'ORDER_UPDATES',
    label: 'Order updates',
    note: 'Tells customers when their order moves along',
    icon: <ShoppingBag className="size-4" />,
  },
  { value: 'INVOICES', label: 'Invoices', note: 'Invoices emailed to customers', icon: <Receipt className="size-4" /> },
];

const STAGES: { value: OrderEmailStage; label: string }[] = [
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'VERIFIED', label: 'Confirmed' },
  { value: 'PACKED', label: 'Packed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export function MailSettingsPage() {
  const overview = useQuery({ queryKey: ['mail'], queryFn: api.mail.overview });
  const [editing, setEditing] = useState<MailAccount | 'new' | null>(null);
  const data = overview.data;

  return (
    <div>
      <PageHeader
        title="Email"
        subtitle="Mailboxes the system sends from, and which one sends what."
        actions={
          <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Add mailbox
          </button>
        }
      />
      <ErrorText error={overview.error} />
      <div className="space-y-6">
        <Card title="Mailboxes">
          <p className="-mt-2 mb-4 text-sm text-ink-500">
            Add as many as you like, for example a “Support” inbox and a separate “Orders” inbox. One is always the{' '}
            <strong className="text-ink-800">default</strong>: anything not given its own mailbox below goes out from
            it.
          </p>
          {overview.isLoading && <Skeleton className="h-20 w-full" />}
          {data && data.accounts.length === 0 && (
            <EmptyState
              icon={<Mail className="size-5" />}
              title="No mailbox yet"
              action={
                <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
                  <Plus className="size-4" /> Add mailbox
                </button>
              }
            >
              Add one to send password reset codes, sign-in codes, order updates and invoices.
            </EmptyState>
          )}
          <div className="space-y-3">
            {data?.accounts.map((a) => (
              <AccountRow key={a.id} account={a} onEdit={() => setEditing(a)} />
            ))}
          </div>
        </Card>

        {data && data.accounts.length > 0 && <Routes data={data} />}

        <Card
          title={
            <span className="flex items-center gap-2">
              <Info className="size-4" /> How to set up a mailbox
            </span>
          }
        >
          <Help />
        </Card>
      </div>
      <AccountDrawer
        account={editing === 'new' ? null : editing}
        open={editing !== null}
        presets={data?.presets}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function AccountRow({ account: a, onEdit }: { account: MailAccount; onEdit: () => void }) {
  const qc = useQueryClient();
  const { me } = useSession();
  const [testTo, setTestTo] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['mail'] });
  const test = useMutation({
    mutationFn: () => api.mail.test(a.id, testTo!),
    onSuccess: (r) => {
      void refresh();
      if (r.ok) {
        toast.success(`Test email sent to ${testTo}`);
        setTestTo(null);
      } else toast.error('The mailbox refused the test', { description: r.error });
    },
  });
  const makeDefault = useMutation({
    mutationFn: () => api.mail.updateAccount(a.id, { isDefault: true }),
    onSuccess: () => {
      void refresh();
      toast.success(`${a.name} is now the default`);
    },
  });
  const remove = useMutation({
    mutationFn: () => api.mail.removeAccount(a.id),
    onSuccess: () => {
      void refresh();
      toast.success(`Removed ${a.name}`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not remove'),
  });

  return (
    <div className="rounded-xl border border-ink-200/70 p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-semibold text-ink-900">{a.name}</span>
        <Badge tone="neutral">{PROVIDERS.find((p) => p.value === a.provider)?.label}</Badge>
        {a.isDefault && (
          <Badge tone="gold">
            <Star className="size-3" /> Default
          </Badge>
        )}
        <Badge tone={a.isEnabled ? 'good' : 'neutral'}>{a.isEnabled ? 'On' : 'Off'}</Badge>
        <span className="font-mono text-sm text-ink-500">{a.fromEmail}</span>
        <div className="ml-auto flex flex-wrap gap-1.5">
          <IconButton label="Send a test email" onClick={() => setTestTo(testTo === null ? me.email : null)}>
            <Send className="size-4" />
          </IconButton>
          <IconButton label="Edit" onClick={onEdit}>
            <Pencil className="size-4" />
          </IconButton>
          {!a.isDefault && (
            <>
              <IconButton label="Make default" onClick={() => makeDefault.mutate()}>
                <Star className="size-4" />
              </IconButton>
              <IconButton label="Delete" onClick={() => remove.mutate()} danger>
                <Trash2 className="size-4" />
              </IconButton>
            </>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-xs text-ink-500">
        {a.fromName} · {a.host}:{a.port} {a.secure ? 'SSL' : 'STARTTLS'}
        {a.purposes.length > 0 &&
          ` · Sends ${a.purposes.map((p) => PURPOSES.find((x) => x.value === p)?.label.toLowerCase()).join(', ')}`}
      </p>
      {a.lastTestAt && (
        <p className={cx('mt-2 flex items-start gap-1.5 text-xs', a.lastTestOk ? 'text-emerald-700' : 'text-rose-700')}>
          {a.lastTestOk ? (
            <CheckCircle2 className="mt-px size-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="mt-px size-3.5 shrink-0" />
          )}
          {a.lastTestOk ? `Test sent ${formatDate(a.lastTestAt)}` : `Last test failed: ${a.lastError}`}
        </p>
      )}
      {testTo !== null && (
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            test.mutate();
          }}
        >
          <input
            className="input h-9 max-w-xs"
            type="email"
            required
            aria-label="Send the test to"
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
          />
          <button type="submit" className="btn-primary h-9" disabled={test.isPending}>
            {test.isPending ? <Spinner /> : <Send className="size-4" />} Send test
          </button>
        </form>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cx(
        'grid size-9 place-items-center rounded-lg border border-ink-200 text-ink-600 transition hover:bg-ink-50',
        danger ? 'hover:border-rose-200 hover:text-rose-700' : 'hover:text-ink-900',
      )}
    >
      {children}
    </button>
  );
}

/** Which mailbox sends each purpose, and which order stages email the customer. */
function Routes({ data }: { data: MailOverview }) {
  const qc = useQueryClient();
  const initial = () =>
    Object.fromEntries(data.routes.map((r) => [r.purpose, r.accountId ?? ''])) as Record<string, string>;
  const [picks, setPicks] = useState(initial);
  const [orders, setOrders] = useState(data.orderUpdates);
  useEffect(() => {
    setPicks(initial());
    setOrders(data.orderUpdates);
  }, [data]);
  const fallback = data.accounts.find((a) => a.isDefault);
  const save = useMutation({
    mutationFn: () =>
      api.mail.setRoutes({
        routes: PURPOSES.map((p) => ({ purpose: p.value, accountId: picks[p.value] || null })),
        orderUpdates: orders,
      }),
    onSuccess: (d) => {
      qc.setQueryData(['mail'], d);
      toast.success('Email choices saved');
    },
  });
  const toggleStage = (s: OrderEmailStage) =>
    setOrders((o) => ({ ...o, stages: o.stages.includes(s) ? o.stages.filter((x) => x !== s) : [...o.stages, s] }));

  return (
    <Card
      title="Which mailbox sends what"
      action={
        <button type="button" className="btn-gold" onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? <Spinner /> : null} Save choices
        </button>
      }
    >
      <div className="divide-y divide-ink-100">
        {PURPOSES.map((p) => (
          <div key={p.value} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-700">
                  {p.icon}
                </span>
                <div>
                  <p className="font-medium text-ink-900">{p.label}</p>
                  <p className="text-xs text-ink-500">{p.note}</p>
                </div>
              </div>
              <select
                className="input h-9 w-full py-0 sm:w-72"
                aria-label={`Mailbox for ${p.label}`}
                value={picks[p.value] ?? ''}
                onChange={(e) => setPicks((x) => ({ ...x, [p.value]: e.target.value }))}
              >
                <option value="">Default{fallback ? ` (${fallback.name} · ${fallback.fromEmail})` : ''}</option>
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.id} disabled={!a.isEnabled}>
                    {a.name} · {a.fromEmail}
                    {a.isEnabled ? '' : ' (off)'}
                  </option>
                ))}
              </select>
            </div>
            {p.value === 'ORDER_UPDATES' && (
              <div className="mt-3 rounded-xl bg-ink-50/70 p-3 sm:ml-12">
                <Toggle
                  checked={orders.enabled}
                  onChange={(enabled) => setOrders((o) => ({ ...o, enabled }))}
                  label="Email customers about their orders"
                  hint="Only customers with an email address get these."
                />
                {orders.enabled && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {STAGES.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        aria-pressed={orders.stages.includes(s.value)}
                        onClick={() => toggleStage(s.value)}
                        className={cx(
                          'rounded-full border px-3 py-1 text-xs font-medium transition',
                          orders.stages.includes(s.value)
                            ? 'border-gold-500 bg-gold-50 text-gold-800'
                            : 'border-ink-200 bg-white text-ink-500 hover:border-ink-300',
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <ErrorText error={save.error} />
    </Card>
  );
}

type Form = Required<Omit<MailAccountInput, 'replyTo' | 'password'>> & { password: string; replyTo: string };

const emptyForm = (): Form => ({
  name: '',
  provider: 'HOSTINGER',
  host: '',
  port: 465,
  secure: true,
  username: '',
  password: '',
  fromName: '',
  fromEmail: '',
  replyTo: '',
  isDefault: false,
  isEnabled: true,
});

function AccountDrawer({
  account,
  open,
  presets,
  onClose,
}: {
  account: MailAccount | null;
  open: boolean;
  presets?: MailOverview['presets'];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState<Form>(emptyForm);
  // Username follows the from address until the owner types a different one.
  const [userTouched, setUserTouched] = useState(false);
  useEffect(() => {
    if (!open) return;
    setUserTouched(!!account);
    setF(
      account
        ? {
            name: account.name,
            provider: account.provider,
            host: account.host,
            port: account.port,
            secure: account.secure,
            username: account.username,
            password: '',
            fromName: account.fromName,
            fromEmail: account.fromEmail,
            replyTo: account.replyTo ?? '',
            isDefault: account.isDefault,
            isEnabled: account.isEnabled,
          }
        : emptyForm(),
    );
  }, [open, account]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const preset = f.provider !== 'OTHER' ? presets?.[f.provider] : undefined;

  const save = useMutation({
    mutationFn: () => {
      const body: Partial<MailAccountInput> = {
        name: f.name.trim(),
        provider: f.provider,
        ...(f.provider === 'OTHER' ? { host: f.host.trim(), port: Number(f.port), secure: f.secure } : {}),
        username: f.username.trim(),
        fromName: f.fromName.trim(),
        fromEmail: f.fromEmail.trim(),
        replyTo: f.replyTo.trim() || null,
        isEnabled: f.isEnabled,
        ...(f.isDefault ? { isDefault: true } : {}),
        ...(f.password ? { password: f.password } : {}),
      };
      return account ? api.mail.updateAccount(account.id, body) : api.mail.createAccount(body as MailAccountInput);
    },
    onSuccess: (a) => {
      void qc.invalidateQueries({ queryKey: ['mail'] });
      void qc.invalidateQueries({ queryKey: ['auth-options'] });
      toast.success(`Saved ${a.name}. Send a test to check it works.`);
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={account ? `Edit ${account.name}` : 'Add mailbox'}
      subtitle="The password is stored encrypted and never shown again."
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="mail-account" className="btn-gold" disabled={save.isPending}>
            {save.isPending ? <Spinner /> : null} Save mailbox
          </button>
        </div>
      }
    >
      <form id="mail-account" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <p className="label mb-1.5">Provider</p>
          <Segmented value={f.provider} onChange={(v) => set('provider', v)} options={PROVIDERS} />
          <p className="mt-1.5 text-xs text-ink-500">
            {preset
              ? `Server ${preset.host}, port ${preset.port}, SSL. Filled in for you.`
              : 'Enter the SMTP details from your email provider.'}
          </p>
        </div>
        <Field label="Mailbox name" hint="Only for you, e.g. Support or Orders">
          <input
            className="input"
            required
            maxLength={60}
            value={f.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </Field>
        <Field label="Sender name" hint="What customers see, e.g. Yamiluxe">
          <input
            className="input"
            required
            maxLength={80}
            value={f.fromName}
            onChange={(e) => set('fromName', e.target.value)}
          />
        </Field>
        <Field label="Send from (email)" className="sm:col-span-2">
          <input
            className="input"
            type="email"
            required
            value={f.fromEmail}
            placeholder={f.provider === 'GMAIL' ? 'you@gmail.com' : 'info@yourbrand.com'}
            onChange={(e) => {
              const v = e.target.value;
              setF((x) => ({ ...x, fromEmail: v, username: userTouched ? x.username : v }));
            }}
          />
        </Field>
        <Field label="Username" hint="Usually the full email address">
          <input
            className="input"
            required
            autoComplete="off"
            value={f.username}
            onChange={(e) => {
              setUserTouched(true);
              set('username', e.target.value);
            }}
          />
        </Field>
        <Field
          label={f.provider === 'GMAIL' ? 'App password' : 'Password'}
          hint={account?.hasPassword ? 'Leave empty to keep the saved one' : undefined}
        >
          <PasswordInput
            required={!account}
            autoComplete="new-password"
            value={f.password}
            onChange={(e) => set('password', e.target.value)}
          />
        </Field>
        {f.provider === 'OTHER' && (
          <>
            <Field label="SMTP server" className="sm:col-span-2">
              <input
                className="input font-mono"
                required
                placeholder="smtp.zoho.in"
                value={f.host}
                onChange={(e) => set('host', e.target.value)}
              />
            </Field>
            <Field label="Port">
              <input
                className="input"
                type="number"
                min={1}
                max={65535}
                required
                value={f.port}
                onChange={(e) => {
                  const port = Number(e.target.value);
                  setF((x) => ({ ...x, port, secure: port === 465 ? true : port === 587 ? false : x.secure }));
                }}
              />
            </Field>
            <div>
              <p className="label mb-1.5">Security</p>
              <Segmented
                value={f.secure ? 'ssl' : 'tls'}
                onChange={(v) => set('secure', v === 'ssl')}
                options={[
                  { value: 'ssl', label: 'SSL (465)' },
                  { value: 'tls', label: 'STARTTLS (587)' },
                ]}
              />
            </div>
          </>
        )}
        <Field label="Reply-to (optional)" className="sm:col-span-2" hint="Where customer replies should go">
          <input className="input" type="email" value={f.replyTo} onChange={(e) => set('replyTo', e.target.value)} />
        </Field>
        <div className="space-y-3 sm:col-span-2">
          <Toggle
            checked={f.isEnabled}
            onChange={(v) => set('isEnabled', v)}
            label="Mailbox is on"
            disabled={account?.isDefault}
            note={account?.isDefault ? 'The default mailbox stays on' : undefined}
          />
          <Toggle
            checked={f.isDefault}
            onChange={(v) => set('isDefault', v)}
            label="Make this the default mailbox"
            disabled={account?.isDefault}
          />
        </div>
        <div className="sm:col-span-2">
          <ErrorText error={save.error} />
        </div>
      </form>
    </Drawer>
  );
}

function HelpItem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-ink-200/70 [&_li]:mt-1.5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium text-ink-800">
        {title}
        <ChevronDown className="size-4 text-ink-400 transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-ink-100 px-4 py-3 text-sm text-ink-600">{children}</div>
    </details>
  );
}

function Help() {
  return (
    <div className="space-y-2">
      <HelpItem title="Using Gmail">
        <ol className="list-decimal pl-5">
          <li>Turn on 2-Step Verification for the Google account.</li>
          <li>
            Open <span className="font-mono">myaccount.google.com/apppasswords</span>, create an app password named
            “Ratnakosh”, and copy the 16 letters.
          </li>
          <li>Pick Gmail above, use the Gmail address as “Send from” and the app password as the password.</li>
          <li>Gmail sends up to about 500 emails a day from a personal account.</li>
        </ol>
      </HelpItem>
      <HelpItem title="Using a Hostinger email (e.g. you@yourbrand.com)">
        <ol className="list-decimal pl-5">
          <li>In Hostinger hPanel, open Emails and create the mailbox if it doesn’t exist.</li>
          <li>Pick Hostinger above. The server (smtp.hostinger.com, port 465, SSL) is filled in for you.</li>
          <li>Use the full email address as the username and the mailbox password as the password.</li>
          <li>Add Hostinger’s SPF and DKIM records to the domain so emails don’t land in spam.</li>
        </ol>
      </HelpItem>
      <HelpItem title="Using any other provider (Outlook, Zoho, your own mail server)">
        <ol className="list-decimal pl-5">
          <li>Find the provider’s SMTP settings: server name, port and security.</li>
          <li>
            Zoho India: <span className="font-mono">smtp.zoho.in</span>, 465, SSL. Outlook/Microsoft 365:{' '}
            <span className="font-mono">smtp.office365.com</span>, 587, STARTTLS.
          </li>
          <li>Pick Other above and enter them. Port 465 uses SSL; 587 uses STARTTLS.</li>
          <li>Save, then press the send button on the mailbox to send yourself a test.</li>
        </ol>
      </HelpItem>
    </div>
  );
}
