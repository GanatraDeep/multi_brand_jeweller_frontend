import type { Role, StaffUser } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Crown, KeyRound, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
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
  PasswordInput,
  Segmented,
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
  'hr.manage': 'Staff, attendance and pay',
  'affiliates.manage': 'Affiliates and their payouts',
  'access.manage': 'Customers, links and accounts of private stores',
  'accounting.read': 'View accounts and reports',
  'accounting.write': 'Record and change accounts',
};

const PERMISSION_GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Catalogue', keys: ['products.read', 'products.write', 'prices.write'] },
  { title: 'Stock and purchases', keys: ['inventory.read', 'purchases.read', 'purchases.write'] },
  { title: 'Orders', keys: ['sales.read', 'sales.write'] },
  { title: 'Team', keys: ['users.manage'] },
  { title: 'People', keys: ['hr.manage'] },
  { title: 'Affiliates', keys: ['affiliates.manage'] },
  { title: 'Private stores', keys: ['access.manage'] },
  { title: 'Accounting', keys: ['accounting.read', 'accounting.write'] },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function TeamPage() {
  const [tab, setTab] = useState<'members' | 'roles'>('members');
  const [editingRole, setEditingRole] = useState<Role | 'new' | null>(null);
  const [editing, setEditing] = useState<StaffUser | 'new' | null>(null);
  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Create roles once, then give each person a role in each brand they work on."
        actions={
          tab === 'members' ? (
            <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
              <Plus className="size-4" /> Add member
            </button>
          ) : (
            <button type="button" className="btn-gold" onClick={() => setEditingRole('new')}>
              <Plus className="size-4" /> New role
            </button>
          )
        }
      />
      <div className="mb-5">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'members', label: 'Members' },
            { value: 'roles', label: 'Roles' },
          ]}
        />
      </div>
      {tab === 'members' ? <Members onEdit={setEditing} /> : <Roles onEdit={setEditingRole} />}
      <MemberDrawer user={editing} onClose={() => setEditing(null)} />
      <RoleDrawer role={editingRole} onClose={() => setEditingRole(null)} />
    </>
  );
}

function Members({ onEdit }: { onEdit: (u: StaffUser) => void }) {
  const { companies } = useSession();
  const users = useQuery({ queryKey: ['users'], queryFn: api.users.list });
  const setEditing = onEdit;
  return (
    <>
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
                        {c?.name ?? 'Company'} ·{' '}
                        {m.isCompanyAdmin
                          ? 'Admin'
                          : m.role
                            ? `${m.role.name}${m.permissions.length ? ` +${m.permissions.length}` : ''}`
                            : `${m.permissions.length} rights`}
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
    </>
  );
}

