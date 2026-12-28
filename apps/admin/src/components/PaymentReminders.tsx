import {
  type DuesReport,
  formatInr,
  type ReminderChannel,
  type ReminderResult,
  type ReminderSettings,
} from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCircle2, CircleAlert, CircleMinus, Clock3, Mail, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { Card, cx, Drawer, Field, Skeleton, Toggle } from './ui';

type Party = DuesReport['items'][number];

const CHANNELS: { value: ReminderChannel; label: string; icon: typeof Mail }[] = [
  { value: 'EMAIL', label: 'Email', icon: Mail },
  { value: 'WHATSAPP', label: 'WhatsApp', icon: MessageCircle },
];

const PLACEHOLDERS = ['{name}', '{brand}', '{due}', '{count}', '{bills}'];

/** "Reminded today", "Reminded 3 days ago" … */
export function remindedLabel(at: string) {
  const days = Math.floor((Date.now() - new Date(at).getTime()) / 86_400_000);
  const when = days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return `Reminded ${when}`;
}

/** The message as the first customer will read it. */
function preview(template: string, p: Party) {
  const bills = p.bills.map((b) => `${b.number} · ${formatInr(b.due)} · ${b.days} days`).join('\n');
  return template
    .replaceAll('{name}', p.name)
    .replaceAll('{brand}', p.bills[0]?.storefront ?? p.bills[0]?.company ?? 'your jeweller')
    .replaceAll('{due}', formatInr(p.due))
    .replaceAll('{count}', String(p.bills.length))
    .replaceAll('{bills}', bills);
}

function ChannelPicker({ value, onChange }: { value: ReminderChannel[]; onChange: (v: ReminderChannel[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {CHANNELS.map(({ value: c, label, icon: Icon }) => {
        const on = value.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== c) : [...value, c])}
            className={cx(
              'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium ring-1 transition',
              on ? 'bg-gold-50 text-gold-800 ring-gold-300' : 'bg-white text-ink-500 ring-ink-200 hover:ring-ink-400',
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        );
      })}
    </div>
  );
}

const STATUS = {
  SENT: { icon: CheckCircle2, tone: 'text-emerald-600', label: 'Sent' },
  QUEUED: { icon: Clock3, tone: 'text-emerald-600', label: 'Handed to WhatsApp' },
  FAILED: { icon: CircleAlert, tone: 'text-red-600', label: 'Failed' },
  SKIPPED: { icon: CircleMinus, tone: 'text-ink-400', label: 'Skipped' },
} as const;

