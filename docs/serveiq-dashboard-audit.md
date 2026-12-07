# ServeIQ dashboard audit (claims to be verified in Phase 0)

> **Provenance.** The original audit report was not present in the new dashboard repo when this file was created. It is reconstructed from section 4 ("Audit findings that drive the plan"), rules 6–11 and 27–34, and the phase briefs in `src/phase-prompts.md`. Phase 0 verifies the structural claims against `/reference/serveiq` and records anything wrong in `/docs/phase-0-context.md`. Detailed per-screen findings are produced during the screen migration procedure.

## Subject

`apps/admin` in the ServeIQ monorepo (`/reference/serveiq`) and the two shared libraries it imports from.

## Claims

1. **Size.** About 47 authenticated screens: mostly table, form and modal screens, plus four live boards (Order Queue, KDS, Delivery Board, Waiter Calls).
2. **Route file.** All authenticated screens hang off an `/app` shell guarded by `authGuard`, with per-screen `permissionGuard` codes and `superAdminGuard` for the admin section. Routes are lazy-loaded already.
3. **Guards and permissions.** `authGuard`, `superAdminGuard`, `managerOrOwnerGuard`, `permissionGuard` and `PermissionService` are in use. `PermissionService` gives owner and `super_admin` an unchanged bypass.
4. **Shared libraries.** Two libs: `libs/shared/data-access` and `libs/shared/models`, imported through `@serveiq/shared/data-access` and `@serveiq/shared/models` path aliases. They carry API services, models and shared utilities. The waiter and public-menu apps also import them.
5. **Dead code to leave behind.** `ownerGuard`, the shared `AuthGuard` and `NoAuthGuard`, `KoboPipe`, the unregistered functional `authInterceptor`, `API_CONFIG.baseUrl`, the unused permission codes constant, legacy duplicate model interfaces, the duplicate `/setup` route and the no-op Sentry setup.
6. **API layer.** `BaseApiService`, `AuthService`, a shared `AuthInterceptor` (single-flight 401 refresh, 402 redirect), `ApiError` handling and domain API services. Endpoints are centralised in `API_CONFIG.endpoints`.
7. **Money.** Values are integer kobo; screens divide by 100 at the display layer. Known defects include hardcoded currency symbols that must be logged, not fixed, until hardening.
8. **Branch scoping.** Branch-scoped requests must stay branch-scoped. Known defects include unscoped calls and inconsistent `branch_id` / `branchId` parameter conventions; log, do not fix.
9. **Concurrency.** Some create/edit/delete flows have double-submit guards and some are missing them; missing guards are logged, not fixed.
10. **Utilities to preserve.** Order item normalization (`normalizeCategory`, `groupCategoryNames`), pagination meta handling and error message surfacing (`showApiErrorToast`).
11. **Real-time.** Waiter Calls, KDS and Order Queue use socket events and/or polling; processing flags prevent repeated actions; the branch context is preserved across reload.
12. **Largest screens.** Settings, Order Queue, POS Management, Shifts and Table Detail are the largest; Order Queue is about 2,300 lines and must be split before migration.
13. **Public pages in scope.** Login, Register, Reset Password and Payment Success. Out of scope: Landing, the 14 site pages, Public Menu and Tracking.
14. **Wizard flows.** Settings, Roles, Business Setup and Register contain wizards with step validation. Paystack return URL and Payment Success verification must work on path routes.
15. **No tests?** Unit tests exist for some screens/services (e.g. customer profile, bills, base API, auth) and should be carried over where useful.

## Verification checklist (filled by Phase 0)

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | ~47 authenticated screens | True with nuance | 47 route rows; `/app/feedback` is a widget overlay, not a page. |
| 2 | Route file structure and guards | True | `app.routes.ts` lazy `loadComponent`; guards on `/app` and children. |
| 3 | Permission service bypass | True | `permission.service.ts:80–95` owner/super_admin bypass. |
| 4 | Two shared libs and aliases | True | `libs/shared/{data-access,models}`, 5 alias spellings. |
| 5 | Dead code inventory | True | `owner.guard.ts`, `no-auth.guard.ts`, `kobo.pipe.ts`, functional `auth.interceptor.ts`, `permission-codes.const.ts`, duplicate `/setup` all exist. |
| 6 | API layer and interceptor | True | `app.config.ts` registers class `AuthInterceptor`; `API_CONFIG.endpoints` centralised. |
| 7 | Money / kobo handling | True | Hardcoded `₦` in 18+ sources; `pos-management.component.ts:342` inline `/100`. |
| 8 | Branch scoping conventions | True (spot-check) | `activeBranchId` localStorage keys; `?branchId=` literal in waiter calls. Per-screen detail deferred. |
| 9 | Double-submit guards | True (spot-check) | `isSaving*`, `isProcessingAction`, `processingGroupId`, `mpSaving`. |
| 10 | Shared utilities | True | `normalizeCategory`, `groupCategoryNames`, `showApiErrorToast`, `snakeToCamel`. |
| 11 | Real-time and polling | True | `RealtimeSocketService`; `interval(30000)` in shell; processing flags. |
| 12 | Largest screens | True | Settings ~99 KB; Order Queue 2,278 lines; POS 62 KB; Shifts 51 KB; Table Detail 47 KB. |
| 13 | Public page scope | Wrong on count | 11 site routes exist, not 14. Public Menu/Tracking already in `public-menu` app. |
| 14 | Wizards and payment return | True (structural) | Settings/Roles/Business Setup/Register use multi-step forms; Paystack routes verified in route file. |
| 15 | Existing tests | True but limited | Specs exist for customer profile, bills, base API, auth, offline-sync, etc.; none in the Ombria template. |
