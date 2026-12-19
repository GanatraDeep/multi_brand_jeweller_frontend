import { formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Badge, PageHeader, paymentTone } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

export function DashboardPage() {
  const { companyId } = useSession();
  const stock = useQuery({ queryKey: ['stock', 'summary'], queryFn: () => api.inventory.stock({ pageSize: 1 }) });
  const outOfStock = useQuery({
    queryKey: ['stock', 'out'],
    queryFn: () => api.inventory.stock({ outOfStock: true, pageSize: 1 }),
  });
  const sales = useQuery({
    queryKey: ['sales', companyId, 'recent'],
    queryFn: () => api.sales.list({ pageSize: 5 }),
    enabled: !!companyId,
  });

  const tiles = [
    { label: 'Pieces in stock', value: stock.data?.summary.totalPieces.toLocaleString('en-IN') ?? '…' },
    { label: 'Inventory value (cost)', value: stock.data ? formatInr(stock.data.summary.totalValue) : '…' },
    { label: 'Out-of-stock SKUs', value: outOfStock.data?.total.toLocaleString('en-IN') ?? '…' },
  ];

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="mb-6 grid grid-cols-3 gap-4">
        {tiles.map((t) => (
          <div key={t.label} className="card">
            <p className="text-sm text-stone-500">{t.label}</p>
            <p className="mt-1 text-2xl font-semibold">{t.value}</p>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Recent sales</h2>
          <Link to="/sales" className="text-sm text-stone-600 underline">
            All sales
          </Link>
        </div>
        <table className="table">
          <tbody>
            {sales.data?.map((s) => (
              <tr key={s.id}>
                <td>{s.number}</td>
                <td>{s.customer?.name ?? 'Walk-in'}</td>
                <td>{s.storefront?.name ?? s.source}</td>
                <td>{formatInr(s.total)}</td>
                <td>
                  <Badge tone={paymentTone(s.paymentStatus)}>{s.paymentStatus}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
