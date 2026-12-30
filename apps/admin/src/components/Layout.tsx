import { ChevronDown, ChevronRight, LogOut, Menu, PanelLeft, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { initials } from '../lib/format';
import { ErrorBoundary } from './ErrorBoundary';
import { useQuery } from '@tanstack/react-query';
import { ALL, api } from '../lib/api';
import { buildSidebar, type NavLinkNode, type NavSection, normalizeSidebar } from '../lib/nav';
import { useSession } from '../lib/session';
import { BrandMark, PRODUCT_NAME } from './Brand';
import { SidebarEditor } from './SidebarEditor';
import { BrandDot, cx } from './ui';

const COLLAPSED_KEY = 'ratnakosh.sidebar.collapsed';

function useCollapsed() {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]'));
    } catch {
      return new Set();
    }
  });
  const toggle = (id: string) =>
    setCollapsed((c) => {
      const next = new Set(c);
      if (!next.delete(id)) next.add(id);
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
      return next;
    });
  return { collapsed, toggle };
}

function PendingBadge() {
  const count = useQuery({
    queryKey: ['approvals', 'count'],
    queryFn: api.approvals.count,
    refetchInterval: 60_000,
  });
  return <Count n={count.data?.pending ?? 0} />;
}

/** Customers and order requests waiting for an answer in every private store. */
function PrivateStoresBadge() {
  const summary = useQuery({
    queryKey: ['private-stores', 'summary'],
    queryFn: api.privateStores.summary,
    refetchInterval: 60_000,
  });
  return <Count n={(summary.data ?? []).reduce((n, s) => n + (s.access ?? 0) + (s.orders ?? 0), 0)} />;
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="ml-auto rounded-full bg-gold-400 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-ink-950">
      {n > 99 ? '99+' : n}
    </span>
  );
}

function NavItemLink({ node, onNavigate, nested }: { node: NavLinkNode; onNavigate?: () => void; nested?: boolean }) {
  const Icon = node.item.icon;
  return (
    <NavLink
      to={node.item.to}
      end={node.item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cx(
          'group flex items-center gap-3 rounded-xl px-3 text-sm font-medium transition',
          nested ? 'py-2' : 'py-2.5',
          isActive ? 'bg-white/10 text-white' : 'text-ink-300 hover:bg-white/5 hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={cx(
              nested ? 'size-4' : 'size-[18px]',
              isActive ? 'text-gold-300' : 'text-ink-400 group-hover:text-ink-200',
            )}
          />
          <span className="truncate">{node.label}</span>
          {node.item.key === 'approvals' && <PendingBadge />}
          {node.item.key === 'privateStores' && <PrivateStoresBadge />}
        </>
      )}
    </NavLink>
  );
}

