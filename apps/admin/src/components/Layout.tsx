import { NavLink, Outlet } from 'react-router';
import { useSession } from '../lib/session';

const nav = [
  { to: '/', label: 'Dashboard' },
  { to: '/products', label: 'Products' },
  { to: '/purchases', label: 'Purchases' },
  { to: '/sales', label: 'Sales' },
  { to: '/inventory', label: 'Inventory' },
  { to: '/storefronts', label: 'Storefronts' },
];

export function Layout() {
  const { me, companyId, setCompanyId, logout } = useSession();
  return (
    <div className="flex min-h-screen">
      <aside className="w-56 shrink-0 border-r border-stone-200 bg-white p-4">
        <p className="mb-6 px-2 text-lg font-semibold">Jewellery ERP</p>
        <nav className="flex flex-col gap-1">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `rounded-md px-2 py-1.5 text-sm ${isActive ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-100'}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-stone-500">Company</span>
            <select className="input w-56" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              {me.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-3 text-sm">
            <span>
              {me.name}
              {me.isSuperAdmin && <span className="ml-1 text-stone-500">(Super admin)</span>}
            </span>
            <button type="button" className="btn-secondary" onClick={logout}>
              Log out
            </button>
          </div>
        </header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
