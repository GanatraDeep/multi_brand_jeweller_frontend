import type { BusinessModel, PriceDisplay, Storefront } from '@jeweller/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Globe, Lock, Megaphone, Palette, Pencil, Plus, Receipt, Store } from 'lucide-react';
import { CompanyBillingDrawer } from '../components/CompanyBillingDrawer';
import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Badge, Card, cx, Drawer, EmptyState, ErrorText, Field, PageHeader, Spinner } from '../components/ui';
import { SingleImageField } from '../components/ImageUploader';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

const MODELS: { value: BusinessModel; label: string; hint: string }[] = [
  { value: 'B2B_WHOLESALE', label: 'Wholesale', hint: 'Bulk buyers, high MOQ' },
  { value: 'B2B_SEMI_WHOLESALE', label: 'Semi-wholesale', hint: 'Resellers, small MOQ' },
  { value: 'D2C', label: 'Retail (D2C)', hint: 'End customers, single pieces' },
];

const DISPLAYS: { value: PriceDisplay; label: string }[] = [
  { value: 'ACTUAL_AND_DISCOUNTED', label: 'Show MRP struck through and final price' },
  { value: 'DISCOUNTED_ONLY', label: 'Show final price only' },
  { value: 'ACTUAL_ONLY', label: 'Show list price only' },
];

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function StorefrontsPage() {
  const { storefronts, me } = useSession();
  const [editing, setEditing] = useState<Storefront | 'new' | null>(null);
  const [billing, setBilling] = useState(false);

  return (
    <>
      <PageHeader
        title="Storefronts"
        subtitle="Every brand runs on the same catalogue and stock. Add a new brand here; no code change needed."
        actions={
          me.isSuperAdmin && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => setBilling(true)}>
                <Receipt className="size-4" /> Tax and invoice details
              </button>
              <button type="button" className="btn-gold" onClick={() => setEditing('new')}>
                <Plus className="size-4" /> Add brand
              </button>
            </div>
          )
        }
      />
      {!storefronts.length ? (
        <Card>
          <EmptyState icon={<Store className="size-5" />} title="No storefronts yet" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {storefronts.map((s) => {
            const color = s.theme.colors?.primary ?? '#1c1917';
            const primary = s.domains.find((d) => d.isPrimary) ?? s.domains[0];
            return (
              <div key={s.id} className="card overflow-hidden p-0 transition hover:shadow-pop">
                <div
                  className="relative h-28 p-5"
                  style={{ background: `linear-gradient(135deg, ${color}, ${color}cc 55%, #0c0a09)` }}
                >
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.25),transparent_45%)]" />
                  <div className="relative flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {s.theme.logoUrl ? (
                        <img src={s.theme.logoUrl} alt="" className="size-12 rounded-xl bg-white object-contain p-1" />
                      ) : (
                        <span className="flex size-12 items-center justify-center rounded-xl bg-white/15 font-display text-xl text-white backdrop-blur">
                          {s.name[0]}
                        </span>
                      )}
                      <div>
                        <p className="font-display text-xl text-white">{s.name}</p>
                        <p className="text-xs text-white/70">
                          {s.theme.tagline ??
                            (s.company?.name !== s.name
                              ? s.company?.name
                              : s.domains.length
                                ? 'Online storefront'
                                : '')}
                        </p>
                      </div>
                    </div>
                    {me.isSuperAdmin && (
                      <button
                        type="button"
                        className="flex size-9 items-center justify-center rounded-lg bg-white/15 text-white backdrop-blur hover:bg-white/25"
                        onClick={() => setEditing(s)}
                        aria-label={`Edit ${s.name}`}
                      >
                        <Pencil className="size-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 p-5 text-sm">
                  <div>
                    <p className="text-xs text-ink-400">Model</p>
                    <p className="mt-0.5 font-medium">{MODELS.find((m) => m.value === s.businessModel)?.label}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-400">Default MOQ</p>
                    <p className="mt-0.5 font-medium">{s.defaultMoq} pcs</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-400">Status</p>
                    <Badge tone={s.isActive ? 'good' : 'neutral'} className="mt-0.5">
                      {s.isActive ? 'Live' : 'Paused'}
                    </Badge>
                    {s.isPrivate && (
                      <Badge tone="gold" className="mt-0.5 ml-1">
                        Private
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-ink-100 px-5 py-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2 text-ink-500">
                    <Globe className="size-4 shrink-0" />
                    <span className="truncate">{primary?.hostname ?? 'No domain yet'}</span>
                    {s.domains.length > 1 && <span className="text-xs text-ink-400">+{s.domains.length - 1}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-4">
                    {me.isSuperAdmin && (
                      <Link
                        to={`/private-stores?brand=${s.id}&tab=settings`}
                        className="inline-flex items-center gap-1 font-medium text-ink-700 hover:text-ink-950"
                      >
                        <Lock className="size-3.5" /> Privacy
                      </Link>
                    )}
                    {me.isSuperAdmin && (
                      <Link
                        to={`/affiliates?brand=${s.id}`}
                        className="inline-flex items-center gap-1 font-medium text-ink-700 hover:text-ink-950"
                      >
                        <Megaphone className="size-3.5" /> Affiliates
                      </Link>
                    )}
                    {me.isSuperAdmin && (
                      <Link
                        to={`/storefronts/${s.id}/studio`}
                        className="inline-flex items-center gap-1 font-medium text-ink-700 hover:text-ink-950"
                      >
                        <Palette className="size-3.5" /> Design website
                      </Link>
                    )}
                    {primary && (
                      <a
                        href={`${primary.hostname.endsWith('.localhost') ? 'http' : 'https'}://${primary.hostname}${primary.hostname.endsWith('.localhost') ? ':3001' : ''}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-gold-600 hover:text-gold-700"
                      >
                        Visit <ExternalLink className="size-3.5" />
                      </a>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <StorefrontDrawer storefront={editing} onClose={() => setEditing(null)} />
      <CompanyBillingDrawer open={billing} onClose={() => setBilling(false)} />
    </>
  );
}

function StorefrontDrawer({ storefront, onClose }: { storefront: Storefront | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { companies } = useSession();
  const existing = storefront && storefront !== 'new' ? storefront : null;
  const [name, setName] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [model, setModel] = useState<BusinessModel>('D2C');
  const [display, setDisplay] = useState<PriceDisplay>('ACTUAL_AND_DISCOUNTED');
  const [moq, setMoq] = useState('1');
  const [color, setColor] = useState('#8b5e3c');
  const [tagline, setTagline] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [domains, setDomains] = useState('');
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!storefront) return;
    setName(existing?.name ?? '');
    setCompanyId(existing?.companyId ?? '');
    setModel(existing?.businessModel ?? 'D2C');
    setDisplay(existing?.priceDisplay ?? 'ACTUAL_AND_DISCOUNTED');
    setMoq(String(existing?.defaultMoq ?? 1));
    setColor(existing?.theme.colors?.primary ?? '#8b5e3c');
    setTagline(existing?.theme.tagline ?? '');
    setLogoUrl(existing?.theme.logoUrl ?? '');
    setDomains(existing?.domains.map((d) => d.hostname).join('\n') ?? '');
    setActive(existing?.isActive ?? true);
  }, [storefront, existing]);

  const save = useMutation({
    mutationFn: async () => {
      const hostnames = domains
        .split(/[\s,]+/)
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      const theme = {
        ...(existing?.theme ?? {}),
        colors: { ...(existing?.theme.colors ?? {}), primary: color },
        tagline: tagline || undefined,
        logoUrl: logoUrl || undefined,
      };
      const body = {
        name,
        businessModel: model,
        priceDisplay: display,
        defaultMoq: Number(moq),
        theme,
        isActive: active,
        domains: hostnames.map((hostname, i) => ({ hostname, isPrimary: i === 0 })),
      };
      if (existing) return api.storefronts.update(existing.id, body);
      // A new brand gets its own company (separate billing and invoice series) unless an existing one is chosen.
      const slug = slugify(name);
      const company = companyId ? { id: companyId } : await api.companies.create({ name, slug });
      return api.storefronts.create({ ...body, companyId: company.id, slug });
    },
    onSuccess: (s) => {
      void qc.invalidateQueries({ queryKey: ['storefronts'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
      toast.success(existing ? `${s.name} updated` : `${s.name} is ready`);
      onClose();
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Drawer
      open={!!storefront}
      onClose={onClose}
      title={existing ? `Edit ${existing.name}` : 'Add a brand'}
      subtitle={existing ? existing.company?.name : 'Creates a new storefront on the shared catalogue.'}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="storefront-form" className="btn-gold" disabled={save.isPending}>
            {save.isPending ? <Spinner /> : existing ? 'Save changes' : 'Create brand'}
          </button>
        </div>
      }
    >
      <form id="storefront-form" onSubmit={submit} className="space-y-5">
        <div
          className="overflow-hidden rounded-2xl"
          style={{ background: `linear-gradient(135deg, ${color}, #0c0a09)` }}
        >
          <div className="flex items-center gap-3 p-5">
            {logoUrl ? (
              <img src={logoUrl} alt="" className="size-11 rounded-xl bg-white object-contain p-1" />
            ) : (
              <span className="flex size-11 items-center justify-center rounded-xl bg-white/15 font-display text-lg text-white">
                {name[0] ?? '?'}
              </span>
            )}
            <div>
              <p className="font-display text-lg text-white">{name || 'Brand name'}</p>
              <p className="text-xs text-white/70">{tagline || 'Your tagline'}</p>
            </div>
          </div>
        </div>
        <Field label="Brand name">
          <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {!existing && (
          <Field label="Company" hint="A new company keeps its own invoices and accounts.">
            <select className="input" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              <option value="">Create a new company with this name</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div>
          <p className="label">Business model</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {MODELS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setModel(m.value)}
                className={cx(
                  'rounded-xl p-3 text-left ring-1 transition',
                  model === m.value ? 'bg-ink-900 text-white ring-ink-900' : 'bg-white ring-ink-200 hover:ring-ink-400',
                )}
              >
                <p className="text-sm font-medium">{m.label}</p>
                <p className={cx('text-xs', model === m.value ? 'text-white/60' : 'text-ink-400')}>{m.hint}</p>
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[1fr_7rem] gap-4">
          <Field label="Price display">
            <select className="input" value={display} onChange={(e) => setDisplay(e.target.value as PriceDisplay)}>
              {DISPLAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Default MOQ">
            <input className="input" type="number" min="1" value={moq} onChange={(e) => setMoq(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-[7rem_1fr] gap-4">
          <Field label="Colour">
            <input
              className="input h-10 cursor-pointer p-1"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </Field>
          <Field label="Tagline">
            <input className="input" value={tagline} onChange={(e) => setTagline(e.target.value)} />
          </Field>
        </div>
        <div>
          <p className="label">Logo</p>
          <SingleImageField value={logoUrl || null} onChange={(u) => setLogoUrl(u ?? '')} round />
        </div>
        <Field
          label="Domains"
          hint="One per line; the first is the main domain. Use name.localhost while testing locally."
        >
          <textarea
            className="input font-mono text-sm"
            rows={3}
            placeholder={`shop.example.com\n${slugify(name) || 'brand'}.localhost`}
            value={domains}
            onChange={(e) => setDomains(e.target.value)}
          />
        </Field>
        <label className="flex cursor-pointer items-center justify-between rounded-xl bg-ivory p-4">
          <span>
            <span className="block text-sm font-medium">Storefront is live</span>
            <span className="text-xs text-ink-400">Paused storefronts stop serving their website and app.</span>
          </span>
          <input
            type="checkbox"
            className="size-5 accent-gold-500"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
        </label>
        <ErrorText error={save.error} />
      </form>
    </Drawer>
  );
}
