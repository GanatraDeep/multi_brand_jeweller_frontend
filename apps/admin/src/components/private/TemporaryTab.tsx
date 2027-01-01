import type { NewLogin, StoreAccess, StoreAccessLink, Storefront } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { KeyRound, Link2, Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../../lib/api';
import { LoadingRows, StatusBadge } from '../affiliates/shared';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, Spinner } from '../ui';
import { ACCESS_STATUS, newPeriod, PeriodField, periodEnd, ShareText, useChange, when } from './shared';

const LINK_STATUS = {
  LIVE: { label: 'Works', tone: 'good' },
  ENDED: { label: 'Time over', tone: 'neutral' },
  REVOKED: { label: 'Ended by you', tone: 'bad' },
} as const;

type Open =
  | { kind: 'new-link' }
  | { kind: 'new-account' }
  | { kind: 'link'; link: StoreAccessLink }
  | { kind: 'account'; account: StoreAccess }
  | { kind: 'login'; login: NewLogin };

/** Links and accounts that open the store for a set time. */
export function TemporaryTab({ sf, siteUrl }: { sf: Storefront; siteUrl: string | null }) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const links = useQuery({
    queryKey: ['private-stores', 'links', sf.id],
    queryFn: () => api.privateStores.links(sf.id),
  });
  const accounts = useQuery({
    queryKey: ['private-stores', 'accounts', sf.id],
    queryFn: () => api.privateStores.customers(sf.id, { temporary: true, pageSize: 200 }),
  });

  return (
    <div className="space-y-6">
      <Card
        className="p-0! sm:p-0!"
        title={<span className="block pt-5 pl-5">Links</span>}
        action={
          <button type="button" className="btn-gold mt-4 mr-4" onClick={() => setOpen({ kind: 'new-link' })}>
            <Plus className="size-4" /> New link
          </button>
        }
      >
        <p className="-mt-2 px-5 pb-4 text-sm text-ink-500">
          Whoever opens the link sees the products without signing in, until it ends. It also works if it is passed on.
        </p>
        <ErrorText error={links.error} />
        {links.isPending ? (
          <LoadingRows />
        ) : !links.data?.length ? (
          <EmptyState icon={<Link2 className="size-5" />} title="No links yet" />
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Made for</th>
                  <th>Status</th>
                  <th>Works until</th>
                  <th>Last opened</th>
                  <th>Made by</th>
                  <th className="text-right">Order requests</th>
                </tr>
              </thead>
              <tbody>
                {links.data.map((l) => (
                  <tr key={l.id} className="clickable" onClick={() => setOpen({ kind: 'link', link: l })}>
                    <td className="font-medium">{l.label}</td>
                    <td>
                      <Badge tone={LINK_STATUS[l.status].tone}>{LINK_STATUS[l.status].label}</Badge>
                    </td>
                    <td className="whitespace-nowrap text-ink-500">{when(l.expiresAt)}</td>
                    <td className="whitespace-nowrap text-ink-500">{l.lastUsedAt ? when(l.lastUsedAt) : 'Not yet'}</td>
                    <td className="whitespace-nowrap text-ink-500">{l.createdBy}</td>
                    <td className="text-right tabular-nums">{l.requests}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        className="p-0! sm:p-0!"
        title={<span className="block pt-5 pl-5">Temporary accounts</span>}
        action={
          <button type="button" className="btn-gold mt-4 mr-4" onClick={() => setOpen({ kind: 'new-account' })}>
            <Plus className="size-4" /> New account
          </button>
        }
      >
        <p className="-mt-2 px-5 pb-4 text-sm text-ink-500">
          A login ID and password you give to one person. They can come back to their bag and orders until it ends.
        </p>
        <ErrorText error={accounts.error} />
        {accounts.isPending ? (
          <LoadingRows />
        ) : !accounts.data?.items.length ? (
          <EmptyState icon={<KeyRound className="size-5" />} title="No temporary accounts yet" />
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Login ID</th>
                  <th>Status</th>
                  <th>Works until</th>
                  <th>Last seen</th>
                  <th className="text-right">Order requests</th>
                </tr>
              </thead>
              <tbody>
                {accounts.data.items.map((a) => (
                  <tr key={a.id} className="clickable" onClick={() => setOpen({ kind: 'account', account: a })}>
                    <td>
                      <span className="block font-medium">{a.customer.name}</span>
                      <span className="text-xs text-ink-400">{a.customer.phone}</span>
                    </td>
                    <td className="font-mono text-xs whitespace-nowrap">{a.loginId}</td>
                    <td>
                      <StatusBadge of={ACCESS_STATUS} value={a.status} />
                    </td>
                    <td className="whitespace-nowrap text-ink-500">{a.expiresAt && when(a.expiresAt)}</td>
                    <td className="whitespace-nowrap text-ink-500">{a.lastSeenAt ? when(a.lastSeenAt) : 'Not yet'}</td>
                    <td className="text-right tabular-nums">{a.requests}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {open?.kind === 'new-link' && (
        <NewLink sf={sf} onClose={close} onMade={(link) => setOpen({ kind: 'link', link })} />
      )}
      {open?.kind === 'link' && <LinkDrawer sf={sf} link={open.link} onClose={close} />}
      {open?.kind === 'new-account' && (
        <NewAccount sf={sf} onClose={close} onMade={(login) => setOpen({ kind: 'login', login })} />
      )}
      {open?.kind === 'account' && (
        <AccountDrawer
          sf={sf}
          a={open.account}
          onClose={close}
          onLogin={(login) => setOpen({ kind: 'login', login })}
        />
      )}
      {open?.kind === 'login' && (
        <Drawer
          open
          onClose={close}
          title="Give them this"
          subtitle="The password is shown only now. You can make a new one at any time."
        >
          <ShareText phone={open.login.access.customer.phone} text={loginText(sf, siteUrl, open.login)} />
        </Drawer>
      )}
    </div>
  );
}

const loginText = (sf: Storefront, siteUrl: string | null, l: NewLogin) =>
  [
    `Hi ${l.access.customer.name}, here is your ${sf.name} account.`,
    ...(siteUrl ? [`Website: ${siteUrl}/account?with=id`] : []),
    `Login ID: ${l.loginId}`,
    `Password: ${l.password}`,
    ...(l.access.expiresAt ? [`It works until ${when(l.access.expiresAt)}.`] : []),
  ].join('\n');

function NewLink({
  sf,
  onClose,
  onMade,
}: {
  sf: Storefront;
  onClose: () => void;
  onMade: (l: StoreAccessLink) => void;
}) {
  const [label, setLabel] = useState('');
  const [period, setPeriod] = useState(newPeriod('7d'));
  const make = useChange(
    () => api.privateStores.createLink(sf.id, { label, expiresAt: periodEnd(period)! }),
    'Link made',
    onMade,
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    make.mutate(undefined);
  };
  return (
    <Drawer open onClose={onClose} title="New link" subtitle={`Opens ${sf.name} without signing in.`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Made for" hint="Only you see this.">
          <input
            className="input"
            required
            minLength={2}
            maxLength={80}
            placeholder="Mehul, Rajkot"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </Field>
        <PeriodField temporary value={period} onChange={setPeriod} />
        <ErrorText error={make.error} />
        <button type="submit" className="btn-gold" disabled={make.isPending}>
          {make.isPending && <Spinner />} Make link
        </button>
      </form>
    </Drawer>
  );
}

function LinkDrawer({ sf, link, onClose }: { sf: Storefront; link: StoreAccessLink; onClose: () => void }) {
  const [period, setPeriod] = useState(newPeriod('7d'));
  const extend = useChange(
    () => api.privateStores.extendLink(sf.id, link.id, periodEnd(period)!),
    (l) => `Works until ${when(l.expiresAt)}`,
    onClose,
  );
  const end = useChange(() => api.privateStores.endLink(sf.id, link.id), 'The link no longer works', onClose);
  return (
    <Drawer
      open
      onClose={onClose}
      title={link.label}
      subtitle={<Badge tone={LINK_STATUS[link.status].tone}>{LINK_STATUS[link.status].label}</Badge>}
    >
      <div className="space-y-6">
        {link.url && (
          <ShareText
            text={`Here is the ${sf.name} collection. Open this link to see the designs and send your order:\n${link.url}\nIt works until ${when(link.expiresAt)}.`}
          />
        )}
        {link.status === 'LIVE' && !link.url && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Add a web address to {sf.name} in Storefronts to get the full link.
          </p>
        )}
        {link.status !== 'REVOKED' && (
          <Card title="Change how long it works">
            <PeriodField temporary value={period} onChange={setPeriod} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-gold"
                disabled={extend.isPending}
                onClick={() => extend.mutate(undefined)}
              >
                {extend.isPending && <Spinner />} Save
              </button>
              {link.status === 'LIVE' && (
                <button
                  type="button"
                  className="btn-danger"
                  disabled={end.isPending}
                  onClick={() => end.mutate(undefined)}
                >
                  {end.isPending && <Spinner />} End it now
                </button>
              )}
            </div>
          </Card>
        )}
        {link.status === 'REVOKED' && <p className="text-sm text-ink-500">Make a new link to let them in again.</p>}
        <ErrorText error={extend.error ?? end.error} />
      </div>
    </Drawer>
  );
}

function NewAccount({ sf, onClose, onMade }: { sf: Storefront; onClose: () => void; onMade: (l: NewLogin) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [period, setPeriod] = useState(newPeriod('7d'));
  const make = useChange(
    () =>
      api.privateStores.createAccount(sf.id, { name, phone: phone.trim() || undefined, expiresAt: periodEnd(period)! }),
    'Account made',
    onMade,
  );
  return (
    <Drawer
      open
      onClose={onClose}
      title="New temporary account"
      subtitle={`You get a login ID and password for ${sf.name}.`}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          make.mutate(undefined);
        }}
      >
        <Field label="Name">
          <input
            className="input"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Phone (optional)" hint="To send the details on WhatsApp">
          <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <PeriodField temporary value={period} onChange={setPeriod} />
        <ErrorText error={make.error} />
        <button type="submit" className="btn-gold" disabled={make.isPending}>
          {make.isPending && <Spinner />} Make account
        </button>
      </form>
    </Drawer>
  );
}

function AccountDrawer({
  sf,
  a,
  onClose,
  onLogin,
}: {
  sf: Storefront;
  a: StoreAccess;
  onClose: () => void;
  onLogin: (l: NewLogin) => void;
}) {
  const [period, setPeriod] = useState(newPeriod('7d'));
  const extend = useChange(
    () => api.privateStores.approve(sf.id, a.id, periodEnd(period)),
    (x) => `Works until ${when(x.expiresAt!)}`,
    onClose,
  );
  const end = useChange(() => api.privateStores.revoke(sf.id, a.id), 'The account no longer works', onClose);
  const password = useChange(() => api.privateStores.newPassword(sf.id, a.id), 'New password made', onLogin);
  const busy = extend.isPending || end.isPending || password.isPending;
  return (
    <Drawer
      open
      onClose={onClose}
      title={a.customer.name}
      subtitle={
        <span className="flex items-center gap-2">
          <span className="font-mono">{a.loginId}</span>
          <StatusBadge of={ACCESS_STATUS} value={a.status} />
        </span>
      }
    >
      <div className="space-y-6">
        <Card title={a.status === 'APPROVED' ? 'Change how long it works' : 'Let them in again'}>
          <PeriodField temporary value={period} onChange={setPeriod} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-gold" disabled={busy} onClick={() => extend.mutate(undefined)}>
              {extend.isPending && <Spinner />} Save
            </button>
            {a.status === 'APPROVED' && (
              <button type="button" className="btn-danger" disabled={busy} onClick={() => end.mutate(undefined)}>
                {end.isPending && <Spinner />} End it now
              </button>
            )}
          </div>
        </Card>
        <Card title="Forgot the password?">
          <p className="-mt-2 mb-4 text-sm text-ink-500">The old one stops working and they are signed out.</p>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => password.mutate(undefined)}>
            {password.isPending ? <Spinner /> : <KeyRound className="size-4" />} Make a new password
          </button>
        </Card>
        <ErrorText error={extend.error ?? end.error ?? password.error} />
      </div>
    </Drawer>
  );
}
