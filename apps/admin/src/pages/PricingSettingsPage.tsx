import { type CatalogueSettings, calculatePrices, formatInr, type PriceRuleSet, type Pricing } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { toast } from 'sonner';
import {
  fromRuleDraft,
  PriceRuleEditor,
  type RuleDraft,
  ruleProblem,
  toRuleDraft,
} from '../components/PriceRuleEditor';
import { BrandDot, Card, cx, ErrorText, Field, PageHeader, Skeleton, Spinner, Toggle } from '../components/ui';
import { api } from '../lib/api';
import { labelsFor } from '../lib/catalogue';
import { useSession } from '../lib/session';

interface SetDraft {
  cost: RuleDraft | null;
  brands: Record<string, RuleDraft>;
}
/** The rules used for every category that has none of its own. */
const ALL_CATEGORIES = '';

const toSetDraft = (r: PriceRuleSet): SetDraft => ({
  cost: r.cost && toRuleDraft(r.cost),
  brands: Object.fromEntries(Object.entries(r.brands).map(([id, rule]) => [id, toRuleDraft(rule)])),
});
const fromSetDraft = (d: SetDraft): PriceRuleSet => ({
  cost: d.cost && fromRuleDraft(d.cost),
  brands: Object.fromEntries(Object.entries(d.brands).map(([id, rule]) => [id, fromRuleDraft(rule)])),
});

/** Owner settings: price rules, pieces per label and whether products can be added without a purchase. */
export function PricingSettingsPage() {
  const { me } = useSession();
  const settings = useQuery({ queryKey: ['catalogue-settings'], queryFn: api.catalogueSettings.get });
  if (!me.isSuperAdmin) return <Navigate to="/" replace />;
  if (settings.error) return <ErrorText error={settings.error} />;
  if (!settings.data) return <Skeleton className="h-96 w-full" />;
  return <SettingsForm initial={settings.data} />;
}

