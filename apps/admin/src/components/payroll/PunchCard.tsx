import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogIn, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatHours } from '../../lib/people';
import { Card, ErrorText, Spinner } from '../ui';

const clock = (d: string | Date) =>
  new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Punch in and out for your own login. Shows nothing when it has no employee record. */
export function PunchCard() {
  const qc = useQueryClient();
  const state = useQuery({ queryKey: ['punch'], queryFn: api.hr.myPunch, refetchOnWindowFocus: true });
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  const punch = useMutation({
    mutationFn: api.hr.punch,
    onSuccess: (s) => {
      qc.setQueryData(['punch'], s);
      void qc.invalidateQueries({ queryKey: ['attendance'] });
      toast.success(s.punchedIn ? 'Punched in' : 'Punched out');
    },
  });
  const s = state.data;
  if (!s?.linked) return null;
  const punches = s.punches ?? [];
  const done = punches.reduce(
    (t, p, i) =>
      p.kind === 'IN'
        ? t + (new Date(punches[i + 1]?.at ?? (s.punchedIn ? now : p.at)).getTime() - new Date(p.at).getTime())
        : t,
    0,
  );
  const last = punches[punches.length - 1];
  return (
    <Card className="mb-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-display text-2xl tabular-nums">{clock(now)}</p>
          <p className="text-sm text-ink-500">
            {s.punchedIn && last
              ? `In since ${clock(last.at)}, ${formatHours(Math.max(0, Math.floor(done / 60_000)))} so far`
              : last
                ? `Out at ${clock(last.at)}, ${formatHours(Math.floor(done / 60_000))} today`
                : 'Not punched in yet today'}
          </p>
        </div>
        <button
          type="button"
          className={s.punchedIn ? 'btn-primary h-12 px-6' : 'btn-gold h-12 px-6'}
          disabled={punch.isPending}
          onClick={() => punch.mutate()}
        >
          {punch.isPending ? <Spinner /> : s.punchedIn ? <LogOut className="size-4" /> : <LogIn className="size-4" />}
          {s.punchedIn ? 'Punch out' : 'Punch in'}
        </button>
      </div>
      <ErrorText error={punch.error} />
    </Card>
  );
}
