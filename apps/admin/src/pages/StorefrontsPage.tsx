import type { BusinessModel } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Badge, ErrorText, PageHeader } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

const MODELS: { value: BusinessModel; label: string }[] = [
  { value: 'B2B_WHOLESALE', label: 'B2B wholesale' },
  { value: 'B2B_SEMI_WHOLESALE', label: 'B2B semi-wholesale' },
  { value: 'D2C', label: 'D2C retail' },
];

/** Brands are data: adding one here (plus DNS) puts a new storefront live with no code change. */
export function StorefrontsPage() {
  const { me } = useSession();
  const qc = useQueryClient();
  const storefronts = useQuery({ queryKey: ['storefronts'], queryFn: api.storefronts.list });

  const [companyId, setCompanyId] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [businessModel, setBusinessModel] = useState<BusinessModel>('D2C');
  const [defaultMoq, setDefaultMoq] = useState('1');
  const [primary, setPrimary] = useState('#7a1f3d');
  const [domain, setDomain] = useState('');

  const create = useMutation({
    mutationFn: () =>
      api.storefronts.create({
        companyId,
        name,
        slug,
        businessModel,
        defaultMoq: Number(defaultMoq),
        theme: { colors: { primary } },
        domains: domain ? [{ hostname: domain.trim().toLowerCase(), isPrimary: true }] : [],
      }),
    onSuccess: () => {
      setName('');
      setSlug('');
      setDomain('');
      void qc.invalidateQueries({ queryKey: ['storefronts'] });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <>
      <PageHeader title="Storefronts" />
      <div className="mb-6 grid grid-cols-2 gap-4">
        {storefronts.data?.map((sf) => (
          <div key={sf.id} className="card">
            <div className="flex items-center gap-3">
              <span className="h-6 w-6 rounded-full" style={{ background: sf.theme.colors?.primary ?? '#999' }} />
              <h2 className="font-medium">{sf.name}</h2>
              <Badge>{MODELS.find((m) => m.value === sf.businessModel)?.label}</Badge>
              {!sf.isActive && <Badge tone="bad">Inactive</Badge>}
            </div>
            <p className="mt-2 text-sm text-stone-600">
              Company: {sf.company?.name} · Default MOQ {sf.defaultMoq} · Price display{' '}
              {sf.priceDisplay.replaceAll('_', ' ').toLowerCase()}
            </p>
            <p className="mt-1 text-sm text-stone-600">
              Domains: {sf.domains.map((d) => d.hostname).join(', ') || 'none'}
            </p>
          </div>
        ))}
      </div>

      {me.isSuperAdmin && (
        <form onSubmit={submit} className="card grid max-w-3xl grid-cols-2 gap-4">
          <h2 className="col-span-2 font-medium">Add a storefront</h2>
          <div>
            <label className="label" htmlFor="company">
              Company
            </label>
            <select
              id="company"
              className="input"
              required
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
            >
              <option value="">Select…</option>
              {me.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="model">
              Business model
            </label>
            <select
              id="model"
              className="input"
              value={businessModel}
              onChange={(e) => setBusinessModel(e.target.value as BusinessModel)}
            >
              {MODELS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sf-name">
              Brand name
            </label>
            <input
              id="sf-name"
              className="input"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, ''),
                );
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="slug">
              Slug
            </label>
            <input
              id="slug"
              className="input font-mono"
              required
              pattern="[a-z0-9-]+"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="domain">
              Domain
            </label>
            <input
              id="domain"
              className="input"
              placeholder="shop.example.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="moq">
                Default MOQ
              </label>
              <input
                id="moq"
                className="input"
                type="number"
                min="1"
                value={defaultMoq}
                onChange={(e) => setDefaultMoq(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="color">
                Brand colour
              </label>
              <input
                id="color"
                className="input h-10 p-1"
                type="color"
                value={primary}
                onChange={(e) => setPrimary(e.target.value)}
              />
            </div>
          </div>
          <div className="col-span-2">
            <button type="submit" className="btn" disabled={create.isPending}>
              {create.isPending ? 'Saving…' : 'Add storefront'}
            </button>
            <ErrorText error={create.error} />
          </div>
        </form>
      )}
    </>
  );
}
