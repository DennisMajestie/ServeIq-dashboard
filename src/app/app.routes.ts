import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { managerOrOwnerGuard } from './core/manager-or-owner.guard';
import { permissionGuard } from './core/permission.guard';
import { superAdminGuard } from './core/super-admin.guard';
import { GALLERY_ROUTES } from './gallery/gallery.routes';

const LEGACY_APP_PATHS: readonly string[] = [
  'admin/dashboard',
  'admin/businesses',
  'admin/payment-providers',
  'admin/plans',
  'admin/system-health',
  'admin/audit-logs',
  'admin/feedback',
  'admin/revenue',
  'autopilot',
  'dashboard',
  'waiter-calls',
  'analytics',
  'analytics/branches',
  'tables',
  'tables/:id',
  'menu',
  'staff',
  'riders',
  'rider-payouts',
  'reservations',
  'customers',
  'customers/:id',
  'delivery',
  'tabs',
  'tabs/detail/:id',
  'departments',
  'suppliers',
  'shifts',
  'inventory',
  'inventory/audit',
  'inventory/reconcile',
  'inventory/daily-tally',
  'bills',
  'order-queue',
  'kds',
  'pos',
  'reports',
  'notifications',
  'billing',
  'settings',
  'roles',
  'premium-dashboard',
  'setup',
  'reviews',
  'ads',
];

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'login',
    title: 'Sign in',
    loadComponent: () => import('./login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    title: 'Register',
    loadComponent: () =>
      import('./pages/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'reset-password',
    title: 'Reset Password',
    loadComponent: () =>
      import('./pages/reset-password/reset-password.component').then(
        (m) => m.ResetPasswordComponent,
      ),
  },
  {
    path: 'payment-success',
    title: 'Payment Success',
    loadComponent: () =>
      import('./pages/payment-success/payment-success.component').then(
        (m) => m.PaymentSuccessComponent,
      ),
  },
  ...GALLERY_ROUTES,
  {
    path: 'app',
    children: [
      { path: '', pathMatch: 'full', redirectTo: '/dashboard' },
      { path: 'feedback', redirectTo: '/dashboard' },
      ...LEGACY_APP_PATHS.map((p) => ({ path: p, redirectTo: `/${p}` })),
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard',
        canActivate: [permissionGuard('view_dashboard')],
        loadComponent: () =>
          import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'tables',
        title: 'Tables',
        canActivate: [permissionGuard('open_table')],
        loadComponent: () =>
          import('./pages/tables/tables-management.component').then(
            (m) => m.TablesManagementComponent,
          ),
      },
      {
        path: 'tables/:id',
        title: 'Table Detail',
        canActivate: [permissionGuard('open_table')],
        loadComponent: () =>
          import('./pages/table-detail/table-detail.component').then((m) => m.TableDetailComponent),
      },
      {
        path: 'tabs/detail/:id',
        title: 'Tab Detail',
        canActivate: [permissionGuard('view_tabs')],
        loadComponent: () =>
          import('./pages/tab-detail/tab-detail.component').then((m) => m.TabDetailComponent),
      },
      {
        path: 'tabs',
        title: 'Tabs',
        canActivate: [permissionGuard('view_tabs')],
        loadComponent: () =>
          import('./pages/tabs/tabs-management.component').then((m) => m.TabsManagementComponent),
      },
      {
        path: 'menu',
        title: 'Menu',
        canActivate: [permissionGuard('create_menu')],
        loadComponent: () =>
          import('./pages/menu/menu-management.component').then((m) => m.MenuManagementComponent),
      },
      {
        path: 'menu/bulk-add',
        title: 'Bulk Add Menu Items',
        canActivate: [permissionGuard('create_menu')],
        loadComponent: () =>
          import('./pages/menu/bulk/menu-bulk-add.component').then((m) => m.MenuBulkAddComponent),
      },
      {
        path: 'inventory/audit',
        title: 'Inventory Audit',
        canActivate: [permissionGuard('view_inventory')],
        loadComponent: () =>
          import('./pages/inventory/audit/audit.component').then((m) => m.AuditComponent),
      },
      {
        path: 'inventory/reconcile',
        title: 'Reconcile Stock',
        canActivate: [permissionGuard('adjust_stock')],
        loadComponent: () =>
          import('./pages/inventory/reconcile/reconcile.component').then(
            (m) => m.ReconcileComponent,
          ),
      },
      {
        path: 'reports',
        title: 'Reports',
        canActivate: [permissionGuard('view_reports')],
        loadComponent: () =>
          import('./pages/reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: 'analytics/branches',
        title: 'Branch Analytics',
        canActivate: [permissionGuard('view_branch_analytics')],
        loadComponent: () =>
          import('./pages/analytics/branch-analytics.component').then(
            (m) => m.BranchAnalyticsComponent,
          ),
      },
      {
        path: 'analytics',
        title: 'Analytics',
        canActivate: [permissionGuard('view_analytics')],
        loadComponent: () =>
          import('./pages/analytics/analytics.component').then((m) => m.AnalyticsComponent),
      },
      {
        path: 'departments',
        title: 'Departments',
        canActivate: [permissionGuard('view_departments')],
        loadComponent: () =>
          import('./pages/departments/departments.component').then((m) => m.DepartmentsComponent),
      },
      {
        path: 'suppliers',
        title: 'Suppliers',
        canActivate: [permissionGuard('manage_suppliers')],
        loadComponent: () =>
          import('./pages/suppliers/suppliers.component').then((m) => m.SuppliersComponent),
      },
      {
        path: 'riders',
        title: 'Riders',
        canActivate: [permissionGuard('manage_riders')],
        loadComponent: () =>
          import('./pages/riders/riders-management.component').then(
            (m) => m.RidersManagementComponent,
          ),
      },
      {
        path: 'roles',
        title: 'Roles',
        canActivate: [permissionGuard('assign_roles')],
        loadComponent: () => import('./pages/roles/roles.component').then((m) => m.RolesComponent),
      },
      {
        path: 'pos',
        title: 'POS Management',
        canActivate: [permissionGuard('view_pos')],
        loadComponent: () =>
          import('./pages/pos/pos-management.component').then((m) => m.PosManagementComponent),
      },
      {
        path: 'billing',
        title: 'Billing',
        canActivate: [permissionGuard('view_billing')],
        loadComponent: () =>
          import('./pages/billing/billing.component').then((m) => m.BillingComponent),
      },
      {
        path: 'premium-dashboard',
        title: 'Premium Dashboard',
        canActivate: [permissionGuard('view_premium_dashboard')],
        loadComponent: () =>
          import('./pages/premium-dashboard/premium-dashboard.component').then(
            (m) => m.PremiumDashboardComponent,
          ),
      },
      {
        path: 'settings',
        title: 'Settings',
        canActivate: [permissionGuard('restaurant_settings')],
        loadComponent: () =>
          import('./pages/settings/settings.component').then((m) => m.SettingsComponent),
      },
      {
        path: 'setup',
        title: 'Business Setup',
        canActivate: [permissionGuard('view_business_setup')],
        loadComponent: () =>
          import('./pages/business-setup/business-setup.component').then(
            (m) => m.BusinessSetupComponent,
          ),
      },
      {
        path: 'order-queue',
        title: 'Order Queue',
        canActivate: [permissionGuard('approve_orders')],
        loadComponent: () =>
          import('./pages/order-queue/order-queue.component').then((m) => m.OrderQueueComponent),
      },
      {
        path: 'kds',
        title: 'Kitchen Display',
        canActivate: [permissionGuard('approve_orders')],
        loadComponent: () => import('./pages/kds/kds.component').then((m) => m.KdsComponent),
      },
      {
        path: 'waiter-calls',
        title: 'Waiter Calls',
        canActivate: [managerOrOwnerGuard],
        loadComponent: () =>
          import('./pages/waiter-calls/waiter-calls.component').then((m) => m.WaiterCallsComponent),
      },
      {
        path: 'delivery',
        title: 'Delivery Board',
        canActivate: [permissionGuard('accept_delivery')],
        loadComponent: () =>
          import('./pages/delivery-board/delivery-board.component').then(
            (m) => m.DeliveryBoardComponent,
          ),
      },
      {
        path: 'staff',
        title: 'Staff',
        canActivate: [permissionGuard('view_staff')],
        loadComponent: () => import('./pages/staff/staff.component').then((m) => m.StaffComponent),
      },
      {
        path: 'shifts',
        title: 'Shifts',
        canActivate: [permissionGuard('view_shifts')],
        loadComponent: () =>
          import('./pages/shifts/shifts.component').then((m) => m.ShiftsComponent),
      },
      {
        path: 'rider-payouts',
        title: 'Rider Payouts',
        canActivate: [permissionGuard('manage_riders')],
        loadComponent: () =>
          import('./pages/rider-payouts/rider-payouts.component').then(
            (m) => m.RiderPayoutsComponent,
          ),
      },
      {
        path: 'bills',
        title: 'Bills',
        canActivate: [permissionGuard('accept_payment')],
        loadComponent: () => import('./pages/bills/bills.component').then((m) => m.BillsComponent),
      },
      {
        path: 'reviews',
        title: 'Reviews',
        canActivate: [permissionGuard('view_feedback')],
        loadComponent: () =>
          import('./pages/reviews/reviews.component').then((m) => m.ReviewsComponent),
      },
      {
        path: 'notifications',
        title: 'Notifications',
        canActivate: [permissionGuard('view_notifications')],
        loadComponent: () =>
          import('./pages/notifications/notifications.component').then(
            (m) => m.NotificationsComponent,
          ),
      },
      {
        path: 'inventory/daily-tally',
        title: 'Daily Tally',
        canActivate: [permissionGuard('view_inventory_tally')],
        loadComponent: () =>
          import('./pages/inventory/daily-tally.component').then((m) => m.DailyTallyComponent),
      },
      {
        path: 'inventory',
        title: 'Inventory',
        canActivate: [permissionGuard('view_inventory')],
        loadComponent: () =>
          import('./pages/inventory/inventory.component').then((m) => m.InventoryComponent),
      },
      {
        path: 'admin/dashboard',
        title: 'Platform Overview',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/dashboard/admin-dashboard.component').then(
            (m) => m.AdminDashboardComponent,
          ),
      },
      {
        path: 'admin/businesses',
        title: 'Businesses',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/businesses/businesses.component').then(
            (m) => m.BusinessesComponent,
          ),
      },
      {
        path: 'admin/users',
        title: 'Users',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/users/users.component').then((m) => m.UsersComponent),
      },
      {
        path: 'admin/payment-notifications',
        title: 'Payment Notifications',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/payment-notifications/payment-notifications.component').then(
            (m) => m.PaymentNotificationsComponent,
          ),
      },
      {
        path: 'admin/audit-logs',
        title: 'Audit Logs',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/audit-logs/audit-logs.component').then((m) => m.AuditLogsComponent),
      },
      {
        path: 'admin/feedback',
        title: 'Platform Feedback',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/feedback/admin-feedback.component').then(
            (m) => m.AdminFeedbackComponent,
          ),
      },
      {
        path: 'admin/plans',
        title: 'Subscription Plans',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/plans/plans.component').then((m) => m.PlansComponent),
      },
      {
        path: 'admin/payment-providers',
        title: 'Payment Providers',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/payment-providers/payment-providers.component').then(
            (m) => m.PaymentProvidersComponent,
          ),
      },
      {
        path: 'admin/revenue',
        title: 'Revenue & Analytics',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/revenue/revenue-analytics.component').then(
            (m) => m.RevenueAnalyticsComponent,
          ),
      },
      {
        path: 'admin/system-health',
        title: 'System Health',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/system-health/system-health.component').then(
            (m) => m.SystemHealthComponent,
          ),
      },
      {
        path: 'autopilot',
        title: 'Autopilot AI',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/autopilot/autopilot.component').then((m) => m.AutopilotComponent),
      },
      {
        path: 'ads',
        title: 'Advertisements',
        canActivate: [superAdminGuard],
        loadComponent: () => import('./pages/ads/ads.component').then((m) => m.AdsComponent),
      },
      {
        path: 'customers',
        title: 'Customers',
        canActivate: [permissionGuard('view_customers')],
        loadComponent: () =>
          import('./pages/customers/customers.component').then((m) => m.CustomersComponent),
      },
      {
        path: 'customers/:id',
        title: 'Customer Profile',
        canActivate: [permissionGuard('view_customers')],
        loadComponent: () =>
          import('./pages/customers/customer-profile.component').then(
            (m) => m.CustomerProfileComponent,
          ),
      },
      {
        path: 'reservations',
        title: 'Reservations',
        canActivate: [permissionGuard('manage_reservations')],
        loadComponent: () =>
          import('./pages/reservations/reservations.component').then(
            (m) => m.ReservationsComponent,
          ),
      },
      {
        path: '**',
        title: 'Not found',
        loadComponent: () => import('./core/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
];
