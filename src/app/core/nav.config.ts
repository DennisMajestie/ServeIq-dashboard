export type NavGroup = 'main' | 'operations' | 'supervisor' | 'rider' | 'system';

export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly path: string;
  readonly icon: string;
  readonly group: NavGroup;
  readonly tabbar: boolean;
  readonly tabbarLabel?: string;
  readonly permission?: string;
  readonly requiresDashboard?: boolean;
  readonly roles?: readonly string[];
  readonly excludeRoles?: readonly string[];
  readonly inSidebar: boolean;
  readonly migrated: boolean;
  readonly activeParentId?: string;
  readonly shortcuts?: string;
}

export interface MobileTabItem {
  readonly id: string;
  readonly label: string;
  readonly path: string | null;
  readonly icon: string;
  readonly opensDrawer?: boolean;
}

export interface NavContext {
  readonly role: string;
  readonly hasPermission: (code: string) => boolean;
}

const ICONS = {
  dashboard: 'M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-5v6h-4A1.5 1.5 0 0 1 4 19z',
  tables: 'M4 7h16v4H4zM6 11v8M18 11v8M9 11v4h6v-4',
  calendar: 'M5 5.5h14v14H5zM8 3.5v4M16 3.5v4M5 9.5h14',
  customers:
    'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 19v-1.5a3 3 0 0 0-2-2.83M15.5 5.17a3 3 0 0 1 0 5.66',
  bell: 'M6 16h12l-1.5-2.5V10a4.5 4.5 0 1 0-9 0v3.5zM10 19a2 2 0 0 0 4 0',
  menu: 'M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z',
  staff: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0',
  delivery:
    'M3 16h11V6H3zM14 9h4l3 3v4h-7zM7 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  card: 'M3.5 6.5h17v11h-17zM3.5 10h17',
  receipt: 'M6 4h12v16l-2-1.5L14 20l-2-1.5L10 20l-2-1.5L6 20zM9 9h6M9 13h4',
  chart: 'M5 19V11M10 19V6M15 19v-8M20 19v-5',
  analytics: 'M4 18 9.5 12.5 13.5 15.5 20 8M16 8h4v4',
  compare: 'M7 7h10M14 4l3 3-3 3M17 17H7M10 14l-3 3 3 3',
  layers: 'm12 4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4',
  truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7v5l3.5 2',
  box: 'M4.5 7.5 12 4l7.5 3.5v9L12 20l-7.5-3.5zM4.5 7.5 12 11l7.5-3.5M12 11v9',
  checkList: 'M9 7h11M9 12h11M9 17h11M4 7l1.5 1.5L7.5 6M4 12l1.5 1.5L7.5 11M4 17l1.5 1.5L7.5 16',
  scale: 'M12 4v16M6 20h12M5 9l7-3 7 3M5 9l-2 5h4zM19 9l-2 5h4z',
  pos: 'M5 4h14v7H5zM4 14h16v6H4zM8 17h2M12 17h4',
  star: 'm12 3.5 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9z',
  shield: 'M12 3.5 5 6.5v5.5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6.5z',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  kitchen: 'M4 6h16v12H4zM8 10h8M8 14h5',
  business: 'M4 20V6h8v14M12 10h8v10M7 9h2M7 13h2M15 13h2M15 16h2',
  heart: 'M3 12h4l2.5-5 4 10 2.5-5H21',
  feedback: 'M4 5h16v11H8l-4 4z',
  tag: 'M4 11V4h7l9 9-7 7zM8.5 8.5h.01',
  bot: 'M6 8h12v10H6zM12 4v4M9 12h.01M15 12h.01M9 15h6',
  megaphone: 'M4 11v2l11 4V7zM15 9l4-2v10l-4-2M7 14v5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
} as const;

