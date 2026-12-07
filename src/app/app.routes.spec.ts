import { Route } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';

function flattenRoutes(list: readonly Route[]): Route[] {
  return list.flatMap((route) => [route, ...(route.children ? flattenRoutes(route.children) : [])]);
}

describe('application routes', () => {
  it('uses real paths with lazy loading, auth shell wrapper, and a not-found route', () => {
    expect(routes.some((route) => 'useHash' in route)).toBe(false);
    const all = flattenRoutes(routes);
    const login = all.find((route) => route.path === 'login');
    expect(login?.loadComponent).toBeTypeOf('function');
    const notFound = all.find((route) => route.path === '**');
    expect(notFound?.loadComponent).toBeTypeOf('function');
    const dashboard = all.find((route) => route.path === 'dashboard');
    expect(dashboard?.loadComponent).toBeTypeOf('function');
    const departments = all.find((route) => route.path === 'departments');
    expect(departments?.loadComponent).toBeTypeOf('function');
    const customerProfile = all.find((route) => route.path === 'customers/:id');
    expect(customerProfile?.loadComponent).toBeTypeOf('function');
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
      expect(all.find((route) => route.path === p)?.loadComponent).toBeTypeOf('function');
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
});