function Roles({ onEdit }: { onEdit: (r: Role) => void }) {
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles.list });
  if (roles.isPending) return <Skeleton className="h-64 w-full" />;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {(roles.data ?? []).map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => onEdit(r)}
          className="card text-left transition hover:shadow-pop"
        >
          <div className="flex items-start gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-gold-50 text-gold-600">
              <KeyRound className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{r.name}</p>
              <p className="truncate text-xs text-ink-400">{r.description || 'No description'}</p>
            </div>
            <Badge>{r._count.memberships} assigned</Badge>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {r.permissions.length ? (
              r.permissions.map((p) => (
                <Badge key={p} tone="gold">
                  {PERMISSION_LABELS[p] ?? p}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-ink-400">No rights yet</span>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}

function RoleDrawer({ role, onClose }: { role: Role | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient();
  const existing = role && role !== 'new' ? role : null;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [perms, setPerms] = useState<string[]>([]);
  useEffect(() => {
    if (!role) return;
    setName(existing?.name ?? '');
    setDescription(existing?.description ?? '');
    setPerms(existing?.permissions ?? []);
  }, [role, existing]);
  const done = (msg: string) => {
    void qc.invalidateQueries({ queryKey: ['roles'] });
    void qc.invalidateQueries({ queryKey: ['users'] });
    toast.success(msg);
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { name, description: description || null, permissions: perms };
      return existing ? api.roles.update(existing.id, body) : api.roles.create(body);
    },
    onSuccess: (r) => done(existing ? `${r.name} updated for everyone who has it` : `Role ${r.name} created`),
  });
  const remove = useMutation({
    mutationFn: () => api.roles.remove(existing!.id),
    onSuccess: () => done(`Role ${existing?.name} deleted`),
  });
  const toggle = (k: string) => setPerms((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  return (
    <Drawer
      open={!!role}
      onClose={onClose}
      title={existing ? existing.name : 'New role'}
      subtitle={
        existing
          ? `${existing._count.memberships} assignment${existing._count.memberships === 1 ? '' : 's'}. Changes apply to all of them.`
          : 'A named set of rights you can give to team members in any brand.'
      }
      footer={
        <div className="flex items-center gap-2">
          {existing && (
            <button
              type="button"
              className="btn-ghost text-red-600"
              disabled={remove.isPending}
              onClick={() => {
                if (remove.isIdle || remove.isError) remove.mutate();
              }}
            >
              <Trash2 className="size-4" /> Delete
            </button>
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" form="role-form" className="btn-gold" disabled={save.isPending}>
              {save.isPending ? <Spinner /> : existing ? 'Save role' : 'Create role'}
            </button>
          </div>
        </div>
      }
    >
      <form
        id="role-form"
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Role name">
          <input
            className="input"
            required
            maxLength={60}
            placeholder="e.g. Store manager"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Description">
          <input
            className="input"
            maxLength={200}
            placeholder="What this person does"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="space-y-3">
          {PERMISSION_GROUPS.map((g) => (
            <div key={g.title} className="rounded-xl bg-white p-4 ring-1 ring-ink-100">
              <p className="mb-2 text-xs font-medium tracking-wide text-ink-500 uppercase">{g.title}</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {g.keys.map((k) => (
                  <label
                    key={k}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-ivory"
                  >
                    <input
                      type="checkbox"
                      className="accent-gold-500"
                      checked={perms.includes(k)}
                      onChange={() => toggle(k)}
                    />
                    {PERMISSION_LABELS[k] ?? k}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        {existing && existing._count.memberships > 0 && (
          <p className="text-xs text-ink-500">Deleting it leaves those members with only their extra rights.</p>
        )}
        <ErrorText error={save.error ?? remove.error} />
      </form>
    </Drawer>
  );
}

type Access = Record<
  string,
  { enabled: boolean; isCompanyAdmin: boolean; roleId: string | null; permissions: string[] }
>;

function MemberDrawer({ user, onClose }: { user: StaffUser | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { companies, me } = useSession();
  const permissions = useQuery({ queryKey: ['permissions'], queryFn: api.users.permissions, enabled: !!user });
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles.list, enabled: !!user });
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
      next[m.companyId] = {
        enabled: true,
        isCompanyAdmin: m.isCompanyAdmin,
        roleId: m.roleId,
        permissions: m.permissions,
      };
    setAccess(next);
  }, [user, existing]);

  const row = (id: string) => access[id] ?? { enabled: false, isCompanyAdmin: false, roleId: null, permissions: [] };
  const roleOf = (id: string) => roles.data?.find((r) => r.id === row(id).roleId);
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
          .map(([companyId, a]) => {
            // Extras only: rights the role already gives are not stored twice.
            const fromRole = roles.data?.find((r) => r.id === a.roleId)?.permissions ?? [];
            return {
              companyId,
              isCompanyAdmin: a.isCompanyAdmin,
              roleId: a.roleId,
              permissions: a.permissions.filter((p) => !fromRole.includes(p)),
            };
          }),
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
            <PasswordInput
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
                        <div className="flex flex-wrap items-end gap-3">
                          {!r.isCompanyAdmin && (
                            <Field label="Role" className="min-w-48 flex-1">
                              <select
                                className="input"
                                value={r.roleId ?? ''}
                                onChange={(e) => patch(c.id, { roleId: e.target.value || null })}
                              >
                                <option value="">No role (pick rights below)</option>
                                {(roles.data ?? []).map((role) => (
                                  <option key={role.id} value={role.id}>
                                    {role.name}
                                  </option>
                                ))}
                              </select>
                            </Field>
                          )}
                          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gold-50 px-3 text-xs font-medium text-gold-700">
                            <input
                              type="checkbox"
                              className="accent-gold-500"
                              checked={r.isCompanyAdmin}
                              onChange={(e) => patch(c.id, { isCompanyAdmin: e.target.checked })}
                            />
                            <ShieldCheck className="size-3.5" /> Brand admin (all rights)
                          </label>
                        </div>
                        {!r.isCompanyAdmin && (
                          <div>
                            <p className="mb-1 text-xs text-ink-500">
                              {roleOf(c.id)
                                ? `Ticked and greyed out: from the ${roleOf(c.id)?.name} role. Tick more to add extras.`
                                : 'Rights in this brand'}
                            </p>
                            <div className="grid gap-1.5 sm:grid-cols-2">
                              {(permissions.data ?? []).map((perm) => {
                                const fromRole = roleOf(c.id)?.permissions.includes(perm) ?? false;
                                return (
                                  <label
                                    key={perm}
                                    className={cx(
                                      'flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm',
                                      fromRole ? 'text-ink-400' : 'cursor-pointer hover:bg-ivory',
                                    )}
                                  >
                                    <input
                                      type="checkbox"
                                      className="accent-gold-500"
                                      checked={fromRole || r.permissions.includes(perm)}
                                      disabled={fromRole}
                                      onChange={() => togglePerm(c.id, perm)}
                                    />
                                    {PERMISSION_LABELS[perm] ?? perm}
                                  </label>
                                );
                              })}
                            </div>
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
