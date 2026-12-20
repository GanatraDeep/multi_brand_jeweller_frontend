import type { ApprovalRequest, ApprovalRule, ApprovalStatus } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Save, ShieldCheck, Undo2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import {
  Badge,
  Card,
  cx,
  EmptyState,
  ErrorText,
  PageHeader,
  Segmented,
  Skeleton,
  Spinner,
  type Tone,
  Toggle,
} from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { useSession } from '../lib/session';

const STATUS_TONE: Record<ApprovalStatus, Tone> = {
  PENDING: 'warn',
  APPROVED: 'good',
  REJECTED: 'bad',
  CANCELLED: 'neutral',
  FAILED: 'bad',
};
const STATUS_LABEL: Record<ApprovalStatus, string> = {
  PENDING: 'Waiting',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Withdrawn',
  FAILED: 'Approved, but could not apply',
};

type Filter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';

export function ApprovalsPage() {
  const { me } = useSession();
  const [params, setParams] = useSearchParams();
  const tab = me.isSuperAdmin && params.get('tab') === 'rules' ? 'rules' : 'requests';
  const setTab = (t: 'requests' | 'rules') =>
    setParams(
      (p) => {
        if (t === 'rules') p.set('tab', 'rules');
        else p.delete('tab');
        return p;
      },
      { replace: true },
    );

  return (
    <>
      <PageHeader
        title="Approvals"
        subtitle={
          me.isSuperAdmin
            ? 'Choose which changes need your sign-off, and approve or reject what your team sends.'
            : 'Changes you sent to the owner for approval.'
        }
        actions={
          me.isSuperAdmin ? (
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'requests', label: 'Requests' },
                { value: 'rules', label: 'Rules' },
              ]}
            />
          ) : undefined
        }
      />
      {tab === 'rules' ? <RulesTab /> : <RequestsTab />}
    </>
  );
}

function RequestsTab() {
  const { me } = useSession();
  const [filter, setFilter] = useState<Filter>('PENDING');
  const actions = useQuery({ queryKey: ['approvals', 'actions'], queryFn: api.approvals.actions });
  const list = useQuery({
    queryKey: ['approvals', 'list', filter],
    queryFn: () => api.approvals.list(filter === 'ALL' ? undefined : filter),
  });
  const labels = useMemo(() => new Map(actions.data?.map((a) => [a.key, a.label])), [actions.data]);

  return (
    <div className="space-y-4">
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'PENDING', label: 'Waiting' },
          { value: 'APPROVED', label: 'Approved' },
          { value: 'REJECTED', label: 'Rejected' },
          { value: 'ALL', label: 'All' },
        ]}
      />
      {list.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : list.data?.length ? (
        <div className="space-y-3">
          {list.data.map((r) => (
            <RequestCard key={r.id} request={r} label={labels.get(r.action) ?? r.action} isOwner={me.isSuperAdmin} />
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState icon={<ShieldCheck className="size-5" />} title="Nothing here">
            {filter === 'PENDING'
              ? me.isSuperAdmin
                ? 'No changes are waiting for you. Requests from your team appear here.'
                : 'You have no changes waiting for the owner.'
              : 'No requests match this filter yet.'}
          </EmptyState>
          <ErrorText error={list.error} />
        </div>
      )}
    </div>
  );
}

function RequestCard({ request: r, label, isOwner }: { request: ApprovalRequest; label: string; isOwner: boolean }) {
  const qc = useQueryClient();
  const { me } = useSession();
  const [note, setNote] = useState('');
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['approvals'] });
    void qc.invalidateQueries({ queryKey: ['products'] });
    void qc.invalidateQueries({ queryKey: ['product'] });
    void qc.invalidateQueries({ queryKey: ['categories'] });
    void qc.invalidateQueries({ queryKey: ['purchases'] });
  };
  const decide = useMutation({
    mutationFn: (kind: 'approve' | 'reject' | 'cancel') =>
      kind === 'cancel'
        ? api.approvals.cancel(r.id)
        : kind === 'approve'
          ? api.approvals.approve(r.id, note || undefined)
          : api.approvals.reject(r.id, note || undefined),
    onSuccess: (_res, kind) => {
      toast.success(
        kind === 'approve' ? 'Approved and applied' : kind === 'reject' ? 'Request rejected' : 'Request withdrawn',
      );
      refresh();
    },
    onError: () => refresh(),
  });
  const pending = r.status === 'PENDING';
  const mine = r.requestedBy.id === me.id;

  return (
    <div className={cx('card p-4 sm:p-5', pending && 'ring-1 ring-gold-200')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-gold-700 uppercase">{label}</p>
          <p className="mt-1 font-medium break-words text-ink-900">{r.summary}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
            <Clock className="size-3.5" />
            {mine ? 'You' : r.requestedBy.name} asked on {formatDateTime(r.createdAt)}
          </p>
        </div>
        <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
      </div>

      {(r.decidedBy || r.decisionNote || r.error) && (
        <div className="mt-3 space-y-1 rounded-xl bg-ivory p-3 text-sm">
          {r.decidedBy && r.decidedAt && (
            <p className="text-ink-600">
              {r.status === 'REJECTED' ? 'Rejected' : 'Decided'} by {r.decidedBy.name} on {formatDateTime(r.decidedAt)}
            </p>
          )}
          {r.decisionNote && <p className="text-ink-800">“{r.decisionNote}”</p>}
          {r.error && <p className="text-red-700">{r.error}</p>}
        </div>
      )}

      {pending && isOwner && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            className="input sm:flex-1"
            placeholder="Note for the requester (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary flex-1 sm:flex-none"
              disabled={decide.isPending}
              onClick={() => decide.mutate('reject')}
            >
              <X className="size-4" /> Reject
            </button>
            <button
              type="button"
              className="btn-primary flex-1 sm:flex-none"
              disabled={decide.isPending}
              onClick={() => decide.mutate('approve')}
            >
              {decide.isPending ? <Spinner /> : <Check className="size-4" />} Approve
            </button>
          </div>
        </div>
      )}
      {pending && !isOwner && mine && (
        <div className="mt-4">
          <button
            type="button"
            className="btn-secondary"
            disabled={decide.isPending}
            onClick={() => decide.mutate('cancel')}
          >
            <Undo2 className="size-4" /> Withdraw request
          </button>
        </div>
      )}
      <ErrorText error={decide.error} />
    </div>
  );
}

