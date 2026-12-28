import type { AffiliatePayoutMethod, AffiliateProgram, AffiliateProgramSettings } from '@jeweller/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Save } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { Area, Choice, Grid, ImageField, ListEditor, NumberField, Switch, Text } from '../studio/fields';
import { Card, ErrorText, Spinner } from '../ui';
import { RateInput } from './shared';

const SECTIONS = {
  rules: 'Rules',
  signup: 'Sign-up page',
  panel: 'Affiliate panel',
} as const;
type Section = keyof typeof SECTIONS;

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card title={title}>
      {note && <p className="-mt-2 mb-5 text-sm text-ink-500">{note}</p>}
      <div className="space-y-5">{children}</div>
    </Card>
  );
}

/** Everything the owner decides about a brand's affiliate program. */
export function ProgramTab({
  storefrontId,
  program,
  canEdit,
}: {
  storefrontId: string;
  program: AffiliateProgram;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const [d, setD] = useState<AffiliateProgramSettings>(() => structuredClone(program.settings));
  const [section, setSection] = useState<Section>('rules');
  useEffect(() => setD(structuredClone(program.settings)), [program]);
  const save = useMutation({
    mutationFn: () => api.affiliates.saveProgram(storefrontId, d),
    onSuccess: (saved) => {
      qc.setQueryData(['affiliate-program', storefrontId], saved);
      void qc.invalidateQueries({ queryKey: ['affiliates'] });
      toast.success('Saved. It is live now.');
    },
  });

  const dirty = JSON.stringify(d) !== JSON.stringify(program.settings);
  const set = (patch: Partial<AffiliateProgramSettings>) => setD({ ...d, ...patch });
  const setPage = (patch: Partial<AffiliateProgramSettings['page']>) => set({ page: { ...d.page, ...patch } });
  const setPanel = (patch: Partial<AffiliateProgramSettings['panel']>) => set({ panel: { ...d.panel, ...patch } });
  const setCoupons = (patch: Partial<AffiliateProgramSettings['coupons']>) =>
    set({ coupons: { ...d.coupons, ...patch } });
  const togglePayout = (m: AffiliatePayoutMethod, on: boolean) =>
    set({ payoutMethods: on ? [...d.payoutMethods, m] : d.payoutMethods.filter((x) => x !== m) });

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 bg-ivory/95 px-1 py-2 backdrop-blur">
        <Choice
          label="Settings"
          value={section}
          options={(Object.keys(SECTIONS) as Section[]).map((value) => ({ value, label: SECTIONS[value] }))}
          onChange={setSection}
        />
        {canEdit && (
          <button type="button" className="btn-gold" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Spinner /> : <Save className="size-4" />} {dirty ? 'Save changes' : 'Saved'}
          </button>
        )}
      </div>
      {!canEdit && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Only the owner can change these settings.
        </p>
      )}
      <ErrorText error={save.error} />

      <fieldset disabled={!canEdit} className="min-w-0 space-y-6">
        {section === 'rules' && (
          <>
            <Block title="Program">
              <Switch
                label="Run an affiliate program for this brand"
                hint="Off keeps every affiliate and their wallet, but new clicks and orders earn nothing."
                checked={d.enabled}
                onChange={(enabled) => set({ enabled })}
              />
              <Switch
                label="Let people sign up on the website"
                hint="Off means only you can add affiliates, from the Affiliates tab."
                checked={d.selfRegister}
                onChange={(selfRegister) => set({ selfRegister })}
              />
              {d.selfRegister && (
                <Switch
                  label="Approve new sign-ups automatically"
                  hint="Off means each person waits until you approve them."
                  checked={d.autoApprove}
                  onChange={(autoApprove) => set({ autoApprove })}
                />
              )}
            </Block>
            <Block
              title="Commission"
              note="The default for everyone. Special rates for products, categories or one affiliate come first."
            >
              <Grid>
                <div>
                  <p className="label">Default commission</p>
                  <RateInput
                    type={d.commissionType}
                    value={d.commissionValue}
                    onChange={(commissionType, v) => set({ commissionType, commissionValue: v ?? 0 })}
                  />
                </div>
                <NumberField
                  label="A click counts for (days)"
                  hint="An order within this many days of the click earns commission"
                  min={1}
                  max={365}
                  value={d.cookieDays}
                  onChange={(v) => set({ cookieDays: v ?? 1 })}
                />
                <NumberField
                  label="Return window (days)"
                  hint="Commission reaches the wallet this long after delivery"
                  min={0}
                  max={180}
                  value={d.returnDays}
                  onChange={(v) => set({ returnDays: v ?? 0 })}
                />
              </Grid>
              <Switch
                label="Wait until the order is fully paid"
                hint="Holds commission on cash on delivery and part-paid orders."
                checked={d.requirePaid}
                onChange={(requirePaid) => set({ requirePaid })}
              />
              <Switch
                label="Pay commission on their own orders"
                hint="Off means an affiliate earns nothing when they order for themselves."
                checked={d.allowOwnOrders}
                onChange={(allowOwnOrders) => set({ allowOwnOrders })}
              />
            </Block>
            <Block title="Withdrawals">
              <Grid>
                <NumberField
                  label="Minimum withdrawal (₹)"
                  min={0}
                  value={d.minWithdrawal}
                  onChange={(v) => set({ minWithdrawal: v ?? 0 })}
                />
              </Grid>
              <Switch
                label="Pay to UPI"
                checked={d.payoutMethods.includes('UPI')}
                onChange={(on) => togglePayout('UPI', on)}
              />
              <Switch
                label="Pay to a bank account"
                checked={d.payoutMethods.includes('BANK')}
                onChange={(on) => togglePayout('BANK', on)}
              />
            </Block>
            <Block title="Coupons">
              <Switch
                label="Let affiliates make their own discount codes"
                hint="An order placed with their code counts as theirs even without a click."
                checked={d.coupons.enabled}
                onChange={(enabled) => setCoupons({ enabled })}
              />
              {d.coupons.enabled && (
                <>
                  <Grid>
                    <NumberField
                      label="Largest discount (%)"
                      min={1}
                      max={100}
                      value={d.coupons.maxPercent}
                      onChange={(v) => setCoupons({ maxPercent: v ?? 1 })}
                    />
                  </Grid>
                  <Switch
                    label="Take the discount out of their commission"
                    hint="Off means the brand bears the discount and still pays full commission."
                    checked={d.coupons.fromCommission}
                    onChange={(fromCommission) => setCoupons({ fromCommission })}
                  />
                </>
              )}
            </Block>
          </>
        )}

        {section === 'signup' && (
          <Block
            title="The page that explains your program"
            note="It uses the brand's own colours and fonts. Commission and payout rules are added for you."
          >
            {program.siteUrl && (
              <a
                href={`${program.siteUrl}/affiliates`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary h-9 w-fit"
              >
                <ExternalLink className="size-4" /> Open the page
              </a>
            )}
            <Text
              label="Heading"
              placeholder="Earn with us"
              max={120}
              value={d.page.title}
              onChange={(v) => setPage({ title: v ?? '' })}
            />
            <Area
              label="Introduction"
              rows={3}
              max={1000}
              value={d.page.intro}
              onChange={(v) => setPage({ intro: v ?? '' })}
            />
            <ImageField
              label="Picture"
              value={d.page.imageUrl ?? undefined}
              onChange={(v) => setPage({ imageUrl: v ?? null })}
            />
            <div>
              <p className="label">Reasons to join</p>
              <ListEditor
                items={d.page.benefits}
                onChange={(benefits) => setPage({ benefits })}
                make={() => ''}
                max={8}
                addLabel="Add a reason"
                render={(b, change) => (
                  <input
                    className="input"
                    aria-label="Reason"
                    maxLength={160}
                    placeholder="e.g. Paid every week by UPI"
                    value={b}
                    onChange={(e) => change(e.target.value)}
                  />
                )}
              />
            </div>
            <Area
              label="Terms"
              hint="People accept these when they sign up"
              rows={8}
              max={10_000}
              value={d.page.terms}
              onChange={(v) => setPage({ terms: v ?? '' })}
            />
          </Block>
        )}

        {section === 'panel' && (
          <>
            <Block title="What affiliates see">
              <Area
                label="Notice at the top"
                hint="e.g. Diwali week: 15% on all necklaces"
                rows={2}
                max={500}
                value={d.panel.notice}
                onChange={(v) => setPanel({ notice: v ?? '' })}
              />
              <Switch
                label="Show the products page"
                hint="Lists what they can promote, with their commission and link for each piece."
                checked={d.panel.showProducts}
                onChange={(showProducts) => setPanel({ showProducts })}
              />
              <Area
                label="Help text"
                rows={2}
                max={500}
                value={d.panel.helpText}
                onChange={(v) => setPanel({ helpText: v ?? '' })}
              />
              <Text
                label="Help link"
                placeholder="https://wa.me/91…"
                max={500}
                value={d.panel.helpLink}
                onChange={(v) => setPanel({ helpLink: v ?? '' })}
              />
            </Block>
            <Block
              title="Ready-made posts"
              note="Pictures and captions affiliates can share. Their own link is added to each one."
            >
              <ListEditor
                items={d.panel.materials}
                onChange={(materials) => setPanel({ materials })}
                make={() => ({ title: '', imageUrl: null, caption: '', path: '/' })}
                max={40}
                addLabel="Add a post"
                title={(m, i) => m.title || `Post ${i + 1}`}
                render={(m, change) => (
                  <div className="space-y-4">
                    <Grid>
                      <Text label="Title" max={80} value={m.title} onChange={(v) => change({ ...m, title: v ?? '' })} />
                      <Text
                        label="Link opens"
                        placeholder="/shop/rings"
                        hint="A page of this website"
                        value={m.path}
                        onChange={(v) => change({ ...m, path: v ?? '/' })}
                      />
                    </Grid>
                    <ImageField
                      label="Picture"
                      value={m.imageUrl ?? undefined}
                      onChange={(v) => change({ ...m, imageUrl: v ?? null })}
                    />
                    <Area
                      label="Caption"
                      rows={3}
                      max={1000}
                      value={m.caption}
                      onChange={(v) => change({ ...m, caption: v ?? '' })}
                    />
                  </div>
                )}
              />
            </Block>
          </>
        )}
      </fieldset>
    </div>
  );
}