/** Sidebar navigation drawn from the sections; also used as the live preview in the editor. */
export function SidebarNav({ sections, onNavigate }: { sections: NavSection[]; onNavigate?: () => void }) {
  const { collapsed, toggle } = useCollapsed();
  const { pathname } = useLocation();
  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to));
  return (
    <nav className="flex flex-col gap-4">
      {sections.map((s) => {
        const closed =
          collapsed.has(s.id) &&
          !s.entries.some((e) => (e.kind === 'link' ? isActive(e.item.to) : e.links.some((l) => isActive(l.item.to))));
        return (
          <div key={s.id}>
            {s.title && (
              <button
                type="button"
                onClick={() => toggle(s.id)}
                className="mb-1 flex w-full items-center justify-between px-3 text-[10px] font-semibold tracking-[0.18em] text-ink-500 uppercase hover:text-ink-300"
              >
                {s.title}
                <ChevronDown className={cx('size-3 transition', closed && '-rotate-90')} />
              </button>
            )}
            {!closed && (
              <div className="flex flex-col gap-0.5">
                {s.entries.map((e) =>
                  e.kind === 'link' ? (
                    <NavItemLink key={e.item.key} node={e} onNavigate={onNavigate} />
                  ) : (
                    <NavGroup
                      key={e.id}
                      id={e.id}
                      title={e.title}
                      links={e.links}
                      collapsed={collapsed}
                      toggle={toggle}
                      isActive={isActive}
                      onNavigate={onNavigate}
                    />
                  ),
                )}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function NavGroup({
  id,
  title,
  links,
  collapsed,
  toggle,
  isActive,
  onNavigate,
}: {
  id: string;
  title: string;
  links: NavLinkNode[];
  collapsed: Set<string>;
  toggle: (id: string) => void;
  isActive: (to: string) => boolean;
  onNavigate?: () => void;
}) {
  const open = !collapsed.has(id) || links.some((l) => isActive(l.item.to));
  return (
    <div>
      <button
        type="button"
        onClick={() => toggle(id)}
        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink-200 transition hover:bg-white/5 hover:text-white"
      >
        <ChevronRight className={cx('size-4 text-ink-500 transition', open && 'rotate-90')} />
        <span className="truncate">{title || 'Untitled'}</span>
      </button>
      {open && (
        <div className="ml-5 flex flex-col gap-0.5 border-l border-white/10 pl-2">
          {links.map((l) => (
            <NavItemLink key={l.item.key} node={l} onNavigate={onNavigate} nested />
          ))}
        </div>
      )}
    </div>
  );
}

function Sidebar({ onNavigate, onCustomize }: { onNavigate?: () => void; onCustomize: () => void }) {
  const { me } = useSession();
  const sections = useMemo(() => buildSidebar(normalizeSidebar(me.preferences?.sidebar, me.isSuperAdmin)), [me]);
  return (
    <div className="flex h-full flex-col bg-ink-950 px-3 py-5 text-ink-300">
      <div className="mb-6 flex items-center gap-2.5 px-3">
        <BrandMark className="size-9" />
        <div>
          <p className="font-display text-lg leading-tight text-white">{PRODUCT_NAME}</p>
          <p className="text-[10px] tracking-[0.2em] text-gold-300/80 uppercase">Jewellery suite</p>
        </div>
      </div>
      <div className="sidebar-scroll -mr-2.5 -ml-1 flex-1 overflow-y-auto pr-1.5 pb-4 pl-1">
        <SidebarNav sections={sections} onNavigate={onNavigate} />
      </div>
      <div className="space-y-3 pt-3">
        <button
          type="button"
          onClick={onCustomize}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink-400 transition hover:bg-white/5 hover:text-white"
        >
          <PanelLeft className="size-4" /> Customise sidebar
        </button>
        <NavLink
          to="/profile"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl bg-white/5 p-3 transition hover:bg-white/10"
          title="My profile"
        >
          {me.avatarUrl ? (
            <img src={me.avatarUrl} alt="" className="size-9 shrink-0 rounded-full object-cover ring-1 ring-white/20" />
          ) : (
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-500/20 text-xs font-semibold text-gold-200">
              {initials(me.name)}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-white">{me.name}</span>
            <span className="block truncate text-xs text-ink-400">{me.isSuperAdmin ? 'Super admin' : me.email}</span>
          </span>
        </NavLink>
      </div>
    </div>
  );
}

/** Brand scope: "All brands" by default, or one company. */
function ScopeSwitcher() {
  const { companies, scope, setScope } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const current = companies.find((c) => c.id === scope);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2.5 rounded-xl border border-ink-200 bg-white pr-3 pl-3.5 text-sm font-medium shadow-sm transition hover:border-ink-300"
      >
        {current ? (
          <BrandDot color={current.color} />
        ) : (
          <span className="flex -space-x-1">
            {companies.slice(0, 4).map((c) => (
              <BrandDot key={c.id} color={c.color} />
            ))}
          </span>
        )}
        <span className="max-w-40 truncate">{current?.name ?? 'All brands'}</span>
        <ChevronDown className="size-4 text-ink-400" />
      </button>
      {open && (
        <div className="absolute left-0 z-40 mt-2 w-64 rounded-2xl border border-ink-200 bg-white p-1.5 shadow-pop">
          {[{ id: ALL, name: 'All brands', color: undefined }, ...companies].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setScope(c.id);
                setOpen(false);
              }}
              className={cx(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-ink-100/70',
                scope === c.id && 'bg-gold-50 font-medium text-ink-950',
              )}
            >
              {c.id === ALL ? (
                <span className="flex -space-x-1">
                  {companies.slice(0, 4).map((x) => (
                    <BrandDot key={x.id} color={x.color} />
                  ))}
                </span>
              ) : (
                <BrandDot color={c.color} />
              )}
              <span className="flex-1">{c.name}</span>
              {c.id === ALL && <span className="text-xs text-ink-400">Consolidated</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const { logout } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const location = useLocation();
  useEffect(() => setMobileOpen(false), [location.pathname]);

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <Sidebar onCustomize={() => setCustomizing(true)} />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-ink-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-72 shadow-pop">
            <Sidebar
              onNavigate={() => setMobileOpen(false)}
              onCustomize={() => {
                setMobileOpen(false);
                setCustomizing(true);
              }}
            />
            <button
              type="button"
              aria-label="Close menu"
              className="absolute top-5 -right-12 flex size-9 items-center justify-center rounded-full bg-white text-ink-900"
              onClick={() => setMobileOpen(false)}
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-200/70 bg-ivory/85 px-4 backdrop-blur-md sm:px-6 lg:px-10">
        <button
          type="button"
          className="btn-ghost size-10 px-0 lg:hidden"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <ScopeSwitcher />
        <div className="ml-auto">
          <button type="button" className="btn-ghost" onClick={logout}>
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <SidebarEditor open={customizing} onClose={() => setCustomizing(false)} />
    </div>
  );
}
