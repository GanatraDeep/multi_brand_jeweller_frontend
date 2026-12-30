import type { SidebarLayout, SidebarRow } from '@jeweller/api';
import {
  BarChart3,
  BookOpen,
  Boxes,
  CalendarCheck,
  FileCog,
  ClipboardList,
  DatabaseBackup,
  Contact,
  FileText,
  IndianRupee,
  Gem,
  LayoutDashboard,
  Lock,
  Mail,
  type LucideIcon,
  Megaphone,
  Plug,
  ScanBarcode,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tags,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';

export interface NavItem {
  key: string;
  to: string;
  label: string;
  icon: LucideIcon;
  superOnly?: boolean;
}

/** Every page the sidebar can link to. New pages added here appear at the end of a saved layout. */
export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'reports', to: '/reports', label: 'Reports', icon: BarChart3 },
  { key: 'accounting', to: '/accounting', label: 'Accounting', icon: BookOpen },
  { key: 'orders', to: '/orders', label: 'Orders', icon: ShoppingBag },
  { key: 'invoices', to: '/invoices', label: 'Invoices', icon: FileText },
  { key: 'shipping', to: '/shipping', label: 'Shipping stickers', icon: Truck },
  { key: 'customers', to: '/customers', label: 'Customers', icon: Contact },
  { key: 'affiliates', to: '/affiliates', label: 'Affiliates', icon: Megaphone },
  { key: 'privateStores', to: '/private-stores', label: 'Private stores', icon: Lock },
  { key: 'carts', to: '/carts', label: 'Carts', icon: ShoppingCart },
  { key: 'products', to: '/products', label: 'Products', icon: Gem },
  { key: 'inventory', to: '/inventory', label: 'Inventory', icon: Boxes },
  { key: 'purchases', to: '/purchases', label: 'Purchases', icon: ClipboardList },
  { key: 'labels', to: '/labels', label: 'Barcode labels', icon: ScanBarcode },
  { key: 'categories', to: '/categories', label: 'Categories', icon: Tags },
  { key: 'storefronts', to: '/storefronts', label: 'Storefronts', icon: Store },
  { key: 'team', to: '/team', label: 'Team', icon: Users, superOnly: true },
  { key: 'approvals', to: '/approvals', label: 'Approvals', icon: ShieldCheck },
  { key: 'attendance', to: '/attendance', label: 'Attendance', icon: CalendarCheck },
  { key: 'payroll', to: '/payroll', label: 'Payroll', icon: Wallet },
  { key: 'pricing', to: '/settings/pricing', label: 'Pricing and labels', icon: IndianRupee, superOnly: true },
  { key: 'mail', to: '/settings/email', label: 'Email', icon: Mail, superOnly: true },
  { key: 'integrations', to: '/settings/integrations', label: 'WhatsApp & APIs', icon: Plug, superOnly: true },
  { key: 'invoiceTemplates', to: '/invoice-templates', label: 'Invoice templates', icon: FileCog, superOnly: true },
  { key: 'backup', to: '/settings/backup', label: 'Backup & restore', icon: DatabaseBackup, superOnly: true },
];

export const NAV_BY_KEY = new Map(NAV_ITEMS.map((n) => [n.key, n]));

const link = (key: string): SidebarRow => ({ t: 'l', key });

export const DEFAULT_SIDEBAR: SidebarLayout = {
  rows: [
    { t: 'h', id: 'overview', title: 'Overview' },
    link('dashboard'),
    link('reports'),
    link('accounting'),
    { t: 'h', id: 'sell', title: 'Sell' },
    link('orders'),
    link('invoices'),
    link('shipping'),
    link('customers'),
    link('affiliates'),
    link('privateStores'),
    link('carts'),
    { t: 'h', id: 'stock', title: 'Catalogue & stock' },
    link('products'),
    link('inventory'),
    link('purchases'),
    link('labels'),
    link('categories'),
    { t: 'h', id: 'setup', title: 'Setup' },
    link('storefronts'),
    link('team'),
    link('pricing'),
    link('invoiceTemplates'),
    link('mail'),
    link('integrations'),
    link('backup'),
    link('attendance'),
    link('payroll'),
    link('approvals'),
  ],
  hidden: [],
};

/**
 * Cleans a saved layout for this user: drops links they can't open or that no longer exist and duplicates,
 * and appends pages the layout doesn't mention yet so new features are never lost.
 */
export function normalizeSidebar(layout: SidebarLayout | undefined, isSuperAdmin: boolean): SidebarLayout {
  const base = layout ?? DEFAULT_SIDEBAR;
  const allowed = (key: string) => {
    const item = NAV_BY_KEY.get(key);
    return !!item && (!item.superOnly || isSuperAdmin);
  };
  const hidden = [...new Set(base.hidden)].filter(allowed);
  const seen = new Set<string>();
  const rows: SidebarRow[] = [];
  for (const r of base.rows) {
    if (r.t !== 'l') rows.push(r);
    else if (allowed(r.key) && !seen.has(r.key)) {
      seen.add(r.key);
      rows.push(r);
    }
  }
  for (const n of NAV_ITEMS) if (allowed(n.key) && !seen.has(n.key)) rows.push(link(n.key));
  return { rows, hidden };
}

export type NavLinkNode = { kind: 'link'; item: NavItem; label: string };
export type NavGroupNode = { kind: 'group'; id: string; title: string; links: NavLinkNode[] };
export interface NavSection {
  id: string;
  title: string;
  entries: (NavLinkNode | NavGroupNode)[];
}

/** Turns the flat rows into sections, each holding links and sub-heading groups. Empty headings are kept out. */
export function buildSidebar(layout: SidebarLayout): NavSection[] {
  const hidden = new Set(layout.hidden);
  const sections: NavSection[] = [];
  let section: NavSection | null = null;
  let group: NavGroupNode | null = null;
  const current = () => {
    if (!section) {
      section = { id: '_top', title: '', entries: [] };
      sections.push(section);
    }
    return section;
  };
  for (const r of layout.rows) {
    if (r.t === 'h') {
      section = { id: r.id, title: r.title, entries: [] };
      sections.push(section);
      group = null;
    } else if (r.t === 's') {
      group = { kind: 'group', id: r.id, title: r.title, links: [] };
      current().entries.push(group);
    } else {
      const item = NAV_BY_KEY.get(r.key);
      if (!item || hidden.has(r.key)) continue;
      const node: NavLinkNode = { kind: 'link', item, label: r.label?.trim() || item.label };
      if (r.sub && group) group.links.push(node);
      else {
        group = null;
        current().entries.push(node);
      }
    }
  }
  return sections
    .map((s) => ({ ...s, entries: s.entries.filter((e) => e.kind === 'link' || e.links.length) }))
    .filter((s) => s.entries.length);
}

export const newId = () => Math.random().toString(36).slice(2, 10);
