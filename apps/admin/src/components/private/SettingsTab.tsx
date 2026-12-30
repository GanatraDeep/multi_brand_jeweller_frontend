import type { PrivateStoreSettingsView, Storefront } from '@jeweller/api';
import { useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api';
import { Card, ErrorText, Field, Spinner, Toggle } from '../ui';
import { useChange } from './shared';

const editable = (s: PrivateStoreSettingsView) => ({
  isPrivate: s.isPrivate,
  allowRequests: s.allowRequests,
  welcome: s.welcome,
  emails: s.notifyEmails.join(', '),
});

export function SettingsTab({
  sf,
  settings,
  canEdit,
}: {
  sf: Storefront;
  settings: PrivateStoreSettingsView;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const [d, setD] = useState(() => editable(settings));
  useEffect(() => setD(editable(settings)), [settings]);
  const dirty = JSON.stringify(d) !== JSON.stringify(editable(settings));
  const save = useChange(
    () =>
      api.privateStores.saveSettings(sf.id, {
        isPrivate: d.isPrivate,
        allowRequests: d.allowRequests,
        welcome: d.welcome,
        notifyEmails: d.emails.split(/[\s,;]+/).filter(Boolean),
      }),
    (s) =>
      s.isPrivate
        ? `Saved. Only approved customers see ${sf.name}'s products.`
        : `Saved. ${sf.name} is open to everyone.`,
    () => void qc.invalidateQueries({ queryKey: ['storefronts'] }),
  );
  return (
    <form
      className="max-w-3xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(undefined);
      }}
    >
      {!canEdit && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Only the owner can change these settings.
        </p>
      )}
      <fieldset disabled={!canEdit} className="min-w-0 space-y-6">
        <Card>
          <Toggle
            label={`Make ${sf.name} a private store`}
            hint="Visitors see the brand's details and a sign-in. Products, photos and prices show only to people you let in. Orders come to you as requests, with no online payment."
            checked={d.isPrivate}
            disabled={!canEdit}
            onChange={(isPrivate) => setD({ ...d, isPrivate })}
          />
        </Card>
        <Card title="Asking for access">
          <div className="space-y-5">
            <Toggle
              label="Visitors can ask for access on the website"
              hint="Off means only your links and temporary accounts let people in."
              checked={d.allowRequests}
              disabled={!canEdit}
              onChange={(allowRequests) => setD({ ...d, allowRequests })}
            />
            {!settings.emailReady && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Customers sign in with a code sent by email, and no mailbox is set up yet.{' '}
                <Link to="/settings/email" className="font-medium underline">
                  Set up email
                </Link>
                . Links and temporary accounts work without it.
              </p>
            )}
            <Field label="Message to visitors (optional)">
              <textarea
                className="input h-auto py-2"
                rows={3}
                maxLength={400}
                placeholder="We sell to jewellery shops and resellers. Ask for access and we will call you."
                value={d.welcome}
                onChange={(e) => setD({ ...d, welcome: e.target.value })}
              />
            </Field>
          </div>
        </Card>
        <Card title="Who is told">
          <Field
            label="Email new requests to"
            hint="Separate addresses with a comma. Empty means the owner and this brand's admins. For WhatsApp, use the “Private store” events in WhatsApp & APIs."
          >
            <input
              className="input"
              placeholder="orders@example.com"
              value={d.emails}
              onChange={(e) => setD({ ...d, emails: e.target.value })}
            />
          </Field>
        </Card>
      </fieldset>
      <ErrorText error={save.error} />
      {canEdit && (
        <button type="submit" className="btn-gold" disabled={!dirty || save.isPending}>
          {save.isPending ? <Spinner /> : <Save className="size-4" />} {dirty ? 'Save changes' : 'Saved'}
        </button>
      )}
    </form>
  );
}
