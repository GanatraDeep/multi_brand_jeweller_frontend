import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, UserRound } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { SingleImageField } from '../components/ImageUploader';
import { Card, ErrorText, Field, PageHeader, PasswordInput, Spinner } from '../components/ui';
import { api, session } from '../lib/api';
import { initials } from '../lib/format';
import { useSession } from '../lib/session';

export function ProfilePage() {
  const { me } = useSession();
  const qc = useQueryClient();
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone ?? '');
  const [email, setEmail] = useState(me.email);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(me.avatarUrl ?? null);
  const [confirmWith, setConfirmWith] = useState('');
  useEffect(() => {
    setName(me.name);
    setPhone(me.phone ?? '');
    setEmail(me.email);
    setAvatarUrl(me.avatarUrl ?? null);
  }, [me]);
  const emailChanged = email.trim().toLowerCase() !== me.email;

  const save = useMutation({
    mutationFn: () =>
      api.auth.updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        avatarUrl,
        ...(emailChanged ? { email: email.trim(), currentPassword: confirmWith } : {}),
      }),
    onSuccess: () => {
      setConfirmWith('');
      void qc.invalidateQueries({ queryKey: ['me'] });
      toast.success('Profile saved');
    },
  });

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const mismatch = again.length > 0 && next !== again;
  const changePassword = useMutation({
    mutationFn: () => api.auth.changePassword(current, next),
    onSuccess: (r) => {
      if (r) session.setToken(r.accessToken);
      setCurrent('');
      setNext('');
      setAgain('');
      toast.success('Password changed. Your other devices are signed out.');
    },
  });

  const submitProfile = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    if (!mismatch) changePassword.mutate();
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My profile" subtitle="Your photo, name and sign-in details." />
      <div className="space-y-6">
        <Card
          title={
            <span className="flex items-center gap-2">
              <UserRound className="size-4" /> Profile
            </span>
          }
        >
          <form onSubmit={submitProfile} className="grid gap-6 sm:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center gap-3 sm:items-start">
              {avatarUrl ? (
                <SingleImageField value={avatarUrl} onChange={setAvatarUrl} round />
              ) : (
                <>
                  <span className="grid size-20 place-items-center rounded-2xl bg-gold-100 font-display text-2xl text-gold-800">
                    {initials(name || me.name)}
                  </span>
                  <SingleImageField value={null} onChange={setAvatarUrl} />
                </>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <input
                  className="input"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Phone">
                <input
                  className="input"
                  inputMode="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Field>
              <Field label="Email" className="sm:col-span-2" hint="You sign in with this email.">
                <input
                  className="input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              {emailChanged && (
                <Field label="Current password" className="sm:col-span-2" hint="Needed to change your email.">
                  <PasswordInput
                    required
                    autoComplete="current-password"
                    value={confirmWith}
                    onChange={(e) => setConfirmWith(e.target.value)}
                  />
                </Field>
              )}
              <div className="flex items-center justify-between gap-3 sm:col-span-2">
                <p className="text-xs text-ink-400">{me.isSuperAdmin ? 'Owner · super admin' : 'Team member'}</p>
                <button type="submit" className="btn-gold" disabled={save.isPending}>
                  {save.isPending ? <Spinner /> : null} Save profile
                </button>
              </div>
              <div className="sm:col-span-2">
                <ErrorText error={save.error} />
              </div>
            </div>
          </form>
        </Card>

        <Card
          title={
            <span className="flex items-center gap-2">
              <KeyRound className="size-4" /> Change password
            </span>
          }
        >
          <form onSubmit={submitPassword} className="grid gap-4 sm:grid-cols-3">
            <Field label="Current password">
              <PasswordInput
                required
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </Field>
            <Field label="New password" hint="At least 8 characters">
              <PasswordInput
                required
                minLength={8}
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </Field>
            <Field label="New password again" hint={mismatch ? 'Does not match' : undefined}>
              <PasswordInput
                required
                minLength={8}
                autoComplete="new-password"
                value={again}
                onChange={(e) => setAgain(e.target.value)}
                aria-invalid={mismatch}
              />
            </Field>
            <div className="flex justify-end sm:col-span-3">
              <button type="submit" className="btn-primary" disabled={changePassword.isPending || mismatch}>
                {changePassword.isPending ? <Spinner /> : null} Change password
              </button>
            </div>
            <div className="sm:col-span-3">
              <ErrorText error={changePassword.error} />
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