function SettingsForm({ initial }: { initial: CatalogueSettings }) {
  const qc = useQueryClient();
  const { storefronts } = useSession();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const [directAdd, setDirectAdd] = useState(initial.directProductAdd);
  const [baseId, setBaseId] = useState(initial.pricing.baseStorefrontId ?? '');
  const [sets, setSets] = useState<Record<string, SetDraft>>(() => ({
    [ALL_CATEGORIES]: toSetDraft(initial.pricing.rules),
    ...Object.fromEntries(initial.pricing.categories.map((c) => [c.categoryId, toSetDraft(c.rules)])),
  }));
  const [tab, setTab] = useState(ALL_CATEGORIES);
  const [example, setExample] = useState('120');
  const [perLabel, setPerLabel] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(initial.piecesPerLabel).map(([id, n]) => [id, String(n)])),
  );
  const [pieces, setPieces] = useState('120');

  const current = sets[tab];
  const setCurrent = (patch: Partial<SetDraft>) => setSets((s) => ({ ...s, [tab]: { ...s[tab], ...patch } }));
  const setBrand = (id: string, rule: RuleDraft | null) => {
    const { [id]: _old, ...rest } = current.brands;
    setCurrent({ brands: rule ? { ...rest, [id]: rule } : rest });
  };
  const categoryName = (id: string) => categories.data?.find((c) => c.id === id)?.name ?? 'Deleted category';
  const brandName = (id: string) => storefronts.find((s) => s.id === id)?.name ?? 'a brand';

  const pricing: Pricing = {
    baseStorefrontId: baseId || null,
    rules: fromSetDraft(sets[ALL_CATEGORIES]),
    categories: Object.entries(sets)
      .filter(([id]) => id !== ALL_CATEGORIES)
      .map(([categoryId, d]) => ({ categoryId, rules: fromSetDraft(d) })),
  };
  const calculated = example === '' ? undefined : calculatePrices(pricing, tab || undefined, Number(example));
  const money = (n: number | undefined) => (n === undefined ? null : formatInr(n));

  const problem = Object.entries(sets)
    .flatMap(([categoryId, d]) =>
      [
        ['Purchase price', d.cost] as const,
        ...Object.entries(d.brands).map(([id, r]) => [brandName(id), r] as const),
      ].map(([label, rule]) => {
        const why = rule && ruleProblem(rule);
        return why && `${label}${categoryId ? ` in ${categoryName(categoryId)}` : ''}: ${why}`;
      }),
    )
    .find(Boolean);

  // Rules are applied to products as saved, so unsaved edits must be saved first.
  const rulesNow = JSON.stringify(pricing);
  const [savedRules, setSavedRules] = useState(rulesNow);
  const unsaved = rulesNow !== savedRules;

  const save = useMutation({
    mutationFn: () =>
      api.catalogueSettings.save({
        directProductAdd: directAdd,
        pricing,
        piecesPerLabel: Object.fromEntries(
          Object.entries(perLabel)
            .filter(([, n]) => Number(n) > 1)
            .map(([id, n]) => [id, Number(n)]),
        ),
      }),
    onSuccess: (saved) => {
      setSavedRules(rulesNow);
      qc.setQueryData(['catalogue-settings'], saved);
      toast.success('Settings saved');
    },
  });

  const others = storefronts.filter((s) => s.id !== baseId);
  const base = storefronts.find((s) => s.id === baseId);
  const free = (categories.data ?? []).filter((c) => !sets[c.id]);

  return (
    <>
      <PageHeader
        title="Pricing and labels"
        subtitle="How prices are filled in, how many labels to print, and how products are added."
        actions={
          <button
            type="button"
            className="btn-gold"
            disabled={save.isPending || !!problem}
            onClick={() => save.mutate()}
          >
            {save.isPending ? <Spinner /> : <Check className="size-4" />} Save settings
          </button>
        }
      />
      {(problem || save.error) && (
        <div className="mb-4">
          <ErrorText error={problem ?? save.error} />
        </div>
      )}
      <div className="space-y-4">
        <Card title="Adding products">
          <Toggle
            checked={directAdd}
            onChange={setDirectAdd}
            label="Allow adding products directly"
            hint={
              directAdd
                ? 'New products can be added from the Products page, from Excel, or on a purchase.'
                : 'New products come in only through a purchase. The New product and Import Excel pages are closed for everyone.'
            }
          />
        </Card>

        <Card title="Price rules">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Base brand" hint="Type this brand's sale price; the rest is calculated from it.">
              <select className="input" value={baseId} onChange={(e) => setBaseId(e.target.value)}>
                {storefronts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Try it: ${base?.name ?? 'base'} sale price (₹)`} hint="Each rule below shows its result.">
              <input
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={example}
                onChange={(e) => setExample(e.target.value)}
              />
            </Field>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {Object.keys(sets).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cx(
                  'rounded-full px-4 py-2 text-sm whitespace-nowrap ring-1 transition',
                  id === tab
                    ? 'bg-ink-900 text-white ring-ink-900'
                    : 'bg-white text-ink-600 ring-ink-200 hover:ring-ink-400',
                )}
              >
                {id === ALL_CATEGORIES ? 'All categories' : categoryName(id)}
              </button>
            ))}
            {free.length > 0 && (
              <select
                className="input h-9 w-auto rounded-full"
                aria-label="Add rules for a category"
                value=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) return;
                  // Starts as a copy of the general rules, to adjust from there.
                  setSets((s) => ({ ...s, [id]: s[ALL_CATEGORIES] }));
                  setTab(id);
                }}
              >
                <option value="">+ Different rules for a category</option>
                {free.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            {tab !== ALL_CATEGORIES && (
              <button
                type="button"
                className="btn-ghost h-9 px-3 text-red-600"
                onClick={() => {
                  const { [tab]: _removed, ...rest } = sets;
                  setSets(rest);
                  setTab(ALL_CATEGORIES);
                }}
              >
                <Trash2 className="size-4" /> Use the general rules
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <PriceRuleEditor
              title="Purchase price"
              hint={current.cost ? 'Filled in from the base sale price.' : 'Typed by hand.'}
              rule={current.cost}
              onChange={(cost) => setCurrent({ cost })}
              result={money(calculated?.cost)}
            />
            {others.map((s) => (
              <PriceRuleEditor
                key={s.id}
                title={
                  <span className="flex items-center gap-2">
                    <BrandDot color={s.theme.colors?.primary} /> {s.name}
                  </span>
                }
                hint={current.brands[s.id] ? 'Filled in from the base sale price.' : 'Typed by hand.'}
                rule={current.brands[s.id] ?? null}
                onChange={(r) => setBrand(s.id, r)}
                result={money(calculated?.brands[s.id])}
              />
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-500">
            Rules fill in prices as you add products and purchases, and any price can still be changed by hand.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-ivory p-4">
            <div className="min-w-56 flex-1">
              <p className="text-sm font-medium">Products you already have</p>
              <p className="mt-0.5 text-xs text-ink-500">
                {unsaved
                  ? 'Save these rules first, then apply them to your products.'
                  : 'Saving rules does not change their prices. Apply the rules to see old and new prices, then confirm.'}
              </p>
            </div>
            {unsaved ? (
              <button type="button" className="btn-secondary" disabled>
                Apply to existing products
              </button>
            ) : (
              <Link to="/settings/pricing/apply" className="btn-secondary">
                Apply to existing products
              </Link>
            )}
          </div>
        </Card>

        <Card title="Pieces per label">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {storefronts.map((s) => {
              const n = Number(perLabel[s.id] || 1);
              return (
                <label key={s.id} className="rounded-xl border border-ink-200 bg-white p-4">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <BrandDot color={s.theme.colors?.primary} /> {s.name}
                  </span>
                  <span className="mt-3 flex items-center gap-2 text-sm text-ink-600">
                    1 label per
                    <input
                      className="input h-9 w-20 text-center"
                      type="number"
                      min="1"
                      max="10000"
                      step="1"
                      placeholder="1"
                      aria-label={`Pieces per label for ${s.name}`}
                      value={perLabel[s.id] ?? ''}
                      onChange={(e) => setPerLabel((p) => ({ ...p, [s.id]: e.target.value }))}
                    />
                    pcs
                  </span>
                  <span className="mt-2 block text-xs text-ink-500">
                    {Number(pieces || 0).toLocaleString('en-IN')} pcs ={' '}
                    <span className="font-semibold text-ink-900">
                      {labelsFor(Number(pieces || 0), n).toLocaleString('en-IN')} labels
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-ink-600">
            Try it with
            <input
              className="input h-9 w-24 text-center"
              type="number"
              min="0"
              aria-label="Pieces to try"
              value={pieces}
              onChange={(e) => setPieces(e.target.value)}
            />
            pieces of one SKU. A part-filled box still gets a label.
          </label>
        </Card>
      </div>
    </>
  );
}
