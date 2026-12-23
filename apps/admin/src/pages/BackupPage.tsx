import type { BackupInfo, BackupJob, BackupOverview } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  DatabaseBackup,
  Download,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Upload,
  XCircle,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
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
  Skeleton,
  Spinner,
  Toggle,
} from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime, titleCase } from '../lib/format';
import { useSession } from '../lib/session';

/** Remembered in the tab: while data is replaced the server answers nothing but this job's progress. */
const JOB_KEY = 'ratnakosh.backup.job';

const fileSize = (bytes: number) =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(2)} GB`
    : bytes >= 1e6
      ? `${(bytes / 1e6).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
const count = (n: number) => n.toLocaleString('en-IN');
const madeAt = (b: BackupInfo) => b.contents?.createdAt ?? b.storedAt;

const KIND = {
  MANUAL: { label: 'Backup', tone: 'neutral' },
  SAFETY: { label: 'Automatic', tone: 'gold' },
  UPLOADED: { label: 'Uploaded', tone: 'info' },
} as const;

export function BackupPage() {
  const { me } = useSession();
  const qc = useQueryClient();
  const [jobId, setJobIdState] = useState(() => sessionStorage.getItem(JOB_KEY));
  const setJobId = (id: string | null) => {
    if (id) sessionStorage.setItem(JOB_KEY, id);
    else sessionStorage.removeItem(JOB_KEY);
    setJobIdState(id);
  };
  const overview = useQuery({ queryKey: ['backups'], queryFn: api.backups.overview, enabled: me.isSuperAdmin });
  const running = overview.data?.job && !overview.data.job.finishedAt ? overview.data.job.id : null;
  const activeId = jobId ?? running;
  const job = useQuery({
    queryKey: ['backup-job', activeId],
    queryFn: () => api.backups.progress(activeId as string),
    enabled: !!activeId,
    refetchInterval: (q) => (q.state.data?.finishedAt || q.state.error ? false : 700),
  });
  const done = job.data?.finishedAt;
  // Refresh the list each time a job finishes.
  useEffect(() => {
    if (done) void qc.invalidateQueries({ queryKey: ['backups'] });
  }, [done, activeId]);
  // The server restarted or another job took over: nothing left to follow.
  useEffect(() => {
    if (job.error && jobId) {
      sessionStorage.removeItem(JOB_KEY);
      setJobIdState(null);
    }
  }, [job.error, jobId]);

  const [restoring, setRestoring] = useState<BackupInfo | null>(null);
  const [asking, setAsking] = useState<{ action: 'download' | 'delete'; backup: BackupInfo } | null>(null);
  const [wiping, setWiping] = useState(false);

  if (!me.isSuperAdmin)
    return (
      <Card>
        <EmptyState icon={<Lock className="size-5" />} title="Only the owner can open backups" />
      </Card>
    );

  const follow = (j: BackupJob) => {
    setJobId(j.id);
    // The countdown and its Cancel button are at the top; the wipeout starts from the bottom of the page.
    window.scrollTo({ top: 0 });
  };
  const busy = !!activeId && !!job.data && !job.data.finishedAt;
  const o = overview.data;

  return (
    <>
      <PageHeader
        title="Backup & restore"
        subtitle="Save a copy of everything, bring one back, or start from zero. Only super admins see this page."
      />
      <div className="space-y-5">
        {job.data && <JobStatus job={job.data} onDismiss={() => setJobId(null)} />}
        <ErrorText error={overview.error} />
        <NewBackup busy={busy} onStarted={follow} />
        <BackupList
          overview={o}
          busy={busy}
          onRestore={setRestoring}
          onDownload={(backup) => setAsking({ action: 'download', backup })}
          onDelete={(backup) => setAsking({ action: 'delete', backup })}
        />
        {!!o?.activity.length && <Activity items={o.activity} />}
        {o && (
          <section className="rounded-2xl border border-red-200 bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-red-700">
                  <TriangleAlert className="size-4" /> Complete wipeout
                </h2>
                <p className="mt-1 max-w-xl text-sm text-ink-500">
                  Deletes every product, order, customer, purchase, brand, staff account and photo. A full backup is
                  saved first, and only your own sign-in stays.
                </p>
              </div>
              <button type="button" className="btn-danger" disabled={busy} onClick={() => setWiping(true)}>
                <Trash2 className="size-4" /> Wipe everything
              </button>
            </div>
          </section>
        )}
      </div>

      {restoring && o && (
        <RestoreDrawer
          backup={restoring}
          phrase={o.restorePhrase}
          onClose={() => setRestoring(null)}
          onStarted={(j) => {
            setRestoring(null);
            follow(j);
          }}
        />
      )}
      {asking && <PasswordDrawer {...asking} onClose={() => setAsking(null)} />}
      {wiping && o && (
        <WipeDrawer
          wipe={o.wipe}
          onClose={() => setWiping(false)}
          onStarted={(j) => {
            setWiping(false);
            follow(j);
          }}
        />
      )}
    </>
  );
}

// ───────────── Running job ─────────────

const JOB_TITLE = { BACKUP: 'Backup', RESTORE: 'Restore', WIPE: 'Complete wipeout' } as const;

function phaseText(j: BackupJob) {
  if (j.phase === 'CHECKING') return 'Checking the backup file';
  if (j.phase === 'BACKING_UP') return j.kind === 'BACKUP' ? 'Saving your data' : 'Saving a safety backup first';
  if (j.phase === 'REPLACING') return j.kind === 'WIPE' ? 'Deleting everything' : 'Putting the backup in place';
  return '';
}

function JobStatus({ job, onDismiss }: { job: BackupJob; onDismiss: () => void }) {
  const cancel = useMutation({ mutationFn: () => api.backups.cancel(job.id) });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (job.phase !== 'COUNTDOWN') return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [job.phase]);

  if (job.finishedAt) {
    const ok = job.phase === 'DONE';
    const replaced = ok && job.kind !== 'BACKUP';
    const Icon = ok ? CheckCircle2 : XCircle;
    return (
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Icon className={cx('size-6', ok ? 'text-emerald-600' : 'text-ink-400')} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {JOB_TITLE[job.kind]} {ok ? 'finished' : job.phase === 'CANCELLED' ? 'cancelled' : 'did not finish'}
            </p>
            <p className="text-sm text-ink-500">
              {job.phase === 'FAILED'
                ? `${job.error ?? 'Something went wrong'}${job.kind === 'BACKUP' ? '' : '. Your data was not changed.'}`
                : job.phase === 'CANCELLED'
                  ? 'Nothing was changed.'
                  : job.kind === 'WIPE'
                    ? 'The system is empty. The safety backup in the list below can bring everything back.'
                    : job.kind === 'RESTORE'
                      ? 'The data is back as it was. Sign-ins and passwords are the ones from the backup.'
                      : 'It is in the list below. Download it to keep a copy outside this server.'}
            </p>
          </div>
          {replaced ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onDismiss();
                window.location.reload();
              }}
            >
              Reload
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={onDismiss}>
              Close
            </button>
          )}
        </div>
      </Card>
    );
  }

  const seconds = job.startsAt ? Math.max(0, Math.ceil((Date.parse(job.startsAt) - now) / 1000)) : 0;
  const counting = job.phase === 'COUNTDOWN';
  return (
    <section aria-live="polite" className={cx('card p-5 sm:p-6', job.kind === 'WIPE' && 'border-red-300 bg-red-50/40')}>
      <div className="flex flex-wrap items-center gap-4">
        <Spinner className="size-5 text-gold-600" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {counting ? `Everything is deleted in ${seconds} seconds` : `${JOB_TITLE[job.kind]}: ${phaseText(job)}`}
          </p>
          <p className="text-sm text-ink-500">
            {counting
              ? 'Changed your mind? Cancel now and nothing happens.'
              : job.kind === 'BACKUP'
                ? 'You can keep working or leave this page.'
                : 'Nobody can use the system until this is done.'}
          </p>
        </div>
        {job.phase !== 'REPLACING' && (
          <button
            type="button"
            className={counting ? 'btn-primary' : 'btn-secondary'}
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
          >
            Cancel
          </button>
        )}
      </div>
      {!counting && (
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink-100">
          <div className="h-full rounded-full bg-gold-500 transition-all" style={{ width: `${job.percent}%` }} />
        </div>
      )}
      <ErrorText error={cancel.error} />
    </section>
  );
}

