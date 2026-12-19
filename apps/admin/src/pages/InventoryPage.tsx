import { formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge, Empty, PageHeader } from '../components/ui';
import { api } from '../lib/api';

export function InventoryPage() {
  const [search, setSearch] = useState('');
  const [outOfStock, setOutOfStock] = useState(false);
  const stock = useQuery({
    queryKey: ['stock', search, outOfStock],
    queryFn: () => api.inventory.stock({ search, outOfStock: outOfStock || undefined, pageSize: 200 }),
  });

  return (
    <>
      <PageHeader title="Inventory" />
      {stock.data && (
        <p className="mb-4 text-sm text-stone-600">
          {stock.data.summary.totalPieces.toLocaleString('en-IN')} pieces in stock, worth{' '}
          {formatInr(stock.data.summary.totalValue)} at cost
        </p>
      )}
      <div className="card">
        <div className="mb-4 flex items-center gap-4">
          <input
            className="input max-w-sm"
            placeholder="Search by name or SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={outOfStock} onChange={(e) => setOutOfStock(e.target.checked)} />
            Out of stock only
          </label>
        </div>
        {stock.data?.items.length === 0 ? (
          <Empty>Nothing to show.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th />
                <th>SKU</th>
                <th>Product</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Cost</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {stock.data?.items.map((r) => (
                <tr key={r.variantId}>
                  <td className="w-12">
                    {r.imageUrl && <img src={r.imageUrl} alt="" className="h-10 w-10 rounded object-cover" />}
                  </td>
                  <td className="font-mono">{r.sku}</td>
                  <td>
                    {r.productName}
                    {Object.entries(r.attributes).map(([k, v]) => (
                      <span key={k} className="ml-1 text-xs text-stone-500">
                        {k}: {v}
                      </span>
                    ))}
                  </td>
                  <td>{r.category}</td>
                  <td>{r.quantity > 0 ? r.quantity : <Badge tone="bad">0</Badge>}</td>
                  <td>{formatInr(r.costPrice)}</td>
                  <td>{formatInr(r.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
