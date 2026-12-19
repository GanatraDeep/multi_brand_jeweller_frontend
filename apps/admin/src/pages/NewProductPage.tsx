import type { ListingInput } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorText, PageHeader } from '../components/ui';
import { api } from '../lib/api';

interface ListingDraft {
  enabled: boolean;
  price: string;
  discountPercent: string;
  moq: string;
}

/** Creates a product: SKU is generated from the category; prices, discount and MOQ are set per storefront. */
export function NewProductPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const storefronts = useQuery({ queryKey: ['storefronts'], queryFn: api.storefronts.list });

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [imageUrls, setImageUrls] = useState('');
  const [listings, setListings] = useState<Record<string, ListingDraft>>({});

  const listing = (id: string): ListingDraft =>
    listings[id] ?? { enabled: false, price: '', discountPercent: '0', moq: '' };
  const updateListing = (id: string, patch: Partial<ListingDraft>) =>
    setListings((prev) => ({ ...prev, [id]: { ...listing(id), ...patch } }));

  const category = categories.data?.find((c) => c.id === categoryId);
  const nextSku = category
    ? `${category.skuPrefix}${String(category.nextSkuNumber).padStart(category.skuPadding, '0')}`
    : '';

  const create = useMutation({
    mutationFn: () => {
      const images = imageUrls
        .split('\n')
        .map((u) => u.trim())
        .filter(Boolean)
        .map((url) => ({ url }));
      const listingInputs: ListingInput[] = Object.entries(listings)
        .filter(([, l]) => l.enabled && l.price)
        .map(([storefrontId, l]) => ({
          storefrontId,
          price: Number(l.price),
          discountPercent: Number(l.discountPercent || 0),
          moq: l.moq ? Number(l.moq) : null,
        }));
      return api.products.create({
        name,
        description: description || undefined,
        categoryId,
        costPrice: Number(costPrice || 0),
        images,
        listings: listingInputs,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['products'] });
      void qc.invalidateQueries({ queryKey: ['categories'] });
      navigate('/products');
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <>
      <PageHeader title="New product" />
      <form onSubmit={submit} className="grid max-w-4xl gap-6">
        <div className="card grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label" htmlFor="name">
              Name
            </label>
            <input id="name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="category">
              Category {nextSku && <span className="font-normal text-stone-500">· SKU will be {nextSku}</span>}
            </label>
            <select
              id="category"
              className="input"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Select…</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.skuPrefix})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="cost">
              Purchase cost per piece (₹)
            </label>
            <input
              id="cost"
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
            />
          </div>
          <div className="col-span-2">
            <label className="label" htmlFor="description">
              Description
            </label>
            <textarea
              id="description"
              className="input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="col-span-2">
            <label className="label" htmlFor="images">
              Image URLs, one per line
            </label>
            <textarea
              id="images"
              className="input font-mono"
              rows={3}
              placeholder="https://…/ring-front.jpg"
              value={imageUrls}
              onChange={(e) => setImageUrls(e.target.value)}
            />
            <p className="mt-1 text-xs text-stone-500">Direct image upload to storage comes in the next phase.</p>
          </div>
        </div>

        <div className="card">
          <h2 className="mb-3 font-medium">Storefront pricing</h2>
          <table className="table">
            <thead>
              <tr>
                <th>List on</th>
                <th>Storefront</th>
                <th>Price (₹)</th>
                <th>Discount %</th>
                <th>MOQ</th>
              </tr>
            </thead>
            <tbody>
              {storefronts.data?.map((sf) => {
                const l = listing(sf.id);
                return (
                  <tr key={sf.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={l.enabled}
                        onChange={(e) => updateListing(sf.id, { enabled: e.target.checked })}
                      />
                    </td>
                    <td>
                      {sf.name}
                      <span className="ml-1 text-xs text-stone-500">
                        {sf.businessModel.replaceAll('_', ' ').toLowerCase()}
                      </span>
                    </td>
                    <td>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!l.enabled}
                        required={l.enabled}
                        value={l.price}
                        onChange={(e) => updateListing(sf.id, { price: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        max="100"
                        disabled={!l.enabled}
                        value={l.discountPercent}
                        onChange={(e) => updateListing(sf.id, { discountPercent: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        type="number"
                        min="1"
                        disabled={!l.enabled}
                        placeholder={String(sf.defaultMoq)}
                        value={l.moq}
                        onChange={(e) => updateListing(sf.id, { moq: e.target.value })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div>
          <button type="submit" className="btn" disabled={create.isPending}>
            {create.isPending ? 'Saving…' : 'Create product'}
          </button>
          <ErrorText error={create.error} />
        </div>
      </form>
    </>
  );
}
