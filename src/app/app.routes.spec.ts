import { Route } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';
import { superAdminGuard } from './core/super-admin.guard';

function flattenRoutes(list: readonly Route[]): Route[] {
  return list.flatMap((route) => [route, ...(route.children ? flattenRoutes(route.children) : [])]);
}

describe('application routes', () => {
  it('uses real paths with lazy loading, auth shell wrapper, and a not-found route', () => {
    expect(routes.some((route) => 'useHash' in route)).toBe(false);
    const all = flattenRoutes(routes);
    const lazyLoads = (path: string): boolean =>
      all.some((route) => route.path === path && typeof route.loadComponent === 'function');
    expect(lazyLoads('login')).toBe(true);
    expect(lazyLoads('**')).toBe(true);
    expect(lazyLoads('dashboard')).toBe(true);
    expect(lazyLoads('departments')).toBe(true);
    expect(lazyLoads('customers/:id')).toBe(true);
    for (const p of [
      'register',
      'reset-password',
      'payment-success',
      'setup',
      'billing',
      'premium-dashboard',
      'suppliers',
      'riders',
      'reviews',
      'notifications',
      'customers',
      'reservations',
      'admin/dashboard',
      'admin/businesses',
      'admin/audit-logs',
      'admin/feedback',
      'admin/plans',
      'admin/payment-providers',
      'ads',
      'autopilot',
      'analytics',
      'analytics/branches',
      'admin/revenue',
      'admin/system-health',
      'inventory/daily-tally',
      'reports',
      'tables',
      'tabs',
    ]) {
      expect(lazyLoads(p)).toBe(true);
    }
    const shell = routes.find((route) => route.path === '' && !!route.children?.length);
    expect(shell?.loadComponent).toBeTypeOf('function');
    expect(shell?.canActivate?.length).toBeGreaterThan(0);

    const legacyApp = all.find((route) => route.path === 'app');
    expect(legacyApp?.children?.some((c) => c.path === 'tables/:id' && c.redirectTo === '/tables/:id')).toBe(true);
    expect(legacyApp?.children?.some((c) => c.path === 'billing' && c.redirectTo === '/billing')).toBe(true);
    expect(
      legacyApp?.children?.some((c) => c.path === 'tabs/detail/:id' && c.redirectTo === '/tabs/detail/:id'),
    ).toBe(true);
    expect(legacyApp?.children?.some((c) => c.path === 'pulse')).toBe(false);
  });

  it('keeps every superadmin screen behind superAdminGuard', () => {
    const all = flattenRoutes(routes);
    for (const path of [
      'admin/dashboard',
      'admin/businesses',
      'admin/payment-providers',
      'admin/system-health',
      'admin/audit-logs',
      'admin/feedback',
      'admin/revenue',
      'admin/plans',
      'autopilot',
      'ads',
    ]) {
      const route = all.find((candidate) => candidate.path === path && !!candidate.loadComponent);
      expect(route, `missing route ${path}`).toBeDefined();
      expect(route?.canActivate, `${path} is not guarded`).toContain(superAdminGuard);
    }
  });
});