export const NAV_ITEMS: readonly NavItem[] = [
  // Super Admin (System)
  {
    id: 'admin-dashboard',
    label: 'Platform Overview',
    tabbarLabel: 'Overview',
    path: '/admin/dashboard',
    icon: ICONS.dashboard,
    group: 'system',
    tabbar: true,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-businesses',
    label: 'Businesses',
    path: '/admin/businesses',
    icon: ICONS.business,
    group: 'system',
    tabbar: true,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-users',
    label: 'Users',
    path: '/admin/users',
    icon: ICONS.customers,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-payment-notifications',
    label: 'Payment Notifications',
    path: '/admin/payment-notifications',
    icon: ICONS.bell,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-payment-providers',
    label: 'Payment Providers',
    path: '/admin/payment-providers',
    icon: ICONS.card,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-system-health',
    label: 'System Health',
    path: '/admin/system-health',
    icon: ICONS.heart,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-audit-logs',
    label: 'Audit Logs',
    tabbarLabel: 'Audit',
    path: '/admin/audit-logs',
    icon: ICONS.receipt,
    group: 'system',
    tabbar: true,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-feedback',
    label: 'Feedback',
    path: '/admin/feedback',
    icon: ICONS.feedback,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-revenue',
    label: 'Revenue & Analytics',
    tabbarLabel: 'Revenue',
    path: '/admin/revenue',
    icon: ICONS.analytics,
    group: 'system',
    tabbar: true,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'admin-plans',
    label: 'Subscription Plans',
    path: '/admin/plans',
    icon: ICONS.tag,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'autopilot',
    label: 'Autopilot AI',
    path: '/autopilot',
    icon: ICONS.bot,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'ads',
    label: 'Ads',
    path: '/ads',
    icon: ICONS.megaphone,
    group: 'system',
    tabbar: false,
    roles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },

  // Rider
  {
    id: 'delivery',
    label: 'Delivery Board',
    tabbarLabel: 'Deliveries',
    path: '/delivery',
    icon: ICONS.delivery,
    group: 'rider',
    tabbar: true,
    roles: ['rider'],
    inSidebar: true,
    migrated: true,
  },

  // Main / Workspace (requires view_dashboard && role !== super_admin)
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: ICONS.dashboard,
    group: 'main',
    tabbar: true,
    permission: 'view_dashboard',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
    shortcuts: 'D',
  },
  {
    id: 'tables',
    label: 'Tables',
    path: '/tables',
    icon: ICONS.tables,
    group: 'main',
    tabbar: true,
    permission: 'open_table',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'reservations',
    label: 'Reservations',
    path: '/reservations',
    icon: ICONS.calendar,
    group: 'main',
    tabbar: false,
    permission: 'manage_reservations',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'customers',
    label: 'Customers',
    path: '/customers',
    icon: ICONS.customers,
    group: 'main',
    tabbar: false,
    permission: 'view_customers',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'waiter-calls',
    label: 'Waiter Calls',
    path: '/waiter-calls',
    icon: ICONS.bell,
    group: 'main',
    tabbar: false,
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'menu',
    label: 'Menu',
    path: '/menu',
    icon: ICONS.menu,
    group: 'main',
    tabbar: false,
    permission: 'create_menu',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'staff',
    label: 'Staff',
    path: '/staff',
    icon: ICONS.staff,
    group: 'main',
    tabbar: true,
    permission: 'view_staff',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'riders',
    label: 'Riders',
    path: '/riders',
    icon: ICONS.delivery,
    group: 'main',
    tabbar: false,
    permission: 'manage_riders',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'rider-payouts',
    label: 'Rider Payouts',
    path: '/rider-payouts',
    icon: ICONS.card,
    group: 'main',
    tabbar: false,
    permission: 'manage_riders',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },

  // Operations (requires view_dashboard && role !== super_admin)
  {
    id: 'bills',
    label: 'Bills',
    path: '/bills',
    icon: ICONS.receipt,
    group: 'operations',
    tabbar: true,
    permission: 'accept_payment',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'reports',
    label: 'Reports',
    path: '/reports',
    icon: ICONS.chart,
    group: 'operations',
    tabbar: true,
    permission: 'view_reports',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'branch-analytics',
    label: 'Branch Analytics',
    path: '/analytics/branches',
    icon: ICONS.compare,
    group: 'operations',
    tabbar: false,
    permission: 'view_branch_analytics',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    path: '/analytics',
    icon: ICONS.analytics,
    group: 'operations',
    tabbar: false,
    permission: 'view_analytics',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'departments',
    label: 'Departments',
    path: '/departments',
    icon: ICONS.layers,
    group: 'operations',
    tabbar: false,
    permission: 'view_departments',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'suppliers',
    label: 'Suppliers',
    path: '/suppliers',
    icon: ICONS.truck,
    group: 'operations',
    tabbar: false,
    permission: 'manage_suppliers',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'shifts',
    label: 'Shifts',
    path: '/shifts',
    icon: ICONS.clock,
    group: 'operations',
    tabbar: false,
    permission: 'view_shifts',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'inventory',
    label: 'Inventory',
    path: '/inventory',
    icon: ICONS.box,
    group: 'operations',
    tabbar: false,
    permission: 'view_inventory',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'inventory-audit',
    label: 'Stock check',
    path: '/inventory/audit',
    icon: ICONS.checkList,
    group: 'operations',
    tabbar: false,
    permission: 'view_inventory',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'inventory-reconcile',
    label: 'Count stock',
    path: '/inventory/reconcile',
    icon: ICONS.scale,
    group: 'operations',
    tabbar: false,
    permission: 'adjust_stock',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'daily-tally',
    label: 'Daily stock count',
    path: '/inventory/daily-tally',
    icon: ICONS.receipt,
    group: 'operations',
    tabbar: false,
    permission: 'view_inventory_tally',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'pos',
    label: 'Payments and card machines',
    path: '/pos',
    icon: ICONS.pos,
    group: 'operations',
    tabbar: false,
    permission: 'view_pos',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'billing',
    label: 'Billing',
    path: '/billing',
    icon: ICONS.card,
    group: 'operations',
    tabbar: false,
    permission: 'view_billing',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'reviews',
    label: 'Reviews',
    path: '/reviews',
    icon: ICONS.star,
    group: 'operations',
    tabbar: false,
    permission: 'view_feedback',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'roles',
    label: 'Roles',
    path: '/roles',
    icon: ICONS.shield,
    group: 'operations',
    tabbar: false,
    permission: 'assign_roles',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/settings',
    icon: ICONS.settings,
    group: 'operations',
    tabbar: false,
    permission: 'restaurant_settings',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },

  // Supervisor (requires view_dashboard && approve_orders && role !== super_admin)
  {
    id: 'order-queue',
    label: 'Order queue',
    tabbarLabel: 'Orders',
    path: '/order-queue',
    icon: ICONS.checkList,
    group: 'supervisor',
    tabbar: true,
    permission: 'approve_orders',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },
  {
    id: 'kds',
    label: 'Kitchen Display',
    path: '/kds',
    icon: ICONS.kitchen,
    group: 'supervisor',
    tabbar: false,
    permission: 'approve_orders',
    requiresDashboard: true,
    excludeRoles: ['super_admin'],
    inSidebar: true,
    migrated: true,
  },

  {
    id: 'notifications',
    label: 'Notifications',
    path: '/notifications',
    icon: ICONS.bell,
    group: 'operations',
    tabbar: false,
    permission: 'view_notifications',
    inSidebar: true,
    migrated: true,
  },

  // Non-sidebar routed pages (resolved for header title, active sidebar item, and finder)
  {
    id: 'table-detail',
    label: 'Table Detail',
    path: '/tables/:id',
    icon: ICONS.tables,
    group: 'main',
    tabbar: false,
    permission: 'open_table',
    excludeRoles: ['super_admin'],
    inSidebar: false,
    activeParentId: 'tables',
    migrated: true,
  },
  {
    id: 'customer-profile',
    label: 'Customer Profile',
    path: '/customers/:id',
    icon: ICONS.customers,
    group: 'main',
    tabbar: false,
    permission: 'view_customers',
    excludeRoles: ['super_admin'],
    inSidebar: false,
    activeParentId: 'customers',
    migrated: true,
  },
  {
    id: 'tabs',
    label: 'Tabs',
    path: '/tabs',
    icon: ICONS.receipt,
    group: 'operations',
    tabbar: false,
    permission: 'view_tabs',
    excludeRoles: ['super_admin'],
    inSidebar: false,
    migrated: true,
  },
  {
    id: 'tab-detail',
    label: 'Tab Detail',
    path: '/tabs/detail/:id',
    icon: ICONS.receipt,
    group: 'operations',
    tabbar: false,
    permission: 'view_tabs',
    excludeRoles: ['super_admin'],
    inSidebar: false,
    activeParentId: 'tabs',
    migrated: true,
  },
  {
    id: 'setup',
    label: 'Business Setup',
    path: '/setup',
    icon: ICONS.settings,
    group: 'operations',
    tabbar: false,
    permission: 'view_business_setup',
    excludeRoles: ['super_admin'],
    inSidebar: false,
    migrated: true,
  },
  {
    id: 'premium-dashboard',
    label: 'Premium Dashboard',
    path: '/premium-dashboard',
    icon: ICONS.dashboard,
    group: 'main',
    tabbar: false,
    permission: 'view_premium_dashboard',
    excludeRoles: ['super_admin'],
    inSidebar: false,
    migrated: true,
  },
];

