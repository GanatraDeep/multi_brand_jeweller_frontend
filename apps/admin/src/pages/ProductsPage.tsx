import { formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, Empty, PageHeader } from '../components/ui';
import { api } from '../lib/api';

export function ProductsPage() {
  const [search, setSearch] = useState('');
  const products = useQuery({ queryKey: ['products', search], queryFn: () => api.products.list({ search }) });

  return (
    <>
      <PageHeader
        title="Products"
        actions={
          <Link to="/products/new" className="btn">
            New product
          </Link>
        }
      />
      <div className="card">
        <input
          className="input mb-4 max-w-sm"
          placeholder="Search by name or SKU"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {products.data?.items.length === 0 ? (
          <Empty>No products yet.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th />
                <th>SKU</th>
                <th>Name</th>
                <th>Category</th>
                <th>Cost</th>
                <th>Stock</th>
                <th>Listed on</th>
              </tr>
            </thead>
            <tbody>
              {products.data?.items.map((p) => (
                <tr key={p.id}>
                  <td className="w-12">
                    {p.images[0] && <img src={p.images[0].url} alt="" className="h-10 w-10 rounded object-cover" />}
                  </td>
                  <td className="font-mono">{p.sku}</td>
                  <td>{p.name}</td>
                  <td>{p.category.name}</td>
                  <td>{formatInr(p.costPrice)}</td>
                  <td>{p.stockQuantity > 0 ? p.stockQuantity : <Badge tone="bad">Out of stock</Badge>}</td>
                  <td className="space-x-1">
                    {p.storefronts.map((l) => (
                      <Badge key={l.storefrontId}>
                        {l.storefront.name} {formatInr(l.price)}
                      </Badge>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