/** Send a payment reminder to one customer or many. */
export function RemindDrawer({
  customers,
  onClose,
  onSent,
}: {
  customers: Party[] | null;
  onClose: () => void;
  onSent: () => void;
}) {
  const qc = useQueryClient();
  const settings = useQuery({
    queryKey: ['reminders', 'settings'],
    queryFn: api.reminders.settings,
    enabled: !!customers,
  });
  const [channels, setChannels] = useState<ReminderChannel[]>(['EMAIL', 'WHATSAPP']);
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<ReminderResult[] | null>(null);
  const open = !!customers;

  useEffect(() => {
    if (!open) return;
    setResults(null);
    if (settings.data) setMessage(settings.data.message);
  }, [open, settings.data]);

  const send = useMutation({
    mutationFn: () =>
      api.reminders.send({ customerIds: (customers ?? []).map((c) => c.id as string), channels, message }),
    onSuccess: (r) => {
      setResults(r);
      void qc.invalidateQueries({ queryKey: ['report', 'dues'] });
      const done = r.filter((x) => x.channels.some((c) => c.status === 'SENT' || c.status === 'QUEUED')).length;
      if (done) toast.success(`Reminder sent to ${done} ${done === 1 ? 'customer' : 'customers'}`);
      else toast.error('No reminder went out', { description: 'See the reasons below.' });
    },
  });

  if (!customers) return null;
  const total = customers.reduce((t, p) => t + p.due, 0);
  const noEmail = customers.filter((p) => !p.email).length;
  const noPhone = customers.filter((p) => !p.phone).length;
  const first = customers[0];

  return (
    <Drawer
      open
      onClose={onClose}
      title="Payment reminder"
      subtitle={
        customers.length === 1
          ? `${first.name} owes ${formatInr(first.due)}`
          : `${customers.length} customers owe ${formatInr(total)}`
      }
      footer={
        results ? (
          <div className="flex justify-end">
            <button type="button" className="btn-primary" onClick={onSent}>
              Done
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!channels.length || message.trim().length < 10 || send.isPending}
              onClick={() => send.mutate()}
            >
              <BellRing className="size-4" />
              {send.isPending
                ? 'Sending…'
                : `Send to ${customers.length} ${customers.length === 1 ? 'customer' : 'customers'}`}
            </button>
          </div>
        )
      }
    >
      {results ? (
        <ul className="space-y-2">
          {results.map((r) => (
            <li key={r.customerId}>
              <Card className="p-4 sm:p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium text-ink-950">{r.name}</p>
                  <p className="text-sm text-ink-500 tabular-nums">{formatInr(r.due)}</p>
                </div>
                <ul className="mt-2 space-y-1">
                  {r.channels.map((c) => {
                    const s = STATUS[c.status];
                    return (
                      <li key={c.channel} className="flex items-start gap-2 text-sm">
                        <s.icon className={cx('mt-0.5 size-4 shrink-0', s.tone)} />
                        <span>
                          <span className="font-medium text-ink-800">
                            {c.channel === 'EMAIL' ? 'Email' : 'WhatsApp'}: {s.label}
                          </span>
                          {c.to && c.status !== 'SKIPPED' && <span className="text-ink-500"> · {c.to}</span>}
                          {c.note && <span className="block text-xs text-ink-500">{c.note}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </li>
          ))}
          {!results.length && <p className="text-sm text-ink-500">Nothing is due from these customers any more.</p>}
        </ul>
      ) : (
        <div className="space-y-5">
          <Field label="Send by">
            <ChannelPicker value={channels} onChange={setChannels} />
          </Field>
          {(channels.includes('EMAIL') && noEmail > 0) || (channels.includes('WHATSAPP') && noPhone > 0) ? (
            <p className="rounded-xl bg-gold-50 px-3 py-2 text-xs text-gold-800">
              {[
                channels.includes('EMAIL') && noEmail > 0 && `${noEmail} without an email address`,
                channels.includes('WHATSAPP') && noPhone > 0 && `${noPhone} without a phone number`,
              ]
                .filter(Boolean)
                .join(' and ')}{' '}
              will be skipped on that channel.
            </p>
          ) : null}
          <Field
            label="Message"
            hint={
              <>
                {PLACEHOLDERS.join(' ')} are filled in for each customer. WhatsApp goes out through{' '}
                <Link to="/settings/integrations" className="text-gold-700 hover:underline">
                  Integrations
                </Link>
                .
              </>
            }
          >
            {settings.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : (
              <textarea className="input min-h-36" value={message} onChange={(e) => setMessage(e.target.value)} />
            )}
          </Field>
          {first && message && (
            <div>
              <p className="label">Preview for {first.name}</p>
              <div className="rounded-2xl rounded-tl-sm bg-white p-4 text-sm whitespace-pre-line text-ink-800 shadow-sm ring-1 ring-ink-100">
                {preview(message, first)}
              </div>
            </div>
          )}
          <ReminderHistory customerId={customers.length === 1 ? (first.id as string) : undefined} />
        </div>
      )}
    </Drawer>
  );
}

function ReminderHistory({ customerId }: { customerId?: string }) {
  const log = useQuery({
    queryKey: ['reminders', 'log', customerId],
    queryFn: () => api.reminders.log(customerId),
    enabled: !!customerId,
  });
  if (!customerId || !log.data?.length) return null;
  return (
    <div>
      <p className="label">Earlier reminders</p>
      <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100">
        {log.data.slice(0, 8).map((r) => {
          const s = STATUS[r.status];
          return (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <s.icon className={cx('size-4 shrink-0', s.tone)} />
              <span className="text-ink-700">{r.channel === 'EMAIL' ? 'Email' : 'WhatsApp'}</span>
              <span className="text-ink-400">
                {formatDate(r.createdAt)}
                {r.auto && ' · schedule'}
              </span>
              <span className="ml-auto text-ink-500 tabular-nums">{formatInr(r.amount)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The words of every reminder, and the automatic schedule. */
export function ReminderSettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['reminders', 'settings'], queryFn: api.reminders.settings, enabled: open });
  const [draft, setDraft] = useState<ReminderSettings | null>(null);
  useEffect(() => {
    if (open && q.data) setDraft(q.data);
  }, [open, q.data]);
  const save = useMutation({
    mutationFn: (s: ReminderSettings) => api.reminders.saveSettings(s),
    onSuccess: (s) => {
      qc.setQueryData(['reminders', 'settings'], s);
      toast.success(s.auto.enabled ? 'Reminder schedule is on' : 'Reminder settings saved');
      onClose();
    },
  });
  const auto = draft?.auto;
  const setAuto = (patch: Partial<ReminderSettings['auto']>) =>
    setDraft((d) => (d ? { ...d, auto: { ...d.auto, ...patch } } : d));
  const num = (v: string) => (v === '' ? 0 : Number(v));

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Reminder schedule"
      subtitle="Remind customers who owe money without lifting a finger."
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!draft || save.isPending || (auto?.enabled && !auto.channels.length)}
            onClick={() => draft && save.mutate(draft)}
          >
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      }
    >
      {!draft || !auto ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-6">
          <Card>
            <Toggle
              checked={auto.enabled}
              onChange={(enabled) => setAuto({ enabled })}
              label="Send reminders automatically"
              hint="Checked every half hour. Each customer gets one reminder for all their unpaid bills."
            />
            <div className={cx('mt-5 grid gap-4 sm:grid-cols-3', !auto.enabled && 'pointer-events-none opacity-50')}>
              <Field label="Bills older than" hint="days">
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={auto.minDays}
                  onChange={(e) => setAuto({ minDays: num(e.target.value) })}
                />
              </Field>
              <Field label="Owing at least" hint="₹ in total">
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={auto.minAmount}
                  onChange={(e) => setAuto({ minAmount: num(e.target.value) })}
                />
              </Field>
              <Field label="Repeat every" hint="days, until paid">
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={auto.everyDays}
                  onChange={(e) => setAuto({ everyDays: Math.max(1, num(e.target.value)) })}
                />
              </Field>
              <div className="sm:col-span-3">
                <span className="label">Send by</span>
                <ChannelPicker value={auto.channels} onChange={(channels) => setAuto({ channels })} />
              </div>
            </div>
            {auto.enabled && (
              <p className="mt-4 text-sm text-ink-600">
                Customers owing {formatInr(auto.minAmount)} or more on bills older than {auto.minDays} days get a
                reminder every {auto.everyDays} {auto.everyDays === 1 ? 'day' : 'days'} until they pay.
              </p>
            )}
          </Card>
          <Field label="Message" hint={`${PLACEHOLDERS.join(' ')} are filled in for each customer.`}>
            <textarea
              className="input min-h-40"
              value={draft.message}
              onChange={(e) => setDraft({ ...draft, message: e.target.value })}
            />
          </Field>
          <p className="text-xs text-ink-500">
            Emails go from the mailbox chosen for <b>Invoices</b> in{' '}
            <Link to="/settings/email" className="text-gold-700 hover:underline">
              Email settings
            </Link>
            . WhatsApp needs an integration for “Payment reminder” in{' '}
            <Link to="/settings/integrations" className="text-gold-700 hover:underline">
              Integrations
            </Link>
            .
          </p>
        </div>
      )}
    </Drawer>
  );
}
