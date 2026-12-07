# Shared libraries plan

Status: implemented in Phase 3 as a single source package at `packages/shared/src` with one import alias `@ombria/shared`. The private-registry publication step is still pending (see risks); the source is frozen from Phase 3 approval.

## Current state (verified 2026-12-06)

- Two libs in `/reference/serveiq/libs/shared`:
  - `data-access` — `libs/shared/data-access/src/index.ts` re-exports API config/error/auth/base/domain services, sync/offline/network services, the realtime socket service, and **all of `models`**.
  - `models` — `libs/shared/models/src/index.ts` re-exports model interfaces, `map-snake-case`, `resolve-image-url`, `category`, `bootstrapSwal` and `revealIconsWhenFontReady`.
- Path aliases in `tsconfig.base.json`: `@serveiq/shared/models` and `@serveiq/shared/data-access`, with duplicates `@serveiq/models` and `@serveiq/data-access`.
- `waiter` and `public-menu` apps import the same aliases, so the new dashboard cannot simply take a private copy without deciding how the old apps keep working.

## Symbols the admin app imports

### From `data-access` (82 unique)

`Ad`, `AdminApiService`, `AdminAuditLog`, `AdminBillingInterval`, `AdminBusiness`, `AdminFeedback`, `AdminPaymentProvider`, `AdminPlan`, `AdminRevenue`, `AdminRevenueSeries`, `AdminStats`, `AdminSystemHealth`, `AdsApiService`, `AiApiService`, `AnalyzeApiResponse`, `API_CONFIG`, `AuditApiService`, `AuthInterceptor`, `AuthService`, `BillsApiService`, `BranchesApiService`, `buildUrl`, `BusinessApiService`, `CreatePlanPayload`, `CreateRiderRequest`, `CustomersApiService`, `DashboardStats`, `DeliveriesApiService`, `DepartmentsApiService`, `ENVIRONMENT_CONFIG`, `EnvironmentConfig`, `GenerateLogicResponse`, `InventoryApiService`, `MenuApiService`, `MenuItem`, `MeResponse`, `MoniepointEnvironment`, `MoniepointErpApiService`, `MoniepointErpCredential`, `MoniepointErpPush`, `MoniepointErpPushStatus`, `NETWORK_ERROR_MESSAGE`, `NotificationsApiService`, `OrdersApiService`, `PayoutBatch`, `PayoutProvider`, `Permission`, `PlatformPaymentProviderSummary`, `PosApiService`, `PublicAdsApiService`, `PublicBusiness`, `PublicMenuApiService`, `PublicMenuData`, `PublicMenuItem`, `RealtimeSocketService`, `ReportsApiService`, `ReservationsApiService`, `ReviewItem`, `ReviewsApiService`, `ReviewsResponse`, `RiderLedgerEntry`, `RiderPayoutDetail`, `RiderPendingPayout`, `RidersApiService`, `Role`, `RolesApiService`, `ShiftsApiService`, `showApiErrorToast`, `SubscriptionFilter`, `SubscriptionsApiService`, `SuppliersApiService`, `SyncStore`, `TablesApiService`, `TabsApiService`, `TrackingApiService`, `TrackingData`, `UploadApiService`, `User`, `UserApiService`, `Waiter`, `WaiterCallDto`, `WaiterCallEvent`, `WaiterCallsApiService`.

Notes:
- `AuthInterceptor` is the class-based interceptor registered through `HTTP_INTERCEPTORS` in `app.config.ts` — carry it over. The separate functional `authInterceptor` in `apps/admin/src/app/interceptors/auth.interceptor.ts` is not registered — leave it behind (rule 33).
- `API_CONFIG.baseUrl` is dead (the runtime URL comes from `ENVIRONMENT_CONFIG`) — leave behind; `buildUrl` is used by Rider Payouts — keep.
- `bootstrapSwal` is exported through `data-access` via models but is SweetAlert2 — do not carry over (decision 6).
- `SyncStore`, `OfflineCacheService`, `NetworkService`, `OfflineSyncEngine` are used by the shell's offline behaviour — carry over as a unit.

