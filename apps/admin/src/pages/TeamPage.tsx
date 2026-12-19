import type { StaffUser } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Crown, Plus, ShieldCheck, Users } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Badge,
  BrandDot,
  Card,
  cx,
  Drawer,
  EmptyState,
  ErrorText,
  Field,
  PageHeader,
  Skeleton,
  Spinner,
} from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

const PERMISSION_LABELS: Record<string, string> = {
  'products.read': 'View products',
  'products.write': 'Edit products',
  'prices.write': 'Change prices',
  'inventory.read': 'View stock',
  'purchases.read': 'View purchases',
  'purchases.write': 'Record purchases',
  'sales.read': 'View orders',
  'sales.write': 'Create and process orders',
  'users.manage': 'Manage team',
};

const ROLE_PRESETS: { label: string; permissions: string[] }[] = [
  { label: 'Sales', permissions: ['products.read', 'inventory.read', 'sales.read', 'sales.write'] },
  {
    label: 'Warehouse',
    permissions: ['products.read', 'inventory.read', 'purchases.read', 'purchases.write', 'sales.read'],
  },
  { label: 'Catalogue', permissions: ['products.read', 'products.write', 'prices.write', 'inventory.read'] },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function TeamPage() {
  const { companies } = useSession();
  const users = useQuery({ queryKey: ['users'], queryFn: api.users.list });
  const [editing, setEditing] = useState<StaffUser | 'new' | null>(null);

  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Give each person access to the brands they work on, with only the actions they need."
        actions={
          <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Add member
          </button>
        }
      />
      {users.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : !users.data?.length ? (
        <Card>
          <EmptyState icon={<Users className="size-5" />} title="Just you so far" />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {users.data.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setEditing(u)}
              className="card text-left transition hover:shadow-pop"
            >
              <div className="flex items-center gap-3">
                <span
                  className={cx(
                    'flex size-11 items-center justify-center rounded-full text-sm font-semibold',
                    u.isSuperAdmin
                      ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-white'
                      : 'bg-ink-100 text-ink-700',
                  )}
                >
                  {initials(u.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{u.name}</p>
                  <p className="truncate text-xs text-ink-400">{u.email}</p>
                </div>
                {!u.isActive && <Badge tone="bad">Disabled</Badge>}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {u.isSuperAdmin ? (
                  <Badge tone="gold">
                    <Crown className="mr-1 size-3" /> Owner · all brands
                  </Badge>
                ) : u.memberships.length ? (
                  u.memberships.map((m) => {
                    const c = companies.find((x) => x.id === m.companyId);
                    return (
                      <Badge key={m.companyId}>
                        <BrandDot color={c?.color} className="mr-1.5" />
                        {c?.name ?? 'Company'} · {m.isCompanyAdmin ? 'Admin' : `${m.permissions.length} rights`}
                      </Badge>
                    );
                  })
                ) : (
                  <span className="text-xs text-ink-400">No brand access yet</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
      <MemberDrawer user={editing} onClose={() => setEditing(null)} />
    </>
  );
}

type Access = Record<string, { enabled: boolean; isCompanyAdmin: boolean; permissions: string[] }>;

function MemberDrawer({ user, onClose }: { user: StaffUser | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { companies, me } = useSession();
  const permissions = useQuery({ queryKey: ['permissions'], queryFn: api.users.permissions, enabled: !!user });
  const existing = user && user !== 'new' ? user : null;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [access, setAccess] = useState<Access>({});

  useEffect(() => {
    if (!user) return;
    setName(existing?.name ?? '');
    setEmail(existing?.email ?? '');
    setPhone(existing?.phone ?? '');
    setPassword('');
    setIsSuperAdmin(existing?.isSuperAdmin ?? false);
    setIsActive(existing?.isActive ?? true);
    const next: Access = {};
    for (const m of existing?.memberships ?? [])
      next[m.companyId] = { enabled: true, isCompanyAdmin: m.isCompanyAdmin, permissions: m.permissions };
    setAccess(next);
  }, [user, existing]);

  const row = (id: string) => access[id] ?? { enabled: false, isCompanyAdmin: false, permissions: [] };
  const patch = (id: string, p: Partial<Access[string]>) => setAccess((a) => ({ ...a, [id]: { ...row(id), ...p } }));
  const togglePerm = (id: string, perm: string) => {
    const cur = row(id).permissions;
    patch(id, { permissions: cur.includes(perm) ? cur.filter((x) => x !== perm) : [...cur, perm] });
  };

  const save = useMutation({
    mutationFn: async () => {
      const saved = existing
        ? await api.users.update(existing.id, {
            name,
            phone,
            isActive,
            isSuperAdmin,
            ...(password ? { password } : {}),
          })
        : await api.users.create({ name, email, phone: phone || undefined, password, isSuperAdmin });
      return api.users.setMemberships(
        saved.id,
        Object.entries(access)
          .filter(([, a]) => a.enabled)
          .map(([companyId, a]) => ({ companyId, isCompanyAdmin: a.isCompanyAdmin, permissions: a.permissions })),
      );
    },
    onSuccess: (u) => {
      void qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(existing ? `${u.name} updated` : `${u.name} can now sign in`);
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const isSelf = existing?.id === me.id;

  return (
    <Drawer
      open={!!user}
      onClose={onClose}
      wide
      title={existing ? existing.name : 'Add team member'}
      subtitle={existing?.email ?? 'They sign in with this email and password.'}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="member-form" className="btn-gold" disabled={save.isPending}>
            {save.isPending ? <Spinner /> : existing ? 'Save changes' : 'Add member'}
          </button>
        </div>
      }
    >
      <form id="member-form" onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Email">
            <input
              className="input"
              type="email"
              required
              disabled={!!existing}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Phone">
            <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field
            label={existing ? 'New password' : 'Password'}
            hint={existing ? 'Leave empty to keep the current one' : 'At least 8 characters'}
          >
            <input
              className="input"
              type="password"
              minLength={8}
              required={!existing}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl bg-ivory p-4">
            <span className="flex items-center gap-2">
              <Crown className="size-4 text-gold-600" />
              <span>
                <span className="block text-sm font-medium">Owner access</span>
                <span className="text-xs text-ink-400">Everything, across all brands</span>
              </span>
            </span>
            <input
              type="checkbox"
              className="size-5 accent-gold-500"
              checked={isSuperAdmin}
              disabled={isSelf}
              onChange={(e) => setIsSuperAdmin(e.target.checked)}
            />
          </label>
          {existing && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-ivory p-4">
              <span>
                <span className="block text-sm font-medium">Can sign in</span>
                <span className="text-xs text-ink-400">Turn off to disable the account</span>
              </span>
              <input
                type="checkbox"
                className="size-5 accent-gold-500"
                checked={isActive}
                disabled={isSelf}
                onChange={(e) => setIsActive(e.target.checked)}
              />
            </label>
          )}
        </div>

        {!isSuperAdmin && (
          <div>
            <p className="label">Brand access</p>
            <div className="space-y-3">
              {companies.map((c) => {
                const r = row(c.id);
                return (
                  <div
                    key={c.id}
                    className={cx(
                      'rounded-xl border p-4 transition',
                      r.enabled ? 'border-ink-200 bg-white' : 'border-dashed border-ink-200',
                    )}
                  >
                    <label className="flex cursor-pointer items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-medium">
                        <BrandDot color={c.color} /> {c.name}
                      </span>
                      <input
                        type="checkbox"
                        className="size-4 accent-gold-500"
                        checked={r.enabled}
                        onChange={(e) => patch(c.id, { enabled: e.target.checked })}
                      />
                    </label>
                    {r.enabled && (
                      <div className="mt-3 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex cursor-pointer items-center gap-2 rounded-full bg-gold-50 px-3 py-1.5 text-xs font-medium text-gold-700">
                            <input
                              type="checkbox"
                              className="accent-gold-500"
                              checked={r.isCompanyAdmin}
                              onChange={(e) => patch(c.id, { isCompanyAdmin: e.target.checked })}
                            />
                            <ShieldCheck className="size-3.5" /> Brand admin (all rights)
                          </label>
                          {!r.isCompanyAdmin &&
                            ROLE_PRESETS.map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                className="rounded-full px-3 py-1.5 text-xs font-medium text-ink-500 ring-1 ring-ink-200 hover:ring-ink-400"
                                onClick={() => patch(c.id, { permissions: p.permissions })}
                              >
                                {p.label} preset
                              </button>
                            ))}
                        </div>
                        {!r.isCompanyAdmin && (
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            {(permissions.data ?? []).map((perm) => (
                              <label
                                key={perm}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-ivory"
                              >
                                <input
                                  type="checkbox"
                                  className="accent-gold-500"
                                  checked={r.permissions.includes(perm)}
                                  onChange={() => togglePerm(c.id, perm)}
                                />
                                {PERMISSION_LABELS[perm] ?? perm}
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <ErrorText error={save.error} />
      </form>
    </Drawer>
  );
}