// ───────────── Make and list backups ─────────────

function NewBackup({ busy, onStarted }: { busy: boolean; onStarted: (j: BackupJob) => void }) {
  const [includeFiles, setIncludeFiles] = useState(true);
  const [protect, setProtect] = useState(false);
  const [password, setPassword] = useState('');
  const [note, setNote] = useState('');
  const create = useMutation({
    mutationFn: () =>
      api.backups.create({
        includeFiles,
        password: protect ? password : undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: (j) => {
      setPassword('');
      setNote('');
      setProtect(false);
      onStarted(j);
    },
  });
  return (
    <Card title="Make a backup">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Toggle
            checked={includeFiles}
            onChange={setIncludeFiles}
            label="Include photos"
            hint="Product photos and logos. Makes the file bigger."
          />
          <Toggle
            checked={protect}
            onChange={setProtect}
            label="Protect with a password"
            hint="The file can't be opened without it. A lost password can't be recovered."
          />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Note (optional)" className="min-w-56 flex-1">
            <input
              className="input"
              maxLength={200}
              placeholder="Before Diwali sale"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          {protect && (
            <Field label="Backup password" className="min-w-56 flex-1">
              <PasswordInput
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          )}
          <button type="submit" className="btn-gold" disabled={busy || create.isPending}>
            {create.isPending ? <Spinner /> : <DatabaseBackup className="size-4" />} Back up now
          </button>
        </div>
        <ErrorText error={create.error} />
      </form>
    </Card>
  );
}

function contentsText(b: BackupInfo) {
  if (!b.contents) return 'Contents show after you enter its password';
  const t = b.contents.tables;
  return [
    [t.Product, 'products'],
    [t.Sale, 'orders'],
    [t.Customer, 'customers'],
    [t.Purchase, 'purchases'],
  ]
    .map(([n, label]) => `${count(Number(n ?? 0))} ${label}`)
    .join(' · ');
}

function BackupList({
  overview,
  busy,
  onRestore,
  onDownload,
  onDelete,
}: {
  overview?: BackupOverview;
  busy: boolean;
  onRestore: (b: BackupInfo) => void;
  onDownload: (b: BackupInfo) => void;
  onDelete: (b: BackupInfo) => void;
}) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: (file: File) => api.backups.upload(file, file.name),
    onSuccess: () => {
      toast.success('Backup uploaded. Press Restore on it when you are ready.');
      void qc.invalidateQueries({ queryKey: ['backups'] });
    },
  });
  const items = overview?.backups ?? [];
  return (
    <Card
      title="Saved backups"
      action={
        <>
          <input
            ref={input}
            type="file"
            accept=".rkbackup"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) upload.mutate(file);
            }}
          />
          <button
            type="button"
            className="btn-secondary"
            disabled={upload.isPending}
            onClick={() => input.current?.click()}
          >
            {upload.isPending ? <Spinner /> : <Upload className="size-4" />}
            {upload.isPending ? 'Uploading' : 'Upload a backup'}
          </button>
        </>
      }
    >
      <ErrorText error={upload.error} />
      {!overview ? (
        <Skeleton className="h-32 w-full" />
      ) : !items.length ? (
        <EmptyState icon={<DatabaseBackup className="size-5" />} title="No backups yet">
          Make the first one above, then download it to keep a copy outside this server.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-ink-100">
          {items.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
              <div className="min-w-60 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {formatDateTime(madeAt(b))}
                  <Badge tone={KIND[b.kind].tone}>{KIND[b.kind].label}</Badge>
                  {b.encrypted && (
                    <Badge>
                      <Lock className="size-3" /> Password
                    </Badge>
                  )}
                  {b.contents?.includesFiles && (
                    <Badge>
                      <ImageIcon className="size-3" /> {count(b.contents.files)} photos
                    </Badge>
                  )}
                </p>
                <p className="mt-1 text-sm text-ink-500">{contentsText(b)}</p>
                <p className="mt-0.5 text-xs text-ink-400">
                  {[b.note, fileSize(b.size), `by ${b.storedBy}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => onRestore(b)}>
                  <RotateCcw className="size-4" /> Restore
                </button>
                <button
                  type="button"
                  className="btn-secondary px-3"
                  aria-label="Download"
                  title="Download"
                  onClick={() => onDownload(b)}
                >
                  <Download className="size-4" />
                </button>
                <button
                  type="button"
                  className="btn-ghost px-3"
                  aria-label="Delete"
                  title="Delete"
                  disabled={busy}
                  onClick={() => onDelete(b)}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Activity({ items }: { items: BackupOverview['activity'] }) {
  const [all, setAll] = useState(false);
  const label = {
    BACKUP: 'Backup made',
    UPLOAD: 'Backup uploaded',
    DOWNLOAD: 'Backup downloaded',
    DELETE: 'Backup deleted',
  };
  return (
    <Card
      title="Activity"
      action={
        items.length > 5 && (
          <button type="button" className="text-sm font-medium text-gold-600" onClick={() => setAll(!all)}>
            {all ? 'Show less' : 'Show more'}
          </button>
        )
      }
    >
      <ul className="space-y-3">
        {items.slice(0, all ? undefined : 5).map((a) => (
          <li key={`${a.at}-${a.action}`} className="flex flex-wrap items-baseline gap-x-3 text-sm">
            <span className="w-32 shrink-0 text-xs text-ink-400">{formatDateTime(a.at)}</span>
            <span className="font-medium">
              {a.outcome === 'DONE' && a.action in label
                ? label[a.action as keyof typeof label]
                : `${a.action === 'WIPE' ? 'Complete wipeout' : titleCase(a.action)} ${a.outcome.toLowerCase()}`}
            </span>
            <span className="min-w-0 flex-1 text-ink-500">
              {a.detail} · {a.by}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ───────────── Confirmations ─────────────

function AccountPassword({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Your sign-in password">
      <PasswordInput
        required
        autoComplete="current-password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function PasswordDrawer({
  action,
  backup,
  onClose,
}: {
  action: 'download' | 'delete';
  backup: BackupInfo;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [password, setPassword] = useState('');
  const run = useMutation({
    mutationFn: async () => {
      if (action === 'delete') return api.backups.remove(backup.id, password);
      window.location.assign(await api.backups.downloadUrl(backup.id, password));
    },
    onSuccess: () => {
      toast.success(action === 'delete' ? 'Backup deleted' : 'Download started');
      void qc.invalidateQueries({ queryKey: ['backups'] });
      onClose();
    },
  });
  return (
    <Drawer
      open
      onClose={onClose}
      title={action === 'delete' ? 'Delete this backup?' : 'Download backup'}
      subtitle={`From ${formatDateTime(madeAt(backup))} · ${fileSize(backup.size)}`}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run.mutate();
        }}
      >
        <p className="text-sm text-ink-500">
          {action === 'delete'
            ? 'The file is removed from the server for good. Copies you downloaded still work.'
            : backup.encrypted
              ? 'The file holds all your business data. It opens only with the password you gave it.'
              : 'The file holds all your business data and has no password of its own. Keep it somewhere private.'}
        </p>
        <AccountPassword value={password} onChange={setPassword} />
        <ErrorText error={run.error} />
        <button
          type="submit"
          className={action === 'delete' ? 'btn-danger' : 'btn-primary'}
          disabled={!password || run.isPending}
        >
          {run.isPending ? <Spinner /> : action === 'delete' ? 'Delete backup' : 'Download'}
        </button>
      </form>
    </Drawer>
  );
}

function RestoreDrawer({
  backup,
  phrase,
  onClose,
  onStarted,
}: {
  backup: BackupInfo;
  phrase: string;
  onClose: () => void;
  onStarted: (j: BackupJob) => void;
}) {
  const [password, setPassword] = useState('');
  const [filePassword, setFilePassword] = useState('');
  const [typed, setTyped] = useState('');
  const run = useMutation({
    mutationFn: () =>
      api.backups.restore(backup.id, {
        accountPassword: password,
        confirm: typed,
        password: filePassword || undefined,
      }),
    onSuccess: onStarted,
  });
  return (
    <Drawer
      open
      onClose={onClose}
      title="Restore this backup?"
      subtitle={`From ${formatDateTime(madeAt(backup))} · ${contentsText(backup)}`}
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          run.mutate();
        }}
      >
        <ul className="space-y-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <li>All current data is replaced. Anything added after this backup was made goes away.</li>
          <li>Staff accounts and passwords go back to what they were then, yours too.</li>
          <li>Nobody can use the system while it runs.</li>
        </ul>
        <p className="flex gap-2 text-sm text-ink-500">
          <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
          The current data is saved as an automatic backup first, so you can undo this.
        </p>
        {backup.encrypted && (
          <Field label="Backup password" hint="The one set when this backup was made">
            <PasswordInput
              required
              autoComplete="off"
              value={filePassword}
              onChange={(e) => setFilePassword(e.target.value)}
            />
          </Field>
        )}
        <AccountPassword value={password} onChange={setPassword} />
        <Field label={`Type ${phrase} to confirm`}>
          <input className="input" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </Field>
        <ErrorText error={run.error} />
        <button
          type="submit"
          className="btn-primary"
          disabled={typed !== phrase || !password || (backup.encrypted && !filePassword) || run.isPending}
        >
          {run.isPending ? <Spinner /> : 'Replace data with this backup'}
        </button>
      </form>
    </Drawer>
  );
}

const WIPED = [
  'Products, categories, stock and photos',
  'Orders, invoices, payments and customers',
  'Purchases and suppliers',
  'Brands, websites, blogs and offers',
  'Staff accounts, roles, employees and attendance',
  'Settings, templates and mailboxes',
];

function WipeDrawer({
  wipe,
  onClose,
  onStarted,
}: {
  wipe: BackupOverview['wipe'];
  onClose: () => void;
  onStarted: (j: BackupJob) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [code, setCode] = useState('');
  const check = useMutation({ mutationFn: () => api.backups.wipeCode(password), onSuccess: () => setStep(2) });
  const run = useMutation({
    mutationFn: () => api.backups.wipe({ accountPassword: password, confirm: typed, code: code || undefined }),
    onSuccess: onStarted,
  });
  const codeSentTo = check.data ? check.data.codeSentTo : wipe.codeSentTo;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 1) check.mutate();
    else run.mutate();
  };
  return (
    <Drawer open onClose={onClose} title="Complete wipeout" subtitle={`Step ${step} of 2`}>
      <form className="space-y-5" onSubmit={submit}>
        {step === 1 ? (
          <>
            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-900">
              <p className="font-medium">This deletes, for every brand:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {WIPED.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
            <p className="flex gap-2 text-sm text-ink-500">
              <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
              Your own sign-in and all saved backups stay. A full backup is made first; if that fails, nothing is
              deleted.
            </p>
            <AccountPassword value={password} onChange={setPassword} />
            {codeSentTo ? (
              <p className="text-sm text-ink-500">Next, we email a code to {codeSentTo}.</p>
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                No mailbox is set up, so there is no emailed code. Add one under Email for a stronger check.
              </p>
            )}
            <ErrorText error={check.error} />
            <button type="submit" className="btn-danger" disabled={!password || check.isPending}>
              {check.isPending ? <Spinner /> : 'Continue'}
            </button>
          </>
        ) : (
          <>
            {codeSentTo && (
              <Field label="Code from the email" hint={`Sent to ${codeSentTo}. Works for 10 minutes.`}>
                <input
                  className="input font-mono tracking-[0.3em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </Field>
            )}
            <Field label={`Type ${wipe.phrase} to confirm`}>
              <input className="input" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
            </Field>
            <p className="text-sm text-ink-500">
              After you press the button there are {wipe.delaySeconds} seconds in which you can still cancel.
            </p>
            <ErrorText error={run.error} />
            <button
              type="submit"
              className="btn bg-red-700 text-white hover:bg-red-800"
              disabled={typed !== wipe.phrase || (!!codeSentTo && code.length !== 6) || run.isPending}
            >
              {run.isPending ? <Spinner /> : 'Delete everything'}
            </button>
          </>
        )}
      </form>
    </Drawer>
  );
}
