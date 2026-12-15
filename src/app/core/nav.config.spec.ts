import { describe, expect, it } from 'vitest';
import {
  NAV_ITEMS,
  NavContext,
  getMobileTabsForContext,
  getNavItemsForContext,
  navItemForPath,
} from './nav.config';

const ctxFor = (role: string, permissions: readonly string[] = []): NavContext => ({
  role,
  hasPermission: (code) =>
    role === 'owner' || role === 'super_admin' ? true : permissions.includes(code),
});

describe('navigation config', () => {
  it('resolves active items from real URL paths including nested and dynamic segments', () => {
    expect(navItemForPath('/dashboard')?.id).toBe('dashboard');
    expect(navItemForPath('/dashboard/detail')?.id).toBe('dashboard');
    expect(navItemForPath('/analytics/branches')?.id).toBe('branch-analytics');
    expect(navItemForPath('/analytics')?.id).toBe('analytics');
    expect(navItemForPath('/inventory/audit')?.id).toBe('inventory-audit');
    expect(navItemForPath('/inventory/daily-tally')?.id).toBe('daily-tally');
    expect(navItemForPath('/tables/tbl-42')?.id).toBe('table-detail');
    expect(navItemForPath('/tables/tbl-42')?.activeParentId).toBe('tables');
    expect(navItemForPath('/customers/cust-9')?.id).toBe('customer-profile');
    expect(navItemForPath('/tabs/detail/tab-1')?.id).toBe('tab-detail');
    expect(navItemForPath('/setup')?.id).toBe('setup');
    expect(navItemForPath('/unknown')).toBeUndefined();
  });

  it('keeps every navigation item on a real path with a label and icon', () => {
    for (const item of NAV_ITEMS) {
      expect(item.path.startsWith('/')).toBe(true);
      expect(item.label.length).toBeGreaterThan(0);
      expect(item.icon.length).toBeGreaterThan(0);
    }
  });

  it('marks all nav items migrated once migration completes and filters sidebar by role', () => {
    const ownerAll = getNavItemsForContext(ctxFor('owner'), {
      includeUnmigrated: true,
      sidebarOnly: true,
    });
    const ownerMigrated = getNavItemsForContext(ctxFor('owner'), {
      sidebarOnly: true,
    });
    expect(ownerMigrated.length).toBe(ownerAll.length);
    expect(NAV_ITEMS.every((i) => i.migrated)).toBe(true);
    expect(ownerMigrated.map((i) => i.id)).toEqual([
      'dashboard',
      'tables',
      'reservations',
      'customers',
      'waiter-calls',
      'menu',
      'staff',
      'riders',
      'rider-payouts',
      'bills',
      'reports',
      'branch-analytics',
      'analytics',
      'departments',
      'suppliers',
      'shifts',
      'staff-awards',
      'inventory',
      'inventory-audit',
      'inventory-reconcile',
      'daily-tally',
      'pos',
      'billing',
      'reviews',
      'roles',
      'settings',
      'order-queue',
      'kds',
      'notifications',
    ]);
  });

  it('matches old shell role and permission visibility rules', () => {
    const superAdminIds = getNavItemsForContext(ctxFor('super_admin'), {
      includeUnmigrated: true,
      sidebarOnly: true,
    }).map((i) => i.id);
    expect(superAdminIds).toContain('admin-dashboard');
    expect(superAdminIds).toContain('admin-businesses');
    expect(superAdminIds).toContain('autopilot');
    expect(superAdminIds).toContain('ads');
    expect(superAdminIds).not.toContain('dashboard');
    expect(superAdminIds).not.toContain('settings');
    expect(superAdminIds).not.toContain('billing');
    expect(superAdminIds).not.toContain('reviews');

    const riderIds = getNavItemsForContext(ctxFor('rider'), {
      includeUnmigrated: true,
      sidebarOnly: true,
    }).map((i) => i.id);
    expect(riderIds).toEqual(['delivery']);

    const supervisorIds = getNavItemsForContext(
      ctxFor('supervisor', ['view_dashboard', 'approve_orders', 'open_table']),
      { includeUnmigrated: true, sidebarOnly: true },
    ).map((i) => i.id);
    expect(supervisorIds).toEqual(['dashboard', 'tables', 'waiter-calls', 'order-queue', 'kds']);

    // Without view_dashboard, workspace/operations/supervisor sections are hidden (parity with old shell)
    const waiterNoDashboard = getNavItemsForContext(ctxFor('waiter', ['open_table']), {
      includeUnmigrated: true,
      sidebarOnly: true,
    });
    expect(waiterNoDashboard).toEqual([]);
  });

  it('builds role- and permission-aware mobile tabs filtered by migrated flag', () => {
    const ownerMigratedTabs = getMobileTabsForContext(ctxFor('owner'));
    expect(ownerMigratedTabs.map((t) => t.id)).toEqual([
      'dashboard',
      'order-queue',
      'reports',
      'staff',
      'more',
    ]);

    const superAdminFullTabs = getMobileTabsForContext(ctxFor('super_admin'), {
      includeUnmigrated: true,
    });
    expect(superAdminFullTabs.map((t) => t.id)).toEqual([
      'admin-dashboard',
      'admin-businesses',
      'admin-revenue',
      'admin-audit-logs',
      'more',
    ]);

    const riderFullTabs = getMobileTabsForContext(ctxFor('rider'), { includeUnmigrated: true });
    expect(riderFullTabs.map((t) => t.id)).toEqual(['delivery', 'more']);

    const managerFullTabs = getMobileTabsForContext(
      ctxFor('manager', ['view_dashboard', 'open_table', 'view_staff']),
      { includeUnmigrated: true },
    );
    expect(managerFullTabs.map((t) => t.id)).toEqual([
      'dashboard',
      'tables',
      'staff',
      'bills',
      'more',
    ]);
  });

  it('guards Audit and Reconcile with the backend permission codes (#39, #40)', () => {
    expect(navItemForPath('/inventory/audit')?.permission).toBe('view_inventory');
    expect(navItemForPath('/inventory/reconcile')?.permission).toBe('adjust_stock');
  });
});
