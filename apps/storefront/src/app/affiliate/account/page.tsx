import type { Metadata } from 'next';
import { PageTitle } from '@/components/affiliate/ui';
import { day, requireAffiliate } from '@/lib/affiliate';
import { PasswordForm, PayoutForm, ProfileForm } from './Forms';

export const metadata: Metadata = { title: 'Account' };

export default async function AccountPage() {
  const { me } = await requireAffiliate();
  const { affiliate: a, program } = me;
  return (
    <>
      <PageTitle title="Account" note={`${a.email} · code ${a.code} · joined ${day(a.createdAt)}`} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PayoutForm payout={a.payout} methods={program.payoutMethods} />
        <div className="space-y-4">
          <ProfileForm name={a.name} phone={a.phone ?? ''} channel={a.channel ?? ''} />
          <PasswordForm email={a.email} />
        </div>
      </div>
      {program.terms && (
        <details className="panel-card mt-4">
          <summary className="cursor-pointer font-medium">Terms of the program</summary>
          <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-stone-600">{program.terms}</p>
        </details>
      )}
    </>
  );
}
