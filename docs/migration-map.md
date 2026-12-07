# Migration map

One row per route in `/reference/serveiq/apps/admin/src/app/app.routes.ts`. Verified against the route file on 2026-12-06. The "Verify" section at the bottom proves exact-once coverage.

Columns: `Screen | Old route | New route | Permission code | API endpoints (key paths) | Template layout used | Wave/group | Size | Notes`.

`Template layout used` names the Ombria page whose shell/component vocabulary the screen will reuse: `home` (KPI strip + tiles + chart), `devices` (table/list + row actions), `settings` (form sections), `security` (live feed/cards), `automations` (cards + steps), `help` (detail + tabs/accordion), `rooms` (tile grid). All new work reuses the template CSS tokens and the Phase 2 kit.

## Authenticated screens (47)

| Screen | Old route | New route | Permission code | API endpoints (key paths) | Template layout used | Wave/group | Size | Notes |
|---|---|---|---|---|---|---|---|---|
| Admin dashboard | /app/admin/dashboard | /admin/dashboard | superAdminGuard | /api/v1/admin/stats, /api/v1/admin/businesses | home | E4 | M | Super admin only. |
| Businesses (super admin) | /app/admin/businesses | /admin/businesses | superAdminGuard | /api/v1/admin/businesses*, /api/v1/admin/businesses/:id/shift-templates* | devices | E4 | M | Impersonation switches context; also shift templates. |
| Payment providers (super admin) | /app/admin/payment-providers | /admin/payment-providers | superAdminGuard | /api/v1/admin/payment-providers* | settings | A3 | S | CRUD + toggles. |
| Plans (super admin) | /app/admin/plans | /admin/plans | superAdminGuard | /api/v1/subscriptions/admin/plans*, /api/v1/subscriptions/plans | devices | A3 | M | Plan create/update/toggle. |
| System health (super admin) | /app/admin/system-health | /admin/system-health | superAdminGuard | /api/v1/admin/system/health | home | B2 | S | KPI cards + status. |
| Audit logs (super admin) | /app/admin/audit-logs | /admin/audit-logs | superAdminGuard | /api/v1/admin/audit-logs | devices | A2 | M | Pagination meta + filters; keep query params. |
| Admin feedback (super admin) | /app/admin/feedback | /admin/feedback | superAdminGuard | /api/v1/admin/feedback, /api/v1/admin/feedback/:id/status | devices | A3 | S | Do not confuse with /app/feedback widget. |
| Revenue analytics (super admin) | /app/admin/revenue | /admin/revenue | superAdminGuard | /api/v1/admin/revenue | home | B2 | M | Money display; chart.js wrapper. |
| Autopilot | /app/autopilot | /autopilot | superAdminGuard | /api/v1/ai/generate-logic, /api/v1/ai/analyze-api | automations | E4 (to confirm) | M | AI actions; long-running states. |
| Dashboard | /app/dashboard | /dashboard | view_dashboard | /api/v1/branches/dashboard/stats, /api/v1/reports/{sales,items,peak-hours,table-velocity,peak-efficiency}, /api/v1/orders/{active,pending-cash}, /api/v1/tables, /api/v1/shifts/current, /api/v1/user/waiters | home | Phase 5 | L | 30s poll; KPIs + live data + charts. |
| Waiter calls | /app/waiter-calls | /waiter-calls | managerOrOwnerGuard | /api/v1/waiter-calls*, /api/v1/tables, /api/v1/user, socket events | security | D1 | M | Realtime; processing flags; branchId query param. |
| Analytics | /app/analytics | /analytics | view_analytics | /api/v1/reports/*, /api/v1/branches | home | B1 | L | Date range + CSV export + money. |
| Tables management | /app/tables | /tables | open_table | /api/v1/tables*, /api/v1/reservations/{list,today} | rooms | C1 | M | Table create fallback businessId as branchId — reproduce + log. |
| Table detail | /app/tables/:id | /tables/:id | open_table | /api/v1/tabs*, /api/v1/orders*, /api/v1/bills*, /api/v1/menu, /api/v1/tables/:id, /api/v1/businesses/me | help | C2 | L | 947-line component; split into sub-components first. |
| Menu management | /app/menu | /menu | create_menu | /api/v1/menu*, /api/v1/menu-categories*, /api/v1/units*, /api/v1/upload, /api/v1/menu/:id/toggle | devices | C4 | L | Upload + category normalization. |
| Staff / waiters | /app/staff | /staff | view_staff | /api/v1/user/waiters*, /api/v1/user/:id*, /api/v1/upload, /api/v1/roles | devices | C5 | L | Create/reset PIN/deactivate; upload. |
| Riders | /app/riders | /riders | manage_riders | /api/v1/riders*, /api/v1/user/waiters | devices | A1 | M | CRUD + online toggle. |
| Rider payouts | /app/rider-payouts | /rider-payouts | manage_riders | /api/v1/deliveries/payouts/pending, /api/v1/deliveries/riders/:id/{ledger,payouts/pending,payout-batches,payout}, /api/v1/deliveries/payout-batches/:id/{complete,fail} | devices | C3 | M | Money; uses API_CONFIG.buildUrl directly; guard double-submit. |
| Reservations | /app/reservations | /reservations | manage_reservations | /api/v1/reservations* | devices | A2 | L | Calendar/list + walk-in + seat + reminders. |
| Customers | /app/customers | /customers | view_customers | /api/v1/customers{list,create,update} | devices | A2 | M | Pagination meta + filters must match. |
| Customer profile | /app/customers/:id | /customers/:id | view_customers | /api/v1/customers/:id, /api/v1/customers/:id/consent | help | Phase 5 | L | Tabs + timeline + consent form. |
| Delivery board | /app/delivery | /delivery | accept_delivery | /api/v1/deliveries*, /api/v1/riders/me/toggle-online, socket events | security | D1 | L | Realtime; accept/deliver/reassign. |
| Tabs list | /app/tabs | /tabs | view_tabs | /api/v1/tabs{list,open,close,void,transfer,merge} | devices | C1 | M | Open/close/transfer/merge flows. |
| Tab detail | /app/tabs/detail/:id | /tabs/detail/:id | view_tabs | /api/v1/tabs/:id*, /api/v1/orders*, /api/v1/bills* | help | C2 | L | Split before migrating. Unrouted `tab-detail-view.component` mock is dropped. |
| Departments | /app/departments | /departments | view_departments | /api/v1/departments* | devices | Phase 5 | S | Table + modal CRUD. |
| Suppliers | /app/suppliers | /suppliers | manage_suppliers | /api/v1/suppliers* | devices | A1 | M | CRUD modal. |
| Shifts | /app/shifts | /shifts | view_shifts | /api/v1/shifts*, /api/v1/shifts/templates*, /api/v1/user/waiters | devices | C5 | L | Open/close/handoff/templates; isSaving guard. |
| Inventory | /app/inventory | /inventory | view_inventory | /api/v1/menu-items*, /api/v1/inventory/{alerts,bestsellers,untracked-items} | devices | C4 | L | Restock + movements; stock from backend only. |
| Inventory audit | /app/inventory/audit | /inventory/audit | view_inventory_audit | /api/v1/inventory/audit, /api/v1/reports/stock-variance | devices | C4 | M | Audit table. |
| Inventory reconcile | /app/inventory/reconcile | /inventory/reconcile | reconcile_inventory | /api/v1/inventory/reconcile | settings | C4 | M | Must send existing idempotency UUID. |
| Daily tally | /app/inventory/daily-tally | /inventory/daily-tally | view_inventory_tally | /api/v1/reports/daily-tally | home | B2 | M | Money + CSV; also listed in C4 — owner is B2. |
| Bills | /app/bills | /bills | accept_payment | /api/v1/bills/tab/:tabId/*, /api/v1/orders/tab/:tabId, /api/v1/tabs | devices | C3 | L | Receipt + print entry points; money kobo. |
| Order queue | /app/order-queue | /order-queue | approve_orders | /api/v1/orders/{pending,active,approve,decline,bump,accept}, /api/v1/tables, /api/v1/departments, /api/v1/shifts/current, /api/v1/user/waiters, /api/v1/audit-logs, /api/v1/bills/tab/:tabId/receipt | security | D3 | L | ~2,300 lines across 3 files; split board/card/modals/actions first. |
| KDS | /app/kds | /kds | approve_orders | /api/v1/orders/{preparing,ready-for-pickup,kitchen-crew,chef-history,bump}, /api/v1/departments, /api/v1/user/waiters, socket events | security | D2 | L | Realtime + processing flags. |
| POS management | /app/pos | /pos | view_pos | /api/v1/pos/terminals*, /api/v1/moniepoint/erp/{credential,push,pushes}, /api/v1/admin/payment-providers | settings | E2 | L | Ad-hoc `(kobo / 100)` at line 342 — log as defect, route through money component. |
| Reports | /app/reports | /reports | view_reports | /api/v1/reports/{sales,items,peak-hours,table-velocity,peak-efficiency} | home | B3 | L | Five tabs; CSV exports; money. |
| Branch analytics | /app/analytics/branches | /analytics/branches | view_branch_analytics | /api/v1/reports/*, /api/v1/branches*, /api/v1/branches/business/kpis | home | B1 | L | Branch-scoped param convention — verify each call. |
| Notifications | /app/notifications | /notifications | view_notifications | /api/v1/notifications{?,/read,/read-all} | devices | A1 | M | 30s poll in shell also. |
| Billing | /app/billing | /billing | view_billing | /api/v1/subscriptions/{current,initialize,verify,cancel}, /api/v1/businesses/me | settings | E4 | M | Paystack return URL must work on path routes. |
| Settings | /app/settings | /settings | restaurant_settings | /api/v1/branches*, /api/v1/businesses/me, /api/v1/user/*, /api/v1/departments*, /api/v1/upload | settings | E1 | L | Seven sections; many `isSaving*` guards; QR + feature flags. |
| Roles | /app/roles | /roles | assign_roles | /api/v1/roles{list,permissions,my-permissions}, /api/v1/roles/:id/permissions, /api/v1/user/waiters | settings | E2 | L | Permission editor must refresh current user the same way. |
| Pulse | /app/pulse | — | view_pulse | static/mock data | home | Dropped | S | Static screen — drop per decision 8 (approval pending). |
| Premium dashboard | /app/premium-dashboard | /premium-dashboard | view_premium_dashboard | /api/v1/branches/dashboard/stats, /api/v1/shifts*, /api/v1/tabs, /api/v1/orders*, /api/v1/reports/* | home | E4 (to confirm) | L | Keep only if confirmed; otherwise drop with approval. |
| Business setup | /app/setup | /setup | view_business_setup | /api/v1/branches*, /api/v1/businesses/me, /api/v1/user/waiters, /api/v1/auth/resolve-business | automations | E3 | L | Wizard step validation. A duplicate unguarded `/setup` route exists at top level — dropped as dead code. |
| Feedback widget route | /app/feedback | /feedback (widget only) | view_feedback | /api/v1/feedback | settings | Phase 4 | S | Actually the `<app-feedback>` FAB overlay embedded in the shell; route is vestigial. Handle as shell widget, do not build a page. |
| Reviews | /app/reviews | /reviews | view_feedback | /api/v1/admin/reviews | devices | A1 | M | Uses `view_feedback`, not a super-admin guard. |
| Ads (super admin) | /app/ads | /ads | superAdminGuard | /api/v1/advertisements*, /api/v1/upload | devices | A3 | M | Image upload. |

## Public and out-of-scope routes

| Screen | Old route | New route | Scope | Notes |
|---|---|---|---|---|
| Login | /login | /login | In scope — Phase 3 | Role-based redirect + forgot-password link. |
| Register | /register | /register | In scope — E3 | Wizard. |
| Reset password | /reset-password | /reset-password | In scope — E3 | Token from query/path. |
| Payment success | /payment-success | /payment-success | In scope — E3 | Paystack verification on path route. |
| Landing | / | — | Out of scope | Relocate per public-pages-plan. |
| Privacy / Terms / Contact / Pricing / About | /privacy, /terms, /contact, /pricing, /about | — | Out of scope | 5 site pages. |
| Feature pages | /features/split-payments, /features/qr-menu, /features/pos, /features/offline-mode | — | Out of scope | 4 site pages. |
| Comparison / guide | /compare/serveiq-vs-toast, /learn/bill-splitting-guide | — | Out of scope | 2 site pages. |
| Public menu | /public/menu/:branchId | — | Out of scope | Move to `public-menu` app. |
| Tracking | /tracking/:code | — | Out of scope | Needs real paths; move to small public site. |

The brief says "14 marketing pages"; the route file contains **11** site routes (5 general + 4 feature + 2 comparison/guide). This discrepancy is an open question.

## Verify: exact-once route coverage

`app.routes.ts` contains:

- 8 super-admin screens under `/app/admin/*` plus `/app/autopilot` (9 total): all appear once above.
- 35 nested children under `/app/*`: all appear once above.
- 3 further shell children (`/app/feedback`, `/app/reviews`, `/app/ads`): all appear once above.
- 4 in-scope public routes (`/login`, `/register`, `/reset-password`, `/payment-success`): all appear once above.
- 1 top-level duplicate `/setup` route: accounted for as dead code in the Business setup row.
- 11 out-of-scope site routes + `/public/menu/:branchId` + `/tracking/:code` + `/`: all appear once above.

**Authenticated total: 47 rows** (9 + 35 + 3 = 47). The vestigial `/app/feedback` widget route is included as a row because it is a real route; the dashboard shell redirect `/app/` is not a screen. The route-file audit and the "~47 screens" claim are consistent.

Gaps surfaced: `/app/feedback` is a widget, not a page; "14 marketing pages" vs 11 routed site pages; Pulse and Premium Dashboard/Autopilot pending confirmation; duplicate `/setup` dead route.
