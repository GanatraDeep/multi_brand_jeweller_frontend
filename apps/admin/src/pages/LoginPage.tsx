import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Mail } from 'lucide-react';
import { BrandMark, Credits, PRODUCT_NAME, PRODUCT_TAGLINE } from '../components/Brand';
import { type FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ErrorText, Field, PasswordInput, Spinner } from '../components/ui';
import { api, session } from '../lib/api';

type Mode = 'password' | 'code' | 'forgot';

export function LoginPage() {
  const navigate = useNavigate();
  const [wasSignedIn] = useState(() => !!session.getToken());
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const options = useQuery({ queryKey: ['auth-options'], queryFn: api.auth.options, retry: false });
  const signedIn = ({ accessToken }: { accessToken: string }) => {
    session.setToken(accessToken);
    navigate('/', { replace: true });
  };
  const login = useMutation({ mutationFn: () => api.auth.login(email, password), onSuccess: signedIn });
  const sendCode = useMutation({
    mutationFn: () => (mode === 'forgot' ? api.auth.forgotPassword(email) : api.auth.sendLoginCode(email)),
    onSuccess: () => {
      setCodeSent(true);
      toast.success('If that email has an account, a code is on its way');
    },
  });
  const verify = useMutation({
    mutationFn: () =>
      mode === 'forgot' ? api.auth.resetPassword(email, code, password) : api.auth.loginWithCode(email, code),
    onSuccess: (r) => {
      if (mode === 'forgot') toast.success('Password changed');
      signedIn(r);
    },
  });
  const switchTo = (m: Mode) => {
    setMode(m);
    setCode('');
    setCodeSent(false);
    setPassword('');
    login.reset();
    sendCode.reset();
    verify.reset();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'password') login.mutate();
    else if (!codeSent) sendCode.mutate();
    else verify.mutate();
  };
  const busy = login.isPending || sendCode.isPending || verify.isPending;
  const title = mode === 'password' ? 'Welcome back' : mode === 'code' ? 'Sign in with a code' : 'Reset your password';
  const subtitle =
    mode === 'password'
      ? 'Sign in to manage your brands.'
      : codeSent
        ? `Enter the 6-digit code we emailed to ${email}.`
        : 'We will email you a 6-digit code.';
  const action =
    mode === 'password' ? 'Sign in' : !codeSent ? 'Email me a code' : mode === 'code' ? 'Sign in' : 'Set new password';

  // Opened from a bookmark while still signed in.
  if (wasSignedIn) return <Navigate to="/" replace />;
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(220,192,138,0.35),transparent_55%),radial-gradient(circle_at_80%_90%,rgba(176,138,69,0.3),transparent_50%)]" />
        <div className="absolute -right-24 -bottom-24 size-[28rem] rounded-full border border-gold-300/20" />
        <div className="absolute -right-8 -bottom-8 size-[20rem] rounded-full border border-gold-300/20" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <BrandMark className="size-10" />
            <span className="font-display text-xl">{PRODUCT_NAME}</span>
          </div>
          <div>
            <p className="font-display text-5xl leading-tight font-light">
              Every brand.
              <br />
              <span className="text-gold-300">One house.</span>
            </p>
            <p className="mt-5 max-w-md text-ink-300">
              Products, stock, orders and every storefront, managed from a single place.
            </p>
          </div>
          <div className="flex items-end justify-between gap-6">
            <p className="text-xs tracking-[0.25em] text-ink-500 uppercase">{PRODUCT_TAGLINE}</p>
            <Credits className="text-right" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          {mode !== 'password' && (
            <button
              type="button"
              className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900"
              onClick={() => switchTo('password')}
            >
              <ArrowLeft className="size-4" /> Back to password sign-in
            </button>
          )}
          <h1 className="font-display text-3xl text-ink-950">{title}</h1>
          <p className="mt-2 text-sm text-ink-500">{subtitle}</p>
          <div className="mt-8 space-y-4">
            <Field label="Email">
              <input
                className="input h-11"
                type="email"
                autoComplete="email"
                required
                readOnly={codeSent}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            {codeSent && (
              <Field label="Code">
                <input
                  className="input h-11 font-mono text-lg tracking-[0.4em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </Field>
            )}
            {(mode === 'password' || (mode === 'forgot' && codeSent)) && (
              <Field
                label={mode === 'forgot' ? 'New password' : 'Password'}
                hint={mode === 'forgot' ? 'At least 8 characters' : undefined}
              >
                <PasswordInput
                  className="h-11"
                  autoComplete={mode === 'forgot' ? 'new-password' : 'current-password'}
                  minLength={mode === 'forgot' ? 8 : undefined}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            )}
            {mode === 'password' && options.data?.passwordReset && (
              <div className="-mt-1 text-right">
                <button
                  type="button"
                  className="text-sm text-gold-700 hover:underline"
                  onClick={() => switchTo('forgot')}
                >
                  Forgot password?
                </button>
              </div>
            )}
          </div>
          <button type="submit" className="btn-primary mt-6 h-11 w-full" disabled={busy}>
            {busy ? (
              <Spinner />
            ) : (
              <>
                {action} <ArrowRight className="size-4" />
              </>
            )}
          </button>
          {codeSent && (
            <button
              type="button"
              className="mt-3 w-full text-center text-sm text-ink-500 hover:text-ink-900"
              onClick={() => sendCode.mutate()}
              disabled={sendCode.isPending}
            >
              Send a new code
            </button>
          )}
          {mode === 'password' && options.data?.loginCode && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-ink-400">
                <span className="h-px flex-1 bg-ink-200" /> or <span className="h-px flex-1 bg-ink-200" />
              </div>
              <button type="button" className="btn-secondary h-11 w-full" onClick={() => switchTo('code')}>
                <Mail className="size-4" /> Email me a sign-in code
              </button>
            </>
          )}
          <ErrorText error={login.error ?? sendCode.error ?? verify.error} />
          <Credits tone="light" className="mt-10 text-center lg:hidden" />
        </form>
      </div>
    </div>
  );
}