export const NAV_GROUPS: readonly { readonly id: NavGroup; readonly label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'rider', label: 'Rider' },
  { id: 'main', label: 'Workspace' },
  { id: 'operations', label: 'Operations' },
  { id: 'supervisor', label: 'Supervisor' },
] as const;

export function canAccessNavItem(item: NavItem, ctx: NavContext): boolean {
  const role = ctx.role.toLowerCase();
  if (item.roles && !item.roles.includes(role)) return false;
  if (item.excludeRoles && item.excludeRoles.includes(role)) return false;
  if (item.requiresDashboard && !ctx.hasPermission('view_dashboard')) return false;
  if (item.permission && !ctx.hasPermission(item.permission)) return false;
  return true;
}

export function getNavItemsForContext(
  ctx: NavContext,
  options: { readonly includeUnmigrated?: boolean; readonly sidebarOnly?: boolean } = {},
): readonly NavItem[] {
  const { includeUnmigrated = false, sidebarOnly = false } = options;
  return NAV_ITEMS.filter((item) => {
    if (!includeUnmigrated && !item.migrated) return false;
    if (sidebarOnly && !item.inSidebar) return false;
    return canAccessNavItem(item, ctx);
  });
}

export function getMobileTabsForContext(
  ctx: NavContext,
  options: { readonly includeUnmigrated?: boolean } = {},
): readonly MobileTabItem[] {
  const { includeUnmigrated = false } = options;
  const role = ctx.role.toLowerCase();
  const byId = new Map(NAV_ITEMS.map((item) => [item.id, item]));
  const moreTab: MobileTabItem = {
    id: 'more',
    label: 'More',
    path: null,
    icon: ICONS.more,
    opensDrawer: true,
  };

  const toTab = (id: string, fallbackAllowed = false): MobileTabItem | null => {
    const item = byId.get(id);
    if (!item) return null;
    if (!includeUnmigrated && !item.migrated) return null;
    if (!fallbackAllowed && !canAccessNavItem(item, ctx)) return null;
    return {
      id: item.id,
      label: item.tabbarLabel ?? item.label,
      path: item.path,
      icon: item.icon,
    };
  };

  if (role === 'super_admin') {
    const tabs = ['admin-dashboard', 'admin-businesses', 'admin-revenue', 'admin-audit-logs']
      .map((id) => toTab(id))
      .filter((t): t is MobileTabItem => t !== null);
    return [...tabs, moreTab];
  }

  if (role === 'rider') {
    const delivery = toTab('delivery');
    return delivery ? [delivery, moreTab] : [moreTab];
  }

  const tabs: MobileTabItem[] = [];
  const push = (id: string, fallbackAllowed = false) => {
    const tab = toTab(id, fallbackAllowed);
    if (tab) tabs.push(tab);
  };

  if (ctx.hasPermission('view_dashboard')) push('dashboard');
  if (ctx.hasPermission('approve_orders')) push('order-queue');
  else if (ctx.hasPermission('open_table')) push('tables');
  if (ctx.hasPermission('view_reports')) push('reports');
  if (ctx.hasPermission('view_staff')) push('staff');
  if (tabs.length < 4) push('bills', true);

  return [...tabs.slice(0, 4), moreTab];
}

function matchPattern(pattern: string, path: string): boolean {
  const pParts = pattern.split('/').filter(Boolean);
  const uParts = path.split('/').filter(Boolean);
  if (pParts.length !== uParts.length) return false;
  return pParts.every((seg, i) => seg.startsWith(':') || seg === uParts[i]);
}

export function navItemForPath(url: string): NavItem | undefined {
  const path = url.split('?')[0];
  const exact = NAV_ITEMS.find((item) => item.path === path);
  if (exact) return exact;

  const paramMatch = NAV_ITEMS.find(
    (item) => item.path.includes(':') && matchPattern(item.path, path),
  );
  if (paramMatch) return paramMatch;

  return [...NAV_ITEMS]
    .filter((item) => !item.path.includes(':'))
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) => path.startsWith(`${item.path}/`));
}
