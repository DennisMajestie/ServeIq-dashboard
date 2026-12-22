# Migration status and parity checklist

Standing document. Update after every module and every phase. One parity row per page.

Legend — Status: `Pending` | `In progress` | `Done` | `Dropped (approved?)` | `Blocked`.
Verification columns: `Yes` | `No` | `n/a` | blank (not yet checked).

## Route convention

Old routes are the paths in `/reference/serveiq/apps/admin/src/app/app.routes.ts` (all authenticated screens are children of the `/app` shell). Proposed new routes use real path routing without the `/app` shell prefix, per confirmed decision 2. Whether to keep 301/302 aliases for old `/app/*` bookmarks is an open question in `/docs/phase-0-context.md`.

## Parity checklist

| Page or feature | Old route | New route | Roles verified | Money display verified | Branch scoping verified | Errors surfaced | Double-submit guarded | Status |
|---|---|---|---|---|---|---|---|---|
| Admin dashboard | /app/admin/dashboard | /admin/dashboard | Yes (`superAdminGuard` + nav) | n/a | n/a | Logged (`getStats`/`listBusinesses` swallowed) | n/a | Done |
| Businesses (super admin) | /app/admin/businesses | /admin/businesses | Yes (`superAdminGuard` + nav) | n/a | n/a | Logged (loads & mutations swallowed / dead `err.error.message`) | Yes (template save; toggle/extend/impersonate/delete logged) | Done |
| Payment providers (super admin) | /app/admin/payment-providers | /admin/payment-providers | Yes | n/a | n/a | Yes (mutations; load logged) | Yes (create/edit; toggle/delete logged) | Done |
| Plans (super admin) | /app/admin/plans | /admin/plans | Yes | Yes | n/a | Yes (mutations; load logged) | Yes (create/edit; toggle/delete logged) | Done |
| System health (super admin) | /app/admin/system-health | /admin/system-health | Yes | n/a | n/a | Yes | n/a | Done |
| Audit logs (super admin) | /app/admin/audit-logs | /admin/audit-logs | Yes | n/a | n/a | Logged (swallowed in old) | n/a | Done |
| Admin feedback (super admin) | /app/admin/feedback | /admin/feedback | Yes | n/a | n/a | Yes (status; load logged) | Logged (missing in old) | Done |
| Revenue analytics (super admin) | /app/admin/revenue | /admin/revenue | Yes | Yes | n/a | Yes (stats; revenue logged) | n/a | Done |
| Autopilot | /app/autopilot | /autopilot | Yes (`superAdminGuard` + nav) | n/a | n/a | Yes (inline fallback error strings preserved) | Yes (`aiLoading`) | Done |
| Dashboard | /app/dashboard | /dashboard | Yes | Yes | Yes | Yes | n/a | Done |
| Waiter calls | /app/waiter-calls | /waiter-calls | Yes (managerOrOwnerGuard) | n/a | Yes (all loads unscoped logged) | Logged (swallowed in old) | Yes (busyId on mutations) | Done |
| Analytics | /app/analytics | /analytics | Yes | Yes | Yes (unscoped logged) | Logged (swallowed in old) | n/a | Done |
| Tables management | /app/tables | /tables | Yes | n/a | Yes (businessId fallback & unscoped logged) | Yes (mutations; load logged) | Yes (create/edit; status/delete logged) | Done |
| Table detail | /app/tables/:id | /tables/:id | Yes (open_table; merge_tables for Merge) | Yes (app-money; client totals logged) | Yes (all loads unscoped logged) | Yes (mutations; load logged) | Yes (add-items only; missing guards logged) | Done |
| Menu management | /app/menu | /menu | Yes (create_menu) | Yes (app-money; old ₦/100 logged) | Yes (all loads unscoped logged) | Yes (create; category/unit errors logged) | Yes (create only; others logged) | Done |
| Staff / waiters | /app/staff | /staff | Yes (view_staff + per-action codes) | n/a | Yes (unscoped + branchId fallback logged) | Yes (create/delete; others logged) | Yes (create/edit; PIN/status/delete logged) | Done |
| Riders | /app/riders | /riders | Yes | n/a | Yes | Yes (mutations; load logged) | Yes (create/edit) | Done |
| Rider payouts | /app/rider-payouts | /rider-payouts | Yes (manage_riders) | Yes (app-money; old ₦/100 logged) | Yes (pending list unscoped logged) | Yes (process; load/complete logged) | Yes (process only; complete logged) | Done |
| Reservations | /app/reservations | /reservations | Yes | n/a | Yes | Yes (load/mutations; branches logged) | Yes (walkin/cancel; status actions logged) | Done |
| Customers | /app/customers | /customers | Yes | Yes | Yes | Yes (load/register; branches logged) | Yes (register) | Done |
| Customer profile | /app/customers/:id | /customers/:id | Yes | Yes | Yes | Yes | Yes (consent) | Done |
| Delivery board | /app/delivery | /delivery | Yes (accept_delivery, rider role) | Yes (app-money; old ₦/100 logged) | Yes (available() unscoped logged) | Yes (mutations; load logged) | Yes (accept/deliver; toggle logged) | Done |
| Tabs list | /app/tabs | /tabs | Yes | Yes | Yes (unscoped logged) | Yes | n/a | Done |
| Tab detail | /app/tabs/detail/:id | /tabs/detail/:id | Yes (view_tabs; merge_tables for Merge) | Yes (app-money; discount/₦ defects logged) | Yes (all loads unscoped logged) | Yes (mutations; load logged) | Yes (add-items only; missing guards logged) | Done |
| Departments | /app/departments | /departments | Yes | n/a | Yes | Yes | Yes (create/edit) | Done |
| Suppliers | /app/suppliers | /suppliers | Yes | n/a | Yes | Yes | Yes (create/edit) | Done |
| Shifts | /app/shifts | /shifts | Yes (view_shifts; no per-action gating) | Yes (app-money; ₦ labels logged) | Yes (current unscoped; all calls unscoped logged) | Yes (mutations; load + message loss logged) | Yes (open/close/template save; delete logged) | Done |
| Inventory | /app/inventory | /inventory | Yes (view_inventory) | Yes (app-money; old ₦ labels logged) | Yes (all loads unscoped logged) | Yes (form/mutations; suppliers logged) | Yes (create/edit only; others logged) | Done |
| Inventory audit | /app/inventory/audit | /inventory/audit | Yes (view_inventory, #39) | n/a | Yes (unscoped logged) | Logged (swallowed in old) | n/a | Done |
| Inventory reconcile | /app/inventory/reconcile | /inventory/reconcile | Yes (reconcile_inventory) | n/a | Yes (unscoped logged) | Yes (submit; load logged) | Yes (submit) | Done |
| Daily tally | /app/inventory/daily-tally | /inventory/daily-tally | Yes | Yes | Yes (unscoped logged) | Logged (swallowed in old) | n/a | Done |
| Bills | /app/bills | /bills | Yes (accept_payment) | Yes (app-money; client estimate logged) | Yes (all loads unscoped logged) | Logged (swallowed in old) | n/a | Done |
| Order queue | /app/order-queue | /order-queue | Yes (approve_orders) | Yes (app-money; old formatKobo wrapper logged) | Yes (all loads unscoped logged) | Logged (swallowed in old; cash actions toast) | Yes (group/cash guards; pickup partial) | Done |
| KDS | /app/kds | /kds | Yes (approve_orders) | n/a | Yes (loads unscoped; flags/socket branch-scoped logged) | Logged (swallowed in old) | Logged (missing on all mutations) | Done |
| POS management | /app/pos | /pos | Yes (view_pos) | n/a (push history unreachable in old) | Yes (branch-scoped settings; terminal calls unscoped logged) | Yes (mutations; loads logged) | Logged (missing on terminal save/delete) | Done |
| Reports | /app/reports | /reports | Yes | Yes | Yes (mixed branchId parity logged) | Logged (swallowed in old) | n/a | Done |
| Branch analytics | /app/analytics/branches | /analytics/branches | Yes | Yes | Yes (unscoped calls logged) | Logged (swallowed in old) | n/a | Done |
| Notifications | /app/notifications | /notifications | Yes | n/a | Yes | Logged (swallowed in old) | Yes (confirm) | Done |
| Billing | /app/billing | /billing | Yes (`view_billing`) | Yes (`app-money`; old `/ 100` logged) | n/a (business-scoped) | Yes (generic toast; `getBusiness` logged) | Yes (plan/retry `isProcessing`; `cancel` logged) | Done |
| Settings | /app/settings | /settings | Yes (restaurant_settings) | Yes (editable kobo fields preserved; no display money) | Yes (branch-scoped flag/delivery/reservation calls logged) | Yes (toasts; load/save defects logged) | Partial (most saves guarded; verify/delete/reset logged) | Done |
| Roles | /app/roles | /roles | Yes (assign_roles; Owner locked) | n/a | n/a | Yes (save; loads logged) | Yes (isSaving flag) | Done |
| Pulse | /app/pulse | — | | | | | | Dropped — confirmed decision 8 |
| Premium dashboard | /app/premium-dashboard | /premium-dashboard | Yes (`view_premium_dashboard`) | Yes (`app-money`; old `₦` + `/ 100` logged) | Yes (all 5 calls unscoped logged) | Logged (all 5 calls swallow via `catchError`) | n/a | Done |
| Business setup | /app/setup | /setup | Yes (`view_business_setup`; duplicate unguarded `/setup` dropped) | n/a | Yes (`branchId` persisted on branch create & synced) | Yes (mutations; init loads logged) | Yes (`savingBusiness`/`savingBranch`/`invitingStaff`) | Done |
| Feedback (view_feedback) | /app/feedback | Shell widget (`<app-feedback-widget>`) | Yes | n/a | n/a | Yes | Yes | Done (widget) |
| Reviews | /app/reviews | /reviews | Yes | n/a | Yes | Logged (swallowed in old) | n/a | Done |
| Ads (super admin) | /app/ads | /ads | Yes | n/a | n/a | Yes (load/mutations) | Yes (create/edit; delete logged) | Done |
| Login | /login | /login | n/a (public; redirects by role) | n/a | n/a | Yes (`toast` + CDK `LoginAlertComponent`) | Yes (`isLoading`) | Done |
| Register | /register | /register | n/a (public) | n/a | n/a | Yes | Yes (`isLoading`) | Done |
| Reset password | /reset-password | /reset-password | n/a (public) | n/a | n/a | Yes | Yes (`isLoading`) | Done |
| Payment success | /payment-success | /payment-success | n/a (public) | n/a | n/a | Logged (`err.error.message` dead for `ApiError`) | n/a | Done |

## Superadmin cutover sign-off (2026-12-17)

Decision: superadmin runs in ombria only, with the Ombria design verbatim. The old-design console at `/app/admin/*`, `/app/ads` and `/app/autopilot` in `/reference` is untouched (read-only) and is decommissioned at Phase 11d per AGENTS.md rule 4. No backend or API-contract changes.

| Old admin route | Ombria route | Behaviour checked | Roles / design | Status |
|---|---|---|---|---|
| /app/admin/dashboard | /admin/dashboard | Platform KPIs, deployments list, static telemetry/Autopilot card, 4.5 s activity stream | `superAdminGuard`; Ombria kit | Done |
| /app/admin/businesses | /admin/businesses | List, filters, save, toggle, subscription extend, impersonate, Templates (shift templates dialog `businesses.component.ts:188`) | `superAdminGuard`; Ombria kit | Done |
| /app/admin/payment-providers | /admin/payment-providers | List, create/edit, toggle, delete, webhook secrets | `superAdminGuard`; Ombria kit | Done |
| /app/admin/system-health | /admin/system-health | Health panels, resource telemetry | `superAdminGuard`; Ombria kit | Done |
| /app/admin/audit-logs | /admin/audit-logs | Filters, pagination, event detail | `superAdminGuard`; Ombria kit | Done |
| /app/admin/feedback | /admin/feedback | List, filters, status change, detail dialog | `superAdminGuard`; Ombria kit | Done |
| /app/admin/revenue | /admin/revenue | Revenue stats and chart, date range | `superAdminGuard`; Ombria kit + `app-money` | Done |
| /app/admin/plans | /admin/plans | Plan CRUD, features, prices via `app-money` | `superAdminGuard`; Ombria kit | Done |
| /app/autopilot | /autopilot | Generate logic chat, analyze manifest, `aiLoading` guard | `superAdminGuard`; Ombria kit | Done |
| /app/ads | /ads | Ad list, single or bulk multi-image upload (one universal card per image), create/edit, Active checkbox in edit dialog, delete | `superAdminGuard`; Ombria kit | Done |

Landing-page cards (2026-12-22): the Angular landing (`apps/admin/src/app/landing/landing-flyer.component.ts` in `serveIQ`) now renders all active universal ads as a 5s rotating carousel with dots on desktop and mobile, via the additive public endpoint `GET /api/v1/public/ads` (no branch ID required). Universal ads uploaded on `/ads` feed both the landing carousel and the public-menu status page. The old "Landing page branch / Copy branch ID" panel is intentionally not migrated — no branch config is needed. Shell "Back to Admin" now reloads the profile via `/auth/me` so the super-admin nav restores without a manual refresh.

Design conformance: all ten screens import only `src/app/ui/*`, style with Ombria CSS tokens, use inline SVG icons and Angular CDK dialogs. No SweetAlert2 or Angular Material in `src`. Only hardcoded colour found is `#22c55e` in `business-shift-templates-dialog.component.ts:268,294`, which is a status-data colour, not theme styling.

Cutover wiring verified: `shell.component.ts:115-116` sends `super_admin` to `/admin/dashboard`; `permission.service.ts:33` and `shell.component.ts:192` normalise `superadmin`/`super_admin`; `nav.config.ts:72-181` exposes the `system` group; the subscription banner hides for super admins (`subscription-banner.component.ts:115`); the impersonation "Back to Admin" banner is in `shell.component.html:40-46`. Route guard coverage is asserted in `app.routes.spec.ts` and `core/super-admin.guard.spec.ts`; shell behaviour is covered by `shell.component.spec.ts:226`.

Cutover steps owned by the user in the editable `feat/angular-landing` repo (cannot be done here because `/reference` is read-only): point the landing Login/Register links at the new dashboard URL, and add Vercel rewrites from old `/app/admin/*`, `/app/ads` and `/app/autopilot` paths to their Ombria equivalents. Keep the old routes available until this sign-off is accepted.

## Phase log

| Phase | Date | Branch | Build | Lint | Tests | Signed off |
|---|---|---|---|---|---|---|
| 0 | 2026-12-06 | — | n/a | n/a | n/a | No |
| 1 | 2026-12-06 | phase-1-hardening (not created — Git unavailable) | Pass, 325.25 kB, no warnings | Pass | Pass, 5/5 | No |
| 2 | 2026-12-06 | phase-2-ui-kit (not created — Git unavailable) | Pass, 326.00 kB, no warnings, no gallery chunk | Pass | Pass, 22/22 | No |
| 3 | 2026-12-06 | phase-3-foundation (not created — Git unavailable) | Pass, 424.50 kB, no warnings | Pass | Pass, 27/27 | No |
| 4 | 2026-12-06 | phase-4-shell (not created — Git unavailable) | Pass, 420.32 kB, no warnings | Pass | Pass, 41/41 | No |
| 5 | 2026-12-06 | phase-5-pilot (not created — Git unavailable) | Pass, 420.23 kB, no warnings | Pass | Pass, 55/55 | No |
| 6 (A1) | 2026-12-06 | phase-6-wave-a1 (not created — Git unavailable) | Pass, 421.41 kB, no warnings | Pass | Pass, 63/63 | No |
| 6 (A2) | 2026-12-06 | phase-6-wave-a2 (not created — Git unavailable) | Pass, 423.39 kB, no warnings | Pass | Pass, 71/71 | No |
| 6 (A3) | 2026-12-06 | phase-6-wave-a3 (not created — Git unavailable) | Pass, 424.13 kB, no warnings | Pass | Pass, 79/79 | No |
| 7 (B1) | 2026-12-06 | phase-7-wave-b1 (not created — Git unavailable) | Pass, 424.42 kB, no warnings | Pass | Pass, 83/83 | No |
| 7 (B2) | 2026-12-06 | phase-7-wave-b2 (not created — Git unavailable) | Pass, 425.15 kB, no warnings | Pass | Pass, 89/89 | No |
| 7 (B3) | 2026-12-06 | phase-7-wave-b3 (not created — Git unavailable) | Pass, 425.29 kB, no warnings | Pass | Pass, 91/91 | No |
| 8 (C1) | 2026-12-06 | phase-8-wave-c1 (not created — Git unavailable) | Pass, 425.57 kB, no warnings | Pass | Pass, 95/95 | 2026-12-06 |
| 8 (C2) | 2026-12-06 | phase-8-wave-c2 (not created — Git unavailable) | Pass, 428.19 kB, no warnings | Pass | Pass, 107/107 | 2026-12-06 |
| 8 (C3) | 2026-12-06 | phase-8-wave-c3 (not created — Git unavailable) | Pass, 428.58 kB, no warnings | Pass | Pass, 116/116 | 2026-12-06 |
| 8 (C4) | 2026-12-06 | phase-8-wave-c4 (not created — Git unavailable) | Pass, 428.82 kB, no warnings | Pass | Pass, 128/128 | 2026-12-06 |
| 8 (C5) | 2026-12-06 | phase-8-wave-c5 (not created — Git unavailable) | Pass, 429.27 kB, no warnings | Pass | Pass, 136/136 | 2026-12-07 |
| 9 (D1) | 2026-12-07 | phase-9-wave-d1 (not created — Git unavailable) | Pass, 429.77 kB, no warnings | Pass | Pass, 143/143 | 2026-12-07 |
| 9 (D2) | 2026-12-07 | phase-9-wave-d2 (not created — Git unavailable) | Pass, 429.93 kB, no warnings | Pass | Pass, 147/147 | 2026-12-07 |
| 9 (D3) | 2026-12-07 | phase-9-wave-d3 (not created — Git unavailable) | Pass, 430.10 kB, no warnings | Pass | Pass, 152/152 | 2026-12-07 |
| 10 (E1) | 2026-12-07 | phase-10-wave-e1 (not created — Git unavailable) | Pass, 431.94 kB, no warnings | Pass | Pass, 155/155 | 2026-12-07 |
| 10 (E2) | 2026-12-07 | phase-10-wave-e2 (not created — Git unavailable) | Pass, 432.27 kB, no warnings | Pass | Pass, 161/161 | 2026-12-17 (full parity sign-off) |
| 10 (E3) | 2026-12-07 | phase-10-wave-e3 (not created — Git unavailable) | Pass, 439.96 kB, no warnings | Pass | Pass, 171/171 | 2026-12-17 (full parity sign-off) |
| 10 (E4) | 2026-12-07 | phase-10-wave-e4 (not created — Git unavailable) | Pass, 456.01 kB, no warnings | Pass | Pass, 181/181 | 2026-12-17 (full parity sign-off) |
| 11a (parity audit) | 2026-12-07 | — (uncommitted working tree) | Pass, 457.12 kB, no warnings | Pass | Pass, 183/183 | 2026-12-07 (merged to main) |
| 11b (defect hardening) | 2026-12-07 | main @ 31eb4f9 (baseline; Git initialised after the fixes, so no per-fix commits) | Pass, 459.38 kB, no warnings | Pass | Pass, 231/231 | 2026-12-07 (merged to main) |
| 11b (#30) | 2026-12-07 | phase-11b-defect-30 | Pass, 459.38 kB, no warnings | Pass | Pass, 233/233 | 2026-12-07 (merged to main) |
| 11b (high defects) | 2026-12-07 | phase-11b-high-defects | Pass, 459.38 kB, no warnings | Pass | Pass, 295/295 | 2026-12-07 (merged to main) |
| 11b (follow-ups) | 2026-12-07 | phase-11b-followups | Pass, 459.38 kB, no warnings | Pass | Pass, 299/299 | 2026-12-07 (merged to main) |
| 11b (operations defects) | 2026-12-10 | phase-11b-ops-defects | Pass, 459.35 kB, no warnings | Pass | Pass, 313/313 | No |
| 11b (remaining defects) | 2026-12-10 | phase-11b-ops-defects | Pass, 459.35 kB, no warnings | Pass | Pass, 366/366 | No |
| Merge of origin/main (UI passes, 1419e73, b5fcfbc, 224d240) | 2026-12-10 | merge-remote-main | Pass, 465.05 kB, no warnings | Pass | Pass, 374/374 | No |
| 11c (superadmin cutover) | 2026-12-17 | uncommitted working tree | Pass, 472.91 kB, no warnings | Pass | Pass, 434/434 | 2026-12-17 (superadmin section above) |

## Phase 1 summary

- Removed all 10 smart-home page folders, their stylesheets, photos and mock data; removed `ombria:*` storage keys and smart-home copy from `index.html` and the CSS header.
- Archived the camera wall and clip list markup and styles to `/archive/template-components/` (they were markup inside the security page, not standalone components).
- Replaced hash routing with path routing; all routes lazy-loaded; added a not-found route and real-path deep-link verification.
- Replaced the root click dispatcher and DOM-as-state with signal-based shell components: `shell/shell.component.ts`, `sidebar.component.ts`, `header.component.ts`, `mobile-tabbar.component.ts`, plus typed `core/nav.config.ts`. Removed `page.service.ts`, `motion.service.ts` and their DOM mutation.
- Added ESLint + angular-eslint, Prettier scripts, Vitest via `@angular/build:unit-test`, a localStorage test polyfill and smoke tests for shell, theme, navigation config and routing. Bundle budgets retained; build is under the 500 kB warning threshold.
- Added focus trapping and focus restoration to the command palette, account menu and shortcuts dialog; corrected popover `aria-expanded`/`aria-haspopup`; removed the duplicate live region.
- `/dashboard` is an empty shell landing view used only as scaffolding for the shell; it is not a migrated page and contains no mock data. Phase 4/5 replaces it with the real screen.

## Phase 2 kit inventory

| Group | Components | Notes |
|---|---|---|
| 2a Primitives | `UiIconComponent`, `UiButtonComponent`, `UiBadgeComponent`, `UiEmptyStateComponent`, `UiSkeletonComponent`, `UiTabsComponent`, `UiStepperComponent` | Inline SVG set; routed tabs with sliding indicator; all inputs documented and unit-tested. |
| 2b Data | `UiTableComponent`, `UiPaginationComponent`, `ToastService` | Table has sorting, loading, empty/error, row actions and mobile card layout. Pagination accepts backend `meta` (`page`/`per_page`/`total`/`total_pages`, with camel aliases). Toast service with undo replaces SweetAlert2. |
| 2c Overlays/forms | `UiDialogComponent`, `UiConfirmDialogComponent`, `UiBottomSheetComponent`, `UiFormFieldComponent`, `UiInputComponent`, `UiSelectComponent`, `UiTextareaComponent`, `UiCheckboxComponent`, `UiSwitchComponent`, `UiDateComponent`, `UiDateRangeComponent`, `UiFileUploadComponent` | Angular CDK dialogs with focus trap/return; form fields carry `aria-invalid`, `role="alert"` messages and native keyboard support. No Material, no SweetAlert2, no hardcoded colours. |

Dev-only gallery at `/gallery` (file-replaced with empty routes in production, so no gallery chunk ships). Verified rendering of all 18 components in dark/light themes at 390/768/1280 px.

## Phase 3 foundation notes

- Single shared package at `packages/shared/src` (models + data-access), one alias `@ombria/shared`. Sweetalert2 imports, dead guards, `API_CONFIG.baseUrl`, icon-font gate and SweetAlert config were left behind.
- Carried over `BaseApiService`, `AuthService`, class-based `AuthInterceptor` (registered via `HTTP_INTERCEPTORS`), `ApiError` handling, all domain API services, `authGuard`, `superAdminGuard`, `managerOrOwnerGuard`, `permissionGuard`, `PermissionService`, `CurrencyContextService`, `ChunkErrorHandler` and the offline/realtime services.
- Environments: local / staging / production files; backend URL only in environment config. Production and staging replace the environment file; both exclude the gallery routes.
- Money component (`app-money`) wraps `CurrencyContextService.formatKobo()` and returns `—` for null/NaN. Permission directive and Login screen added, with CDK dialogs replacing SweetAlert2.
- 402 redirect now targets `/billing` (new route convention) rather than `/app/billing`.
- Real-backend checks on 2026-12-06: login for owner succeeded, `/auth/me` returned role `owner` and 74 permissions; protected endpoints returned 402; logout returned success; refresh with the access token returned 401; refresh with the real cookie token succeeded; impersonation with an owner token returned 403 (no super-admin credentials). Four defects/dependencies logged in `defect-register.md`.

## Phase 4 shell notes

- Extended `src/app/core/nav.config.ts` with all 45 active authenticated routes (including super admin, rider, workspace, operations, supervisor, and non-sidebar detail routes), role/permission rules matching `AdminShellComponent`, and `migrated` flags so unmigrated screens stay hidden from sidebar, mobile tab bar, and command palette until migrated. Dead `/app/moniepoint-erp` nav link (no route in old `app.routes.ts`) and dropped `/app/pulse` were excluded.
- Built `SidebarComponent` (sectioned + mobile drawer) and `MobileTabbarComponent` filtered by role, permissions, and `migrated` flag.
- Built `BranchContextService` and header branch switcher persisting `activeBranchId`, `branchId`, and `branchName` in `localStorage` identically to the old app.
- Built `HeaderComponent` with debounced (300 ms) client-side search across tables, tabs, and staff via `ShellSearchService`, notifications bell with 30 s polling (`NotificationsApiService`), user profile/account menu (`OverlaysComponent`), theme toggle, and CDK-confirmed logout.
- Wired `FinderComponent` (command palette) to both filtered migrated pages and the shared `ShellSearchService` entity search.
- Added `SubscriptionBannerComponent` (all 5 subscription states, hidden for `super_admin`, links to `/billing`), impersonation banner with "Back to Admin", and `FeedbackWidgetComponent` using Angular CDK dialog (`DialogService`) + `FeedbackService` (`POST /api/v1/feedback`).
- Moved `ShellComponent` to wrap authenticated routes under `authGuard` in `src/app/app.routes.ts` (keeping `<app-toasts />` in `App`), preventing unauthenticated shell API polling on `/login`.
- Fixed a circular barrel import inside `packages/shared/src` (`data-access` importing `@ombria/shared` instead of relative `models`) that triggered `Class extends value undefined` in Vitest chunk splitting.

## Phase 5 review (pilot slice)

- **Kit components used:** `UiButtonComponent`, `UiIconComponent`, `UiBadgeComponent`, `UiEmptyStateComponent`, `UiSkeletonComponent`, `UiTableComponent`, `UiTabsComponent`, `UiDialogComponent`, `DialogService`, `UiFormFieldComponent`, `UiInputComponent`, `UiCheckboxComponent`, `ToastService`, `MoneyComponent`, plus new `UiChartComponent` (`chart.js` themed from CSS tokens) and `UiTimelineComponent`.
- **Kit changes made during Phase 5:**
  - `UiTableComponent` needed multi-action row support (`actions` / `rowActionItem`) for CRUD screens (`Edit` + `Delete` in Departments) and typed `badge` / `money` cell rendering (`kind: 'badge' | 'money'`, `badgeTone`) so status pills and kobo amounts render through `UiBadgeComponent` and `MoneyComponent` without custom table markup.
  - `UiTabsComponent` needed non-routed local tab support (`active` two-way model when `item.path` is omitted) so detail views like Customer Profile can switch sections without inventing extra sub-routes.
  - `UiButtonComponent` uses `<app-ui-button host[role="button"]>` without an inner native `<button type="submit">`, so form dialogs (`FeedbackDialogComponent`, `DepartmentDialogComponent`, `CustomerProfileComponent`) must bind `(click)` on the primary `UiButtonComponent` in addition to `(submit)` on `<form>`.
- **Missing capabilities needed by upcoming Waves A–E:**
  - **CSV export helper** for Wave A/B analytics and reports (`Analytics`, `Branch Analytics`, `Daily Tally`, `Reports`).
  - **Filter/search toolbar pattern** (search input + status/date-range/select filters) above `UiTableComponent` for Wave A/C (`Customers`, `Audit Logs`, `Reviews`, `Reservations`, `Tabs`, `Inventory`).
  - **Drawer / side-sheet variant** or wide modal preset (`DialogService` wide panel class) for complex detail/edit forms (`Order Queue`, `Table Detail`, `Settings`).
  - **QR code / print wrapper** for `Settings` and `Bills` in Waves C/E.

## Phase 8 (C2) notes

- Both detail screens were split before migration: Table Detail into page/header/order-list/summary/add-items-dialog/edit-dialog/choice-dialog/bill-dialog; Tab Detail into page/header/orders-table/summary/actions-bar/add-items-dialog/choice-dialog/close-dialog.
- Added real paths `/tables/:id` and `/tabs/detail/:id` with `open_table` and `view_tabs` guards; marked both nav config entries `migrated: true`.
- All money display goes through `<app-money>`; old hardcoded `₦` and inline `/100` in the Tab Detail add-items modal were replaced by the shared component and logged.
- Behaviour preserved exactly, including the permanent Tab Detail skeleton, the "Open New Tab" dead end, client-computed VAT/service charge, the undiscounted grand total, missing double-submit guards, unscoped loads and swallowed load errors. Five new defects logged (#28–#32).
- Kit components used: `UiButtonComponent`, `UiIconComponent`, `UiBadgeComponent`, `UiEmptyStateComponent`, `UiSkeletonComponent`, `UiDialogComponent`, `UiFormFieldComponent`, `UiInputComponent`, `UiSelectComponent`, `MoneyComponent`, `DialogService`, `ToastService`. No kit changes were needed.

## Phase 8 (C3) notes

- Bills is a read-only list: five unscoped `forkJoin` loaders, per-tab receipt lookup, client-side estimate when no bill exists, client filters/sort, and a CDK receipt dialog with copy and WhatsApp share. No `billsApi.generate()` call, no pagination, no CSV/export and no print (matching the old routed screen).
- Rider Payouts uses a card grid plus CDK dialogs for detail, provider selection, batch completion and the result. Added only a thin `completePayoutBatch(id, { providerBatchId })` wrapper in the shared `RidersApiService`, using the existing endpoint constant — no new API shape.
- Both screens route money through `<app-money>`; the old hardcoded `₦`/`/100` in Rider Payouts was replaced and logged. Missing double-submit guard on Mark Completed, unscoped pending list, swallowed load errors and the synthetic zeroed-rider refresh are preserved and logged (#33–#36).
- Added `/bills` (`accept_payment`) and `/rider-payouts` (`manage_riders`) lazy routes; both nav entries are now `migrated: true`. Updated nav config expectations for the new sidebar/mobile items.

## Phase 8 (C4) notes

- Added lazy routes `/menu` (`create_menu`), `/inventory` (`view_inventory`), `/inventory/audit` (`view_inventory_audit`, now `view_inventory` per #39) and `/inventory/reconcile` (`reconcile_inventory`, now `adjust_stock` per #40); all four nav entries are `migrated: true`.
- Menu: CDK item and prompt dialogs replace SweetAlert2; category/unit creation, image preview, CSV import, availability toggle and deletion keep their old workflows and guard gaps. All money via `<app-money>`; the old 0-decimal `₦` display is logged.
- Inventory: CDK dialogs for create/edit, restock, movements and start-tracking; supplier errors and missing restock/delete/tracking guards preserved; naira→kobo conversion retained on submit and display routed through `<app-money>`.
- Audit has no filters (matching old) and Reconcile keeps its per-instance `reconciliation_id` in the request body with a disabled submit button. Defects #37–#40 logged.
- No shared data-access changes were needed; no new UI kit components were added beyond dialogs built from existing kit pieces.

## Phase 8 (C5) notes

- Added lazy routes `/staff` (`view_staff`) and `/shifts` (`view_shifts`); both nav entries are `migrated: true` and the nav/mobile-tab expectations were updated.
- Staff uses `*appPermission` for create/edit/reset/delete exactly as the old screen, with CDK dialogs for create/edit and PIN display. Hardcoded `1234` PIN, `branchId || businessId` fallback, silent upload failures, missing PIN/status/delete guards and static mock panels are preserved and logged (#41–#42).
- Shifts includes template quick-open, manual open, scheduled start, current shift, close with variance confirmation, history filters, report dialog and template CRUD. All money via `<app-money>`; the old `₦` labels and the broken `openedAt` scheduled filter are preserved/logged (#43–#44).
- No shared API methods were missing; no new kit component was added beyond composed CDK dialogs.

## Phase 9 (D1) notes

- Added lazy routes `/waiter-calls` (`managerOrOwnerGuard`) and `/delivery` (`accept_delivery`); both nav entries are `migrated: true` and the nav expectations were updated.
- Waiter Calls reuses the existing `RealtimeSocketService` with all seven call events, keeps the 10 s poll, `busyId` guards, reassign picker and swallowed errors. Listeners are removed on destroy but the shared socket is not disconnected (matching old behaviour, logged as #45).
- Delivery Board keeps the 10 s poll, `rider_online` localStorage seed, accept/deliver guards and status labels; all money is rendered through `<app-money>`; the old `₦`/`/100` display and client-computed earnings are logged (#46).
- No API or kit additions were needed; Swal is replaced by `ToastService` throughout.

## Phase 9 (D2) notes

- Added lazy route `/kds` with `approve_orders` and set the KDS nav entry to `migrated: true`; nav expectations were updated.
- Preserved KDS behaviour: unscoped preparing/ready/crew loads with a 15 s poll, branch-scoped feature flag, `subscribe:orders` socket room with three order events and throttled beep, station grouping, single/bulk accept with a CDK prep-time dialog (5/10/15/25 min or 1–120 custom), single/bulk bump, 12-item served cache, countdown ticks, mute persistence and the display-only `kds_enabled` banner.
- SweetAlert2 prompt and DOM querying were replaced by a signal-based CDK dialog; all errors and missing double-submit guards remain unchanged and are logged (#47–#48).
- No shared or kit changes were needed; no money is displayed on this screen.

## Phase 9 (D3) notes

- The 804-line old page was split before migration into a board (`order-queue.component.ts`), a reusable order card, approve/decline/timeline CDK dialogs and an `OrderQueueActionsService` holding all mutation state and sequential processing.
- Added lazy route `/order-queue` with `approve_orders` and set the nav entry to `migrated: true`; nav/sidebar/mobile expectations were updated.
- Preserved four tabs with 15 s polling, 1 s countdown tick, stats, floor map, shift snapshot, activity feed, per-group sequential approve/decline/deliver with progress and the no-op Retry button, parallel pickup, cash confirm/remove and self-service "Let it go".
- All money goes through `<app-money>`; SweetAlert2/DOM dialogs were replaced by signal-based CDK dialogs. Swallowed errors, unscoped loads, missing guards and partial pickup behaviour are logged (#49–#50).
- No shared API methods were missing; no new kit components were added.

## Phase 10 (E1) notes

- Added lazy route `/settings` with `restaurant_settings` and set the nav entry to `migrated: true`; nav/sidebar expectations were updated.
- The 853-line old page was split into a shell with seven local tabs, a shared `SettingsFormService`, seven section components (Branch Setup, Delivery, Reservations, Branding, Staff, Security, Verification) and CDK dialogs for branches, staff creation, PIN results and QR display.
- Preserved the branch key semantics, KDS feature flag and default department, naira↔kobo conversions, country/currency/timezone linkage, stacking guards, card clamps and missing guards on verification/delete/reset/deactivate. Swal is replaced throughout by CDK dialogs and `ToastService`.
- QR images now use the existing backend `generateQrCode()` endpoint instead of porting the ~35-file local encoder; this deviation and the other original defects are logged (#51–#52). No shared API changes were needed.

## Phase 10 (E2) notes

- Added lazy routes `/roles` (`assign_roles`) and `/pos` (`view_pos`); both nav entries are `migrated: true` and nav expectations were updated.
- Roles uses a category-grouped checkbox matrix with immutable signal updates, an Owner lock and a save that sends permission ids through the existing API. There is no role create/delete UI, matching the old screen.
- POS uses three tabs for terminals, payment/webhooks and takeaway policy, with a CDK terminal dialog, snake_case payloads, branch-scoped settings, provider readiness and the coupled save of both settings sections. The Moniepoint ERP section stays unreachable as in the old UI, but its credential/push loads still fire.
- All errors and missing in-flight guards are preserved and logged (#53–#54); no shared or kit changes were needed.

## Phase 10 (E3) notes

- Added lazy public routes `/register`, `/reset-password` and `/payment-success`, plus authenticated lazy route `/setup` (`permissionGuard('view_business_setup')`), and set `setup` `migrated: true` in `nav.config.ts`. The duplicate unguarded top-level `/setup` route stays dropped as dead code.
- **Business Setup** (`/setup`): 4-step wizard (`UiStepperComponent`) hydrating `business.country` accurately, deduplicating currency options for `UiSelectComponent`, showing validation warnings on empty branch/staff submits, syncing `BranchContextService` on branch creation, and keeping `savingBusiness`/`savingBranch`/`invitingStaff` guards.
- **Register** (`/register`): 2-step onboarding wizard with form submit support, password show/hide toggle, CDK View Demo dialog (`RegisterDemoDialogComponent` via `DialogService`), auto-login redirect to `/setup`, 409/400/generic error messaging, and `isLoading` guard.
- **Reset Password** (`/reset-password`): reactive `queryParamMap` token subscription, length >= 8 and match validation, `isLoading` / `!token()` guard, and `/login` redirect.
- **Payment Success** (`/payment-success`): verifies Paystack `reference` / `trxref` / `sessionStorage['serveiq_subscription_ref']` only when present, fixed the 10,000 ms interval bug to 1,000 ms for the 10 s countdown to `/dashboard`, and kept the legacy `err?.error?.message` error lookup.
- Existing defects across all four screens are logged (#55–#58); no shared or kit changes were needed, and no money is displayed on these screens.

## Phase 10 (E4) notes

- Added lazy authenticated routes `/billing` (`permissionGuard('view_billing')`), `/premium-dashboard` (`permissionGuard('view_premium_dashboard')`), `/admin/dashboard` (`superAdminGuard`), `/admin/businesses` (`superAdminGuard`) and `/autopilot` (`superAdminGuard`); set `migrated: true` on all five `nav.config.ts` entries (100% of `NAV_ITEMS` are now `migrated: true`) and verified the earlier `Login` parity row (`Done`).
- **Billing** (`/billing`): preserves current subscription card, overdue renewal alert, Paystack `callbackUrl` (`${origin}/payment-success`) + `serveiq_subscription_ref` handoff, NGN Pro/Enterprise fallback plans, `<app-money>` plan pricing using `business()?.currency || 'NGN'`, CDK `DialogService.confirm()` for cancellation and `isProcessing` guard on plan init/retry.
- **Admin Dashboard** (`/admin/dashboard`): preserves platform KPIs, recent 5 deployments list, static resource telemetry/Autopilot card and the 4.5 s simulated activity stream (capped at 15 lines) with `OnDestroy` cleanup.
- **Businesses** (`/admin/businesses`): preserves KPI cards, subscription status tabs, click-to-impersonate to `/dashboard`, active toggle, 30-day subscription extension and a CDK `BusinessShiftTemplatesDialogComponent` for per-business shift template CRUD.
- **Autopilot** (`/autopilot`): preserves `AiApiService.generateLogic()` reasoning chat and `analyzeApi()` manifest panel with `aiLoading` double-submit guard, latency measurement and hardcoded `100%` / `Nemotron v1.0` core status.
- **Premium Dashboard** (`/premium-dashboard`): keeps the 5-call `forkJoin` telemetry loader, `<app-money>` formatting for daily revenue and recent tab events, `<app-ui-chart>` (`chart.js`) for the revenue sparkline and Operational Health chart, and omits WebGL `#shader-canvas`, duplicate shell `.side-nav` and `setMockData()` fallback (shows an unavailable notice on failure instead).
- Existing defects across all five E4 screens are logged (#59–#63); no shared or kit changes were needed.

## Phase 11a notes (parity audit — fix parity gaps only, not defects)

Read-only comparison of every parity row against the old app, re-testing routes, roles, money display, branch scenarios and request shapes. Defects in `/docs/defect-register.md` (#1–#63) are untouched; only migration *deviations* (new app not matching the old contract/display) were corrected.

**Cohorts re-verified**

- **Routes / roles / nav:** every old authenticated route has a matching lazy real-path route with the same guard (`app.routes.ts`), all `NAV_ITEMS` are `migrated: true`, and the `/app/*` legacy 1:1 alias block is retained (`/pulse` excluded). Login, Register, Reset Password and Payment Success public routes present. `app.routes.spec.ts` now asserts lazy loading order-independently (legacy alias redirects and shell children share path names such as `dashboard`, `customers/:id`), fixing a pre-existing order-fragile assertion.
- **Money display:** every money row renders through `<app-money>`; no raw kobo or hardcoded `₦` remains in migrated screens. Three display gaps restored to match the old screens: Rider Payouts “Avg per delivery”, Order Queue cash-confirm “Expected amount”, and Shifts variance column + Close-Shift summary (Starting/Expected Cash).
- **Branch scoping:** unchanged per screen; every unscoped call is already logged (#1–#63) and left as-is per decision 10.
- **Error surfacing / guards:** unchanged per screen; logged defects left as-is.

**Parity gaps found and fixed (tests added)**

| # | Gap | Fix | Files |
|---|---|---|---|
| G1 | `completePayoutBatch` sent the body through `post<T>()`, which key-cases camelCase → `provider_batch_id`; the endpoint/old app send `providerBatchId` verbatim. | Added `BaseApiService.postRaw<T>()` (verbatim body, `snakeToCamel` response) and switched the call. | `base-api.service.ts` (+spec), `riders-api.service.ts` |
| G2 | Create-inventory omitted `supplierId` (`undefined`) when no supplier; old app sends `null`. | Send `supplierId: null`. | `inventory.component.ts` (+spec) |
| G3 | Order Queue cash-confirm dialog dropped the “Expected amount” line the old SweetAlert2 dialog showed. | Re-added via `CurrencyContextService.formatKobo()`. | `order-queue-actions.service.ts` (+spec) |
| G4 | Rider Payouts had no “Avg per delivery” money cell. | Added `averagePayoutKobo()` rendered through `<app-money>`. | `rider-payouts.component.ts` (+spec) |
| G5 | Shifts rendered variance as plain text and the Close-Shift dialog omitted the Starting/Expected Cash summary. | Variance cell + close summary now use `<app-money>`; scheduled open also sends `note`. | `shifts.component.ts` (+spec) |
| G6 | `UiButtonComponent` had no `type` input, so `type="submit"` buttons could not submit their form (old app used native submit). | Added `type` input; submit/reset now targets the closest `<form>`. Blur/click guards preserved. | `button.component.ts` |
| G7 | Login screen still used the template’s placeholder `S` mark and template copy. | Rebuilt to match the old ServeIQ login (brand logo, “Welcome back”, Contact Support, operational status footer `v2.4.0-ADMIN`); added `eye`/`eyeOff` icons. | `login.component.ts`, `icon.component.ts` |
| G8 | Shell title/description and favicon still referenced the template. | `index.html` title/description → ServeIQ; ServeIQ favicon/icon/logo assets added. | `index.html`, `public/*` |

**Deviation left in place (documented, not fixed):** the Moniepoint ERP service keeps its own private body-passthrough method (renamed `postRawMoniepoint` to avoid shadowing the new inherited `postRaw`); its request/response behaviour is unchanged.

**Gate results (2026-12-07):** `npm test` — 63 files, 183/183 passed. `npm run lint` — all files pass. `npm run build` — complete, initial total 457.12 kB, no budget warnings, no errors.

## UI layout pass (2026-12-07)

Layout-only polish; no API, guard, money or workflow behaviour changed. The eight reported pages (Order Queue, KDS, POS Management, Shifts, Staff, Menu Management, Waiter Calls, Inventory Audit) had bare `<table>` elements with no template `.table` styling and cramped inline spacing. Applied the shared `.table`/`.table-wrap` styling, added shared `.stat-row`, `.stat`, `.section-head`, `.detail-row` and `.row-actions` utilities, and gave cards/rows room to breathe. Menu Management now defaults to an image grid with a Grid/List segmented toggle; both views keep the same category filter, availability toggle and delete dialogs. Images resolve through the shared `resolveImageUrl()` with `ENVIRONMENT_CONFIG.apiUrl`, and items without an image use a letter placeholder (no broken asset link).

**Gate results:** `npm run lint` — pass. `npm test` — 67 files, 223/223 passed (2 new menu view tests). `npm run build` — pass, initial total 459.24 kB, no warnings.

## Phase 11b notes (defect hardening — approved fixes only)

Fixes applied only to defects the user explicitly approved; all other rows (#21–#63) remain untouched.

| # | Defect | Fix |
|---|---|---|
| 1 | `AuthService.refreshToken()` sent the access token as `refresh_token` | Persist and send the real `refresh_token` from the login response; clear it on logout. |
| 2 | `AuthService.logout()` left impersonation keys in `localStorage` | Clear `impersonating`, `originalToken`, `originalBusinessId`, `originalBranchId` and `originalUserRole` on logout. |
| 5 | Dashboard report loaders swallowed errors | `loadPeakHours`/`loadTableVelocity`/`loadPeakEfficiency` surface errors via `ToastService`. |
| 6 | Dashboard re-showed the skeleton on every 30 s poll | Skeleton now shows only on the initial load. |
| 9–19 | Departments, Suppliers, Riders, Reviews, Notifications, Customers, Reservations, Audit Logs, Admin Feedback, Plans, Payment Providers | Load errors now surface via `showApiErrorToast` + `ToastService`; per-row in-flight guards added for toggle/delete/mark/status mutations. |
| 20 | Ads `deleteAd()` had no in-flight guard | Added a per-ad in-flight guard (double-click protection). |
| 30 | Tab Detail skeleton never cleared; loads swallowed errors | Skeleton clears once the tab and its orders settle; all five loads surface errors. Approved 2026-12-07. |
| 31 | Tab Detail totals and inputs | Grand total subtracts the discount (matches `bills.generate`), close preview shows it; discount reloads tab+orders; Add Items search filters; quantity input rejects 0/negative/blank/fractional. Also fixed a #30 regression (transfer/add-items reloads). Left: VAT 7.5% hardcoded, ignored `reason` field (request shape). |
| 28 | Table Detail | All six loads surface errors; skeleton clears via one chained load; guards on edit, remove, close (spans generate+close), void, merge. Left: unscoped loads; "Open New Tab" never calls `createTab()` (product decision); non-atomic close (backend); Remove button not visually disabled (shared table lacks per-row disable). |
| 37 | Menu | Category/unit/toggle/image-upload/branch-lookup errors surface; guards on toggle, delete, CSV import, create, new category, new unit. Left: client `branchId` still sent; "Price (₦)" label; optimistic category/unit add. |
| 40 | Inventory Reconcile | Pending `reconciliation_id` persists in sessionStorage until the backend confirms (key `serveiq_inventory_reconcile_pending_id`); load/submit release in `finalize()`. Page guard and nav now use `adjust_stock` (backend `ADJUST_STOCK`), approved 2026-12-10. |
| 41 | Staff | PIN reset sends a manager-entered 4-digit PIN (dialog with validation) instead of `1234`; row Reset PIN now opens that dialog. Left: phone not sent (no field in `User`), `avatar_url` casing, branchId→businessId create fallback. Mock stats / View All Statuses already gone. |
| 51 | Settings | All loads and logo upload surface errors; backend messages on PIN reset/activate/deactivate; guards on branch delete, PIN reset, status change, send code, verify; branch id read via `BranchContextService` and Set Active Branch syncs the header. Left: `isEmailVerified` local-only (no API returns it). |
| 46 | Delivery Board | Guards release in `finalize()`; all Accept / Handed Over buttons disabled while one is in flight; clearer toggle error. Most of #46 was already fixed. Left: client-side earnings, `rider_online` re-sync, `myJobs` filter, polling (no API / out of scope). |
| 50 | Order Queue | Per-item pickup guards; partial failures reported with backend messages and retry of failed items only; per-row cash guards; approve/decline/let-go show backend messages; queue load errors toast once per failure streak. Left: `en-US` time format, auxiliary loads (departments, waiters, tables, shift, activity) still swallow errors. |
| 54 | POS Management | Branch, provider and payment-settings load errors surface; guards on terminal create/edit/delete and settings save. Left: unscoped requests, `activeBranchId`-only branch key, combined provider+takeaway save, unreachable Moniepoint ERP (decision). |
| 52 (PIN) | Settings PIN reset | Sends a manager-entered 4-digit PIN (shared dialog, now `staff/staff-reset-pin-dialog.component.ts`) instead of an empty PIN shown as `0000`. Other #52 items (₦ help text, role options, dead controls, 2 MB text) remain open. |
| — | Table Detail stale tab | Reload clears the tab and orders when the table no longer has an open tab; a failed reload keeps the last known tab. |
| — | POS branch | Reads `BranchContextService`; the picker writes all three branch keys and syncs the header, as Settings does. |
| — | Order Queue auxiliary loads | Departments, waiters, tables, shift, profile and activity errors toast once per failure streak; a 404 current shift is treated as "no shift". |
| 21 | Analytics | Failed requests are named in a notice ("Some figures could not be loaded (sales)") and the backend message is toasted. Approved 2026-12-10. Left: all four calls unscoped (backend takes no `branchId` on sales/top items/stats). |
| 22 | Branch Analytics | Branch list and per-branch failures are named and toasted. A notice states that revenue, orders, average ticket, active tables and open tabs are business-wide totals and only table turnover is per branch. Left: identical per-branch figures (needs backend per-branch data; unused `GET /branches/business/kpis` returns `branchComparison` and may be the fix, unverified); previous-period trend stub. |
| 24 | Daily Tally | A failed load shows an error state with the backend message instead of "No data for this date". Left: no `branchId` sent (relies on backend context). |
| 25 | Reports | Branch list and all five tab loads toast the backend message. When a branch is selected on Sales, Top Items or Peak Efficiency, a note says the report covers all branches. Left: those three endpoints take no `branchId`. |
| 38 | Inventory | Suppliers, items, stock alerts and untracked-items failures toast; restock and start-tracking dialogs block a second submit and show the backend message; per-row delete guard. The alerts/list race was fixed separately in 224d240 (one source at a time). Left: ₦ form labels. |
| 39 | Inventory Audit | A failed load shows an error state with the backend message; Refresh shows the skeleton. Page guard and nav now use `view_inventory` (backend `VIEW_INVENTORY`), approved 2026-12-10. |
| 23 | Revenue Analytics | `loadRevenue()` toasts the backend message. Approved 2026-12-10 (with all rows below). |
| 26 | Tables | Table list failure shows an error state; open tabs/waiters failures toast; reservations poll toasts once per failure streak; per-row guard on status change and delete; dialog shows backend message. Left: `businessId` fallback on create, unscoped loads. |
| 32 | Tab Detail | Tab-level guard on transfer, merge, void, discount and generate+close (spans both calls); per-item guard on quantity/remove; backend messages; Add Items menu load error shown (missed by #30). Left: non-atomic close (backend), no reload after the Close choice. |
| 33 | Bills | Tabs failure shows an error state; other loads and per-tab order lookups toast with counts. Left: `BillsApiService.getByTab` swallows errors inside `packages/shared`, so a failed receipt still becomes a 5% estimate; unscoped calls; unrendered report totals. |
| 35, 36 | Rider Payouts | List failure shows an error state; detail dialog loads toast; Mark Completed per-batch guard with backend message; process guard releases in `finalize()`. Left: no `branch_id`, fixed 50/20 limits, synthetic rider after completion (dialog title falls back to "Rider"). |
| 42 | Staff | List failure shows an error row; stats failure toasts; per-row guard on reset PIN, deactivate, reactivate, delete (after the 2026-12-10 merge the PIN flow is the backend-generated one from b5fcfbc; the follow-up PIN reset after deactivate/reactivate opens once the guard releases); backend messages; avatar upload failure warns and saves without photo. |
| 43 | Shifts | Staff/templates/current-shift (404 = no shift) failures toast; shift list failure shows an error row; backend messages on open/close/report; template delete guard. #44 untouched. |
| 45 | Waiter Calls | Load errors toast once per failure streak; failed active load clears the skeleton; backend messages on resolve/cancel/reassign; guard releases in `finalize()`. Left: unscoped, Total double-count, socket teardown. |
| 47 | KDS | Poll/socket loads toast once per failure streak; flag/chef loads toast; per-item guard on Accept/Bump (held while the prep dialog is open), per-station guard on Accept All/Bump All; batch failures summarised in one toast. Left: unscoped, teardown race, poll de-duplication. |
| 49 | Order Queue | Departments/waiters/profile error flags reset on success; timeline dialog shows load errors instead of loading forever. Left: hardcoded avg approval time, `retryGroup()`, response mutation, idempotency. |
| 53 | Roles | Roles failure shows an error state; permissions failure toasts; save guard. Left: Owner-lock logic, no permissions refresh after save, `loadPermissions()` without error handler (core). |
| 55 | Business Setup | Init loads toast; blank business name warns; backend messages on save/branch/invite. Left: role options, `activeBranchId`, Step 4 spinner. |
| 56 | Register | Step 1 enforces the 8-character password minimum; `isLoading` released on navigation. Left: hardcoded `businessType`, placeholder video link. |
| 57 | Reset Password | Submit disabled while fields are empty; `isLoading` reset on success. |
| 58 | Payment Success | Redirect countdown starts only after verification succeeds; backend message shown. Left: "Payment Successful!" heading shows while verification is pending or failed. |
| 59 | Billing | Business load failure toasts; backend messages on plan choice/retry; cancel guard from click to settle. Left: client `Date.now()` overdue check. |
| 60 | Admin Dashboard | Stats and business list failures toast. Left: simulated stream, metrics and Autopilot card. |
| 61 | Businesses | All loads and actions toast backend messages; per-row guards on toggle, extend, impersonate and template delete. Left: 30-day extend with no confirm, whole-row click impersonates. |
| 62 | Autopilot | Backend messages shown inline. Left: static status and 100% success rate. |
| 63 | Premium Dashboard | Failed loads recorded and toasted once (404 shift = no shift). Left: unscoped calls, `revenueGrowth`, client-side event totals, unwired buttons. |

**Guard-robustness fix:** the toggle guards in **Payment Providers** and **Plans** released the in-flight id only from the `next`/`error` handlers, so a response that completed without emitting leaked the id and blocked later mutations. Both now release on `finalize()`.

**Gate results (2026-12-07, Phase 11b):** `npm run lint` — all files pass. `npm test` — 67 files, 231/231 passed. `npm run build` — pass, initial total 459.38 kB, no budget warnings.

## UI polish pass (2026-12-08)

Visual-only changes, no API, guard, money or workflow behaviour changed. Global `.card` and `.kpi` use the requested 26 px radius, 30 px top padding and a visible border + box shadow across the platform; the 15 px card margin was removed because it distorted dense tables. Row actions gained inline icons and semantic colours through `UiButtonComponent`'s new `icon`/`iconSize` inputs and `success`/`warning`/`info` variants; Staff also shows a role icon and a coloured status dot. Notifications were added back to the sidebar with an unread-count badge fed by the existing 30 s poll. GSAP motion was restored signal-safely in `MotionService` (shell intro, page entrances, split-title reveal, card/row stagger, hover lift, magnetic buttons, toast in/out, theme circular reveal, reduced-motion support); GSAP is dynamically imported so the initial bundle stays under budget.

**Gate results:** `npm run lint` — pass. `npm test` — 68 files, 234/234 passed (new motion-service and sidebar-badge assertions). `npm run build` — pass, initial total 468.23 kB, no budget warnings.

**Dashboard/Waiter Arena fix (2026-12-11):** Peak Hours and Waiter Arena are now nested in one left-column container so they stack with a normal gap instead of leaving a large blank row beside the taller side column. The arena no longer fabricates ranked `0%` leaders when the backend reports no revenue — it shows its empty state instead.

**Sidebar (2026-12-11):** the logout footer is now sticky to the bottom of the scrolling sidebar with a panel background and top divider, matching the sticky header.

**KDS (2026-12-11):** increased the gap between Preparing and Ready-for-pickup cards and restored the prep countdown at the order-group level (`OrderGroup.timerEndsAt`, which the old KDS used) as a themed pill that turns red under two minutes; station urgency now honours group timers too.

**Dashboard layout (2026-12-11):** the Waiter Arena summary card now sits directly below the Peak Hours card in the dashboard grid instead of the three-card row.

**Auth refresh (2026-12-11):** swapped login, register and the boot preloader to the single new `/ServeIQ.png` logo (also favicon/apple-touch), removed the old theme-specific logo assets from those flows; login copy is now "Welcome in!" / "Enter credentials to manage your Command Centre.", Sign In has no arrow icon, and both auth screens use the grey gradient background with the `#a58a19` accent.

**Void-order reason (2026-12-10):** the backend `VoidTabDto` requires a non-empty `reason`, but `TabsApiService.voidTab()` was posting `{}` and both Tab Detail and Table Detail only showed a confirm dialog. Added a required reason dialog (`TabVoidDialogComponent`) on both screens and send `{ reason }` to the unchanged endpoint. Tests cover the reason payload and double-click guards.

**Role Arenas (2026-12-10):** added a shared `StaffCompetitionService` with three daily, role-scoped arenas: waiter (revenue share from `branches.getStats()`, filtered to real `waiter` users), rider (delivered jobs today + response time from `deliveries`, earnings from backend pending-payout aggregate), chef (items finished + avg prep from `chef-history`, with existing `chef_id`/`status` params wired in the client). Staff shows role tabs with a sliding indicator, top-3 podium with trophy/medal/star icons, distance-to-#1 meters, movement arrows and a toast when the leader changes; Dashboard reuses the stats it already fetched (no duplicate call) for a waiter teaser; Analytics sorts its staff list by share with rank badges. Polling is 30 s on Staff; rider/chef load on tab activation. **Dependencies logged, not built:** monthly waiter rankings, per-staff ratings (Review has no staff field), hours worked, cross-branch staff ranking, cashier arena (client `UserRole` lacks `cashier`), and rider history beyond the backend's 200-job cap.

**Inventory list fix (2026-12-09):** `loadInventory()` was racing `getAlerts()` and `list()` and letting the alerts response overwrite the full inventory, so only low-stock items appeared. It now uses one source at a time (matching the old screen): `list()` by default, `getAlerts()` when the restored "Low stock only" toggle is active.

**Dashboard attention alerts (2026-12-09):** "Needs Attention" rows are now separate alert cards with an orange-ring icon tile, title/message and a spaced "View" pill, matching the reference alert card; the old bare chevron row is gone.

**Active Tables KPI (2026-12-09):** dashboard now sources Active Tables and total tables from the same `getAllTables()` response the Tables module uses (counting `status === 'occupied'`), falling back to branch stats only when that request fails. No API contract changed; other KPIs still come from `branches.getStats()`. Test covers 1 occupied of 8 tables → 13% busy.

**UI polish pass 3 (2026-12-08):** Waiter Calls now shows Active Calls and Queue as separate side-by-side cards with compact empty states; `--r-full` was defined so category/status pills are consistently fully rounded; Staff row actions are icon-only and borderless with accessible titles/labels.

**Reference design pass (2026-12-08):** confirm and login alerts use the orange-ring mark, centred copy and brand pill buttons; login success shows a "Welcome Back!" progress dialog. Add/Edit Table uses the centred, label-free form from the reference. Reservations use icon-only circular status actions and peach Confirmed / grey No Show pills. Staff now has Top Performers, Duty State, Personnel Roster and a role-based Shift Load bar chart; Settings Branch Setup uses icon headers, notices, help text and brand buttons. A `--brand` orange token and `brand` button variant were added to the template system. Real API data only — no invented performance percentages were added to Top Performers.

**UI polish pass 2 (2026-12-08):** badge tones now use `:host(...)` selectors so In stock/Live render green and Low stock renders red; the sidebar header is sticky; Inventory and Reconcile Stock now use labelled `.table` layouts (no unlabelled centre gap); the Dashboard overview shows a time-based greeting, the user's first name and a role pill; the preloader no longer skips itself based on sessionStorage and stays visible for at least 650 ms on a real page load.

**UI polish pass (2026-12-08):** removed the white chip backgrounds from small row-action buttons platform-wide (transparent surface, coloured icons, hover fill), removed the header account dropdown and its popover (theme, shortcuts and logout remain available via header control, `?` and sidebar), and restyled dialog cards with a header divider, circular close button and centred footer actions. Shift Template rows are now separate bordered cards.

**Auto-generated PIN (2026-12-08):** the old dashboard never generated PINs in the frontend — the backend's `createWaiter` and `resetStaffPin` return a 4-digit PIN generated server-side. Both Staff and Settings now confirm the reset, send the unchanged `{ pin }` request (empty string) and display the returned PIN; staff creation also displays the PIN returned with the new account. `UserApiService.resetStaffPin()` is typed to return `{ pin?: string }` — request and response shapes are unchanged. This replaces the Phase 11b manager-entered PIN flow in Settings. Tests cover reset, cancellation, deactivation follow-up and create callbacks.

**Preloader (2026-12-08):** ported the old dashboard's first-load splash into `src/index.html` — theme-aware ServeIQ logo pulse, "from ServeIQ" caption, `sessionStorage['serveiq:admin:booted']` first-tab-load guard, app-boot `MutationObserver` fade-out with an 8 s failsafe, and reduced-motion support. No app code or API changes.

**Ombria design elements (2026-12-08):** register now mirrors login (theme-aware ServeIQ logo, identical glass card, orange-accent pill buttons, status footer, icon password reveal). Cards gained the template's `--glass-hi`/`--glass-rim` depth; live badges pulse via `ui-badge-pulse` (reduced motion respected) on KDS/Waiter Calls; Shift Snapshot uses an overlapping avatar stack; the ⌘K palette has a filtered Quick actions group; Order Queue tabs and Menu view toggle glide; Dashboard's revenue KPI reuses the existing peak-hours sparkline. No new API data was introduced. CDK bottom sheets were not added because they would change mobile dialog flows.

**Follow-up (2026-12-08):** the sidebar now uses the template's `.side__pill` as a real sliding indicator; `MotionService.spotlight()` tweens it to the active nav item's offset after each route/permission change (reduced-motion still applies instantly). The active item keeps only its accent text colour so the glide is visible. Settings/Branch Setup gained roomier cards, two-column-ready field grids, section spacing and icon action chips; table headers are explicitly left-aligned (Actions column right-aligned) to match their cells across pages. The Login "Forgot password?" trigger was hidden per backend decision 6 while the route and code remain. Gate rerun: lint passes; test/build were temporarily blocked by unrelated in-progress edits in Ads/Tables/Tab Detail (signal Set `.delete()` and missing RxJS imports) owned by another workstream.

## Backend contract constraints (2026-12-08)

Confirmed with the backend owner. Frontend must honour these; no backend changes are part of this migration.

| # | Constraint | Dashboard status |
|---|---|---|
| 1 | 402 is a normal error body `{ reason, suggested_action }`; backend never redirects. | `AuthInterceptor` no longer sets `window.location.href`. It maps the body into client-side `/billing?reason=…&suggested_action=…` navigation via Angular Router (no reload), and Billing shows the mapped reason/action. Covered by `auth.interceptor.spec.ts`. |
| 2 | 401 refresh is single-flight in the shared interceptor; backend does not dedupe concurrent refreshes. | Kept: `isRefreshing` + `BehaviorSubject` gate concurrent 401s, one `/auth/refresh`, all waiters retry with the new token. Impersonation tokens now skip refresh entirely and clear the session. |
| 3 | No hard-coded 15-minute access-token lifetime; impersonation tokens have no refresh token. | No `15 * 60`/900 s constant exists in the dashboard or shared package. Interceptor skips refresh while `isImpersonating()`. |
| 4 | Preserve per-query branch scope; `BranchScopeGuard` is dead. | No `BranchScopeGuard` in the new app. Existing unscoped calls stay as logged defects (#6, #21, #37, #43, #47, #49, #54, #59, #61, #63); do not add new ones. |
| 5 | Money is integer kobo; ÷100 display-only; use server totals; log hardcoded `₦`, do not fix during migration. | All display goes through `<app-money>`/`CurrencyContextService.formatKobo()`. Client-computed totals remain logged (#29, #31, #33, #46, #63). Hardcoded `₦` form labels (Menu, Inventory, Shifts, Settings) remain logged (#37, #38, #43, #52). |
| 6 | Do not build password-reset UI (no mail channel), split payments, or Paystack guest payments. | **Decision: hide but keep.** The Login "Forgot password?" trigger was removed; `/reset-password`, the dialog component and API wrappers remain in code for parity but are unreachable from the UI. No split-payment or guest-Paystack flow exists — Billing only does authenticated subscription plan initialization. |
| 7 | Realtime rooms must stay branch-scoped; REDIS_URL is required for multi-instance deployments. | KDS emits `subscribe:orders` with `branchId`; Waiter Calls uses the shared socket with seven branch events. `REDIS_URL` is a backend deployment setting only — log it as a deployment dependency, not a frontend change. |

**Gates for #1/#2/#3:** `npm run lint` pass, `npm test` 69 files / 309 passed. Build is temporarily blocked by unrelated in-progress edits in Tables and Tab Detail (missing RxJS imports owned by another workstream), not by these changes.

## Merge with origin/main (2026-12-10)

origin/main gained 13 commits (2026-12-08/09: UI passes, `1419e73` error surfacing and in-flight guards, `b5fcfbc` backend-generated staff PINs, `224d240` inventory list race, `dedf00a` Active Tables KPI) in parallel with the 11b defect work above. 16 files conflicted. Resolution rules: origin/main wins for UI, markup and features (including the staff PIN flow and the inventory load fix); where both sides fixed the same defect, one guard mechanism is kept per action (the more complete one), errors show the backend message via `showApiErrorToast`, and guarded buttons carry both `[disabled]` and `[loading]`. No request, money, branch-scoping, polling or socket change from either side was altered.


## Menu bulk add (2026-12-10, new feature, approved by the user)

- New `/menu/bulk-add` screen (`create_menu`, lazy): CSV template download, upload, editable preview with per-row validation and duplicate checks, new categories/units created once, items created three at a time through the existing `createItem` request (same contract as Add Item), per-row result and Retry Failed. Optional columns: prep type, cost price, track stock, stock quantity, reorder level, barcode, image link.
- Photos: per-row picker, an `image_url` column, or a batch drop matched to dishes by file name (unmatched photos are assigned from a list). A failed upload saves the item without its photo and says so.
- **Removed (user decision 2026-12-10):** the Menu page's quick CSV upload. It posted to `/api/v1/menu/import`, while the backend documents `/api/v1/menu-items/import`, so it most likely failed in production; it also accepted only five columns and did not show which rows failed. `MenuApiService.importCsv` is left in the shared package, unused.

## Public menu production work (2026-12-14, new features, requested by the user)

Needs the matching backend release to be live first.

- **Settings, Rewards tab** (`settings-rewards.component.ts`): turn guest rewards on or off, set both discounts, their maximums and the number of days, through the existing `PATCH /businesses/me`. Shows totals from the new `GET /rewards/summary`. Limits are entered in major units and sent as kobo.
- **Menu:** dish descriptions, plus an Edit action on each dish (there was none).
- **Tables:** a QR code per table, with download and a print sheet (`table-qr-dialog.component.ts`).
- **Settings QR dialog** shows an error instead of "Generating" forever. **Login** submits with Enter, and the support message gives a WhatsApp number.
- Gates: lint pass, 414 tests pass, build 470.67 kB with no warnings.

## Guest online payments (2026-12-14, new feature, requested by the user)

Needs the matching backend release to be live first. This replaces the earlier rule against Paystack guest payments (owner's decision; Dennis still to agree).

- **POS, Online Payments tab** (`online-payments.component.ts`): connect Paystack, Monnify or OPay for the chosen branch. Keys come back masked. Going live asks for confirmation. Shows the webhook address to copy.
- **POS, needs attention** (`payment-attention.component.ts`): money that arrived but did not match its bill. Hidden when there is none.
- Every request carries the chosen `branch_id`, and the backend checks that the business owns it.
- Gates: lint pass, 422 tests pass, build 471.75 kB with no warnings.

## Staff of the Month (2026-12-14, new feature, requested by the user)

Needs the matching backend release to be live first.

- **`/staff-awards`** (`staff-awards.component.ts`, owners and managers): monthly scores for waiters and chefs from `GET /staff-awards`, with the plain figure behind each point. All scoring is done by the backend.
- **Points** (`award-points.component.ts`, owner only): each role shares out 100 points per branch. Also sets the days needed to qualify and the service time targets, and whether staff see their own score.
- The owner confirms a winner once a month is over. Confirmed winners keep their score when the points change later.
- Every request carries the chosen `branch_id`, and the backend checks that the business owns it.
- Shared button (`button.component.ts`): colours and sizes were never applied because the styles did not target the host element. Now they are, on every page.
- Gates: lint pass, 431 tests pass, build 472.91 kB with no warnings.