type Draft = Record<string, ApprovalRule>;

const blankRule = (action: string): ApprovalRule => ({
  action,
  appliesTo: 'ALL_STAFF',
  roleIds: [],
  userIds: [],
  isActive: false,
});

function RulesTab() {
  const qc = useQueryClient();
  const actions = useQuery({ queryKey: ['approvals', 'actions'], queryFn: api.approvals.actions });
  const rules = useQuery({ queryKey: ['approvals', 'rules'], queryFn: api.approvals.rules });
  const roles = useQuery({ queryKey: ['roles'], queryFn: api.roles.list });
  const users = useQuery({ queryKey: ['users'], queryFn: api.users.list });
  const [draft, setDraft] = useState<Draft>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!rules.data || dirty) return;
    setDraft(Object.fromEntries(rules.data.map((r) => [r.action, r])));
  }, [rules.data, dirty]);

  const rule = (action: string) => draft[action] ?? blankRule(action);
  const update = (action: string, patch: Partial<ApprovalRule>) => {
    setDraft((d) => ({ ...d, [action]: { ...rule(action), ...patch } }));
    setDirty(true);
  };

  const save = useMutation({
    mutationFn: () =>
      api.approvals.setRules(
        Object.values(draft)
          .filter((r) => r.isActive || r.id)
          .map(({ action, appliesTo, roleIds, userIds, isActive }) => ({
            action,
            appliesTo,
            roleIds: appliesTo === 'ROLES' ? roleIds : [],
            userIds: appliesTo === 'USERS' ? userIds : [],
            isActive,
          })),
      ),
    onSuccess: (saved) => {
      qc.setQueryData(['approvals', 'rules'], saved);
      setDraft(Object.fromEntries(saved.map((r) => [r.action, r])));
      setDirty(false);
      toast.success('Approval rules saved');
    },
  });

  const staff = (users.data ?? []).filter((u) => !u.isSuperAdmin && u.isActive);
  const invalid = Object.values(draft).some(
    (r) =>
      r.isActive && ((r.appliesTo === 'ROLES' && !r.roleIds.length) || (r.appliesTo === 'USERS' && !r.userIds.length)),
  );
  const groups = useMemo(() => {
    const out = new Map<string, { key: string; label: string }[]>();
    for (const a of actions.data ?? []) {
      const g = a.key.split('.')[0] ?? 'other';
      out.set(g, [...(out.get(g) ?? []), a]);
    }
    return [...out.entries()];
  }, [actions.data]);

  if (actions.isPending || rules.isPending) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gold-50 p-4 text-sm text-gold-900 ring-1 ring-gold-100">
        When a rule is on, the chosen staff can still make the change, but it waits here until you approve it. Owners
        are never held.
      </div>
      {groups.map(([group, list]) => (
        <Card key={group} title={GROUP_TITLE[group] ?? group}>
          <ul className="divide-y divide-ink-100">
            {list.map((a) => {
              const r = rule(a.key);
              return (
                <li key={a.key} className="py-3 first:pt-0 last:pb-0">
                  <Toggle
                    checked={r.isActive}
                    onChange={(v) => update(a.key, { isActive: v })}
                    label={a.label}
                    hint={r.isActive ? audienceText(r, roles.data, staff) : 'No approval needed'}
                  />
                  {r.isActive && (
                    <div className="mt-3 ml-12 space-y-3">
                      <Segmented
                        value={r.appliesTo}
                        onChange={(v) => update(a.key, { appliesTo: v })}
                        options={[
                          { value: 'ALL_STAFF', label: 'All staff' },
                          { value: 'ROLES', label: 'Chosen roles' },
                          { value: 'USERS', label: 'Chosen people' },
                        ]}
                      />
                      {r.appliesTo === 'ROLES' && (
                        <Chips
                          empty="Create roles on the Team page first."
                          options={(roles.data ?? []).map((x) => ({ id: x.id, label: x.name }))}
                          value={r.roleIds}
                          onChange={(roleIds) => update(a.key, { roleIds })}
                        />
                      )}
                      {r.appliesTo === 'USERS' && (
                        <Chips
                          empty="Add team members on the Team page first."
                          options={staff.map((u) => ({ id: u.id, label: u.name }))}
                          value={r.userIds}
                          onChange={(userIds) => update(a.key, { userIds })}
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-2xl bg-white/90 p-3 shadow-lg ring-1 ring-ink-100 backdrop-blur">
        {invalid && <p className="mr-auto text-sm text-amber-700">Pick at least one role or person for each rule.</p>}
        {dirty && !invalid && <p className="mr-auto text-sm text-ink-500">You have unsaved changes.</p>}
        {dirty && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setDirty(false);
              setDraft(Object.fromEntries((rules.data ?? []).map((r) => [r.action, r])));
            }}
          >
            Discard
          </button>
        )}
        <button
          type="button"
          className="btn-gold"
          disabled={!dirty || invalid || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? <Spinner /> : <Save className="size-4" />} Save rules
        </button>
      </div>
      <ErrorText error={save.error} />
    </div>
  );
}

const GROUP_TITLE: Record<string, string> = {
  category: 'Categories',
  product: 'Products and prices',
  purchase: 'Purchases',
};

function audienceText(
  r: ApprovalRule,
  roles: { id: string; name: string }[] | undefined,
  staff: { id: string; name: string }[],
) {
  if (r.appliesTo === 'ALL_STAFF') return 'Everyone except owners needs approval';
  const names =
    r.appliesTo === 'ROLES'
      ? r.roleIds.map((id) => roles?.find((x) => x.id === id)?.name).filter(Boolean)
      : r.userIds.map((id) => staff.find((x) => x.id === id)?.name).filter(Boolean);
  return names.length ? `Needs approval for ${names.join(', ')}` : 'Pick who needs approval';
}

function Chips({
  options,
  value,
  onChange,
  empty,
}: {
  options: { id: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  empty: string;
}) {
  if (!options.length) return <p className="text-xs text-ink-500">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(on ? value.filter((v) => v !== o.id) : [...value, o.id])}
            className={cx(
              'rounded-full px-3 py-1.5 text-sm ring-1 transition',
              on ? 'bg-ink-900 text-white ring-ink-900' : 'bg-white text-ink-700 ring-ink-200 hover:ring-ink-400',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