### From `models` (59 unique)

`ApplyDiscountRequest`, `AuditEntry`, `AuditLog`, `Bill`, `bootstrapSwal`, `Branch`, `BranchKPI`, `Business`, `CloseShiftRequest`, `COUNTRIES`, `CreateShiftTemplateRequest`, `CreateSupplierRequest`, `CreateWaiterRequest`, `Customer`, `CustomerProfile`, `CustomerQuery`, `DailyTallyReport`, `DashboardStats`, `DeliveryJob`, `Department`, `displayCategory`, `getCountryByCode`, `getCountryByCurrency`, `groupCategoryNames`, `KitchenCrewMember`, `MenuItem`, `normalizeCategory`, `Notification`, `OpenShiftRequest`, `OrderGroup`, `OrderGroupItem`, `OrderItem`, `PeakEfficiencyEntry`, `PeakHoursEntry`, `ReconcileRequest`, `Reservation`, `ReservationSource`, `ReservationStatus`, `resolveImageUrl`, `RestockRequest`, `revealIconsWhenFontReady`, `Rider`, `SalesEntry`, `Shift`, `ShiftReport`, `ShiftTemplate`, `ShiftType`, `Subscription`, `SubscriptionPlan`, `SubscriptionStatus`, `Supplier`, `Tab`, `Table`, `TableVelocityEntry`, `TopItemEntry`, `UpdateConsentRequest`, `UpdateCustomerRequest`, `User`, `WaiterPerformance`, `WalkinReservationRequest`.

`normalizeCategory`, `groupCategoryNames`, `displayCategory`, `resolveImageUrl`, `mapSnakeCase`/`snakeToCamel`, `COUNTRIES`, `getCountryByCode`, `getCountryByCurrency` are shared utilities that must keep identical behaviour (rules 11 and 13). `revealIconsWhenFontReady` is used only by the old `main.ts`; drop it with the icon-font approach.

## How each reaches the new repo

Recommended (decision 4): **publish one private package, consume one import path.**

1. Copy `libs/shared/models/src` and `libs/shared/data-access/src` unchanged into a new workspace package in the new repo, e.g. `packages/shared/`, preserving all type names and endpoint strings byte-for-byte. Adapt only the internal model import path.
2. Publish as a private scoped package (e.g. `@ombria/shared`) to the organisation's private npm registry, or expose it as an npm workspace with a single alias `@ombria/shared` in every consumer's `tsconfig`. Do not fork the two libs into separate versions.
3. Remove from the published surface: `bootstrapSwal`/SweetAlert2 config, icon-font gate, `API_CONFIG.baseUrl`, dead guards, `KoboPipe`, duplicate legacy interfaces, no-op Sentry. Keep `buildUrl`, error helpers, pagination meta helpers and the realtime/offline services.
4. The new dashboard imports everything from the single alias `@ombria/shared` (one import path, per Phase 3 task 1).
5. `waiter` and `public-menu` keep working by consuming the same published package and the same single alias; their current source imports are changed only to point at the package. Verify both apps still build before the old admin is removed (Phase 11d).
6. Until the package is published, a temporary `file:` dependency to the copied `packages/shared` is acceptable for local development; do not commit a registry token or an absolute machine path.

Fallback if no private registry is available: keep the existing source libs in the old monorepo as the single source and add a `file:` dependency from the new dashboard to `/reference/serveiq/libs/shared/*` during development, then publish at cutover. This is a dependency, not a permanent design — flag it for approval.

## Risks

- `data-access` re-exports `models`; if both are published separately, duplicate type identities will break `instanceof`/assignability. Publish one package with two entry points, or one flattened entry point.
- Any change to shared models during migration changes the API contract in practice. Freeze the shared sources after Phase 3 approval.
- The old apps run against the backend at the same URL; the new dashboard must use `ENVIRONMENT_CONFIG` from environment files (Phase 3 task 7), never `API_CONFIG.baseUrl`.
