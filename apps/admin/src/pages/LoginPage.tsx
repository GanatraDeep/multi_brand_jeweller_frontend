import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Package } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorText, Field, Spinner } from '../components/ui';
import { api, session } from '../lib/api';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: () => api.auth.login(email, password),
    onSuccess: ({ accessToken }) => {
      session.setToken(accessToken);
      navigate('/', { replace: true });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate();
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(220,192,138,0.35),transparent_55%),radial-gradient(circle_at_80%_90%,rgba(176,138,69,0.3),transparent_50%)]" />
        <div className="absolute -right-24 -bottom-24 size-[28rem] rounded-full border border-gold-300/20" />
        <div className="absolute -right-8 -bottom-8 size-[20rem] rounded-full border border-gold-300/20" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950">
              <Package className="size-5" />
            </div>
            <span className="font-display text-xl">Atelier</span>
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
          <p className="text-xs tracking-[0.25em] text-ink-500 uppercase">Multi-brand jewellery ERP</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h1 className="font-display text-3xl text-ink-950">Welcome back</h1>
          <p className="mt-2 text-sm text-ink-500">Sign in to manage your brands.</p>
          <div className="mt-8 space-y-4">
            <Field label="Email">
              <input
                className="input h-11"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Password">
              <input
                className="input h-11"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          </div>
          <button type="submit" className="btn-primary mt-6 h-11 w-full" disabled={login.isPending}>
            {login.isPending ? (
              <Spinner />
            ) : (
              <>
                Sign in <ArrowRight className="size-4" />
              </>
            )}
          </button>
          <ErrorText error={login.error} />
        </form>
      </div>
    </div>
  );
}
