# Phase 0 context report

Read-only discovery, 2026-12-06. Sources: `/reference/serveiq` (junction to `C:\Users\charl\.gemini\antigravity\scratch\serveiq`), the template in this repo, and the migration brief. No application code was changed.

## 1. What was verified, and what the audits got wrong

### Template audit (full detail in `/docs/template-audit.md`)

| Claim | Verdict | Evidence |
|---|---|---|
| Angular 22, standalone | **True** | `package.json` `@angular/*` `^22.3.0`; components use standalone `imports`. |
| Hash routing, all routes eager | **True** | `app.config.ts:10` uses `withHashLocation()`; `app.routes.ts` uses `component:` for all 10 routes. |
| DOM-as-state root + `PageService` DOM mutation | **True** | `app.ts:253–437` class-name-driven `onClick` dispatcher and aria/class state writes; `page.service.ts:14–31` attaches behaviour by selector and mutates styles/aria. |
| Smart-home pages, mock data, `ombria:*` keys | **True** | 10 page folders; `app.ts:66–74,473,482` uses `ombria:theme`, `ombria:rail`, `ombria:glass`. |
| Weather widget, scenes, media, camera wall + clips | **Mostly true** | Scenes and media page exist; camera/clip markup in `security`/`home`; "weather" appears only twice (`app.html:250`, `media.component.html:1`) — there is no standalone weather component to delete. |
| CSS tokens, duplicate glass layer, minified templates | **True** | `base.css` is 2 minified lines, 7 `:root` blocks, 45 glass-related rules. |
| Accessibility gaps | **True (structural)** | Overlays/palette live in `ui.service.ts` and `overlays.component.ts` with no CDK focus trap; popover state in `UiService`. |
| Kit present | **Partly wrong** | KPI cards, tiles, badges, chips, segmented controls, switches, toasts and palette exist as **inline markup in page templates**, not as reusable kit components. They must be extracted, not merely reused. |
| Kit missing | **Partly wrong** | Plain `<table>` markup exists in `devices`/`energy` pages; there is no reusable table/pagination/dialog/form component. |
| Quality gates absent | **Wrong in part** | Prettier **is** configured (`.prettierrc`, devDependency) and bundle budgets **are** set (`angular.json`: 500 kB warning, 1 MB error). But there is no ESLint/lint script, no spec files, and the production build currently **fails the warning budget**: initial total 621.74 kB (over by 121.74 kB). |
| No CDK/Material/SweetAlert deps | **True** | `package.json` has none. |
| Build state | **Passes with warning** | `npx ng build --configuration production` succeeded in 16.34 s with the bundle budget warning above. Phase 1 must remove the warning. |

**Statements in the template audit that are wrong:** the "no formatter/bundle budgets" claim; the "no table at all" phrasing; the "present kit components" phrasing (they are inline markup); and the implication of a standalone weather widget.

### ServeIQ dashboard audit

| Claim | Verdict | Evidence |
|---|---|---|
| ~47 authenticated screens | **True with nuance** | 47 rows derived from `app.routes.ts`; one is `/app/feedback`, which is the `<app-feedback>` widget embedded in the shell (`admin-shell.component.ts:423`), not a page. |
| Lazy routes, guard-per-screen | **True** | `app.routes.ts` uses `loadComponent` throughout; `authGuard` on `/app`, `superAdminGuard`/`permissionGuard`/`managerOrOwnerGuard` on children. |
| Permission bypass owner/super_admin | **True** | `permission.service.ts:80–95`. |
| Two shared libs + aliases | **True** | `libs/shared/{data-access,models}`; five alias spellings in `tsconfig.base.json`. |
| Dead code list | **True (seen)** | `owner.guard.ts`, `no-auth.guard.ts`, `pipes/kobo.pipe.ts`, `interceptors/auth.interceptor.ts`, `roles/permission-codes.const.ts`, legacy model interfaces, duplicate `/setup` route all exist. |
| API layer / interceptor | **True** | `app.config.ts` registers class `AuthInterceptor` via `HTTP_INTERCEPTORS`; `ENVIRONMENT_CONFIG` supplies the backend URL; endpoints centralised in `API_CONFIG.endpoints`. |
| Money | **True** | Hardcoded `₦` occurs in 18+ admin sources (e.g. `tables/tab-detail.component.html` 6, `admin/revenue` 3); `pos-management.component.ts:342` divides kobo by 100 inline. All must be logged, not fixed, until Phase 11b. |
| Branch scoping | **True (spot-check)** | `activeBranchId` from `localStorage` in `settings`, `pos`, shell; `waiter-calls` uses `?branchId=` literal. Per-screen audit deferred to migration. |
| Concurrency guards | **True (spot-check)** | `isSaving*` in Settings, `isProcessingAction`/`processingGroupId` in Order Queue, `mpSaving` in POS, `isSaving` in Shifts. |
| Utilities to preserve | **True** | `normalizeCategory`, `groupCategoryNames`, `showApiErrorToast`, `snakeToCamel`, `COUNTRIES` all imported from the shared libs. |
| Real-time | **True** | `RealtimeSocketService`, `interval(30000)` notification poll in the shell, processing flags in live boards. |
| Largest screens | **True** | Settings ~99 KB, Order Queue 2,278 lines across 3 files, POS 62 KB, Shifts 51 KB, Table Detail 47 KB. |
| "14 marketing pages" | **Wrong** | Only **11** site routes exist in `app.routes.ts`: 5 general, 4 feature, 2 comparison/guide. |
| Public Menu / Tracking relocation | **Already partly done** | `apps/public-menu` already hosts `/public/menu/:branchId` and `/public/track/:code`. |

## 2. Recommended answers to the section 3 decisions marked (to confirm)

**Decision 4 — Shared libraries.** Recommend **yes, publish `data-access` and `models` as one private package with a single import alias** (`@ombria/shared`) and point the new dashboard, `waiter` and `public-menu` at it. Keep the source frozen from Phase 3 approval. Do not publish two packages: `data-access` re-exports `models`, and duplicate type identities would break assignability. If no private registry exists, use a workspace `file:` dependency only as a temporary bridge and record it as a dependency, not a final design. See `/docs/shared-libs-plan.md`.

**Decision 8 — Premium Dashboard and Autopilot.** Recommend **keep both in the migration** unless you explicitly remove them before Phase 10 E4. Both are guarded real routes with real API calls; dropping either would silently drop a feature (rule 5). Pulse and the unrouted `tab-detail-view.component` mock are the only confirmed drops, and those still need your approval recorded in `migration-status.md`.

**Additional recommendation — route shape.** New routes drop the `/app` prefix (matching the brief's example `/bills` → `/bills`). Add aliases/redirects from old `/app/*` URLs at cutover, because bookmarks and external links exist. Confirm before Phase 4.

**Additional finding — `/app/feedback`.** It is the shell's feedback FAB/overlay, already embedded via `<app-feedback>`; its route is vestigial. Recommend treating it as part of Phase 4 (shell feedback widget), not as a Phase 6 page. No separate screen migration.

**Additional finding — `/tracking/:code` vs `/public/track/:code`.** Recommend adding an alias in `public-menu` so existing tracking links keep working; no backend change.

## 3. Risks and open questions

1. **Git is not installed or on PATH** in this environment, and `ombria` has no `.git` directory. The required "one branch per phase, commit on approval" workflow cannot run. Need Git installed and the repo initialised before Phase 1, or explicit approval to use a different rollback mechanism.
2. **The two audit report files did not exist.** They were reconstructed from the brief and verified here. If the original reports exist elsewhere, supply them so the reconstructed claims can be replaced.
3. **"14 marketing pages" vs 11 routed pages.** Need the missing three names before Phase 11c deletes anything.
4. **`/app/feedback` and duplicate `/setup`** need an explicit dead-route decision (recommendations above).
5. **Quality gate debt.** Phase 1 must add ESLint, a test runner with real smoke tests, and get the initial bundle under 500 kB. The current build exceeds the warning budget by 121.74 kB.
6. **Hardcoded `₦` and inline `/100` conversions** are known defects across many screens. They are logged for Phase 11b only as each screen is migrated; do not fix during waves.
7. **Private npm registry / package hosting** for the shared libs is unconfirmed (decision 4).
8. **Backend availability for verification.** Phases 3 and 11 require a running backend on the configured environment URL, credentials for each role, and CORS allowance for the new origin. Confirm the local/staging environments before Phase 3.
9. **Public page hostnames** and long-term redirects for old public URLs are unconfirmed.
10. **Design/Stitch assets**: the monorepo contains Stitch screen JSON for these screens; if they are the intended visual reference for the kit, supply the relevant project/screen links before Phase 2.

## 4. Coverage verification

Scripted check of `app.routes.ts`: 64 unique non-empty path literals; all 47 app-shell screen paths appear exactly once in `/docs/migration-map.md` (the two parameterised paths `:id` and `detail/:id` resolve to `/app/tables/:id`, `/app/customers/:id` and `/app/tabs/detail/:id`, all present). Public, site and duplicate routes are accounted for in the out-of-scope table.

## 5. Setup completed this session

- `AGENTS.md` written at the repo root (brief sections 1–3, 7 and the screen migration procedure; includes the "never modify `/reference`" rule).
- `/reference/serveiq` created as a directory junction to `C:\Users\charl\.gemini\antigravity\scratch\serveiq`; `/reference` added to `.gitignore`.
- `/docs/template-audit.md`, `/docs/serveiq-dashboard-audit.md`, `/docs/migration-status.md` (parity table), `/docs/defect-register.md` created.
- No application code changed. No phase branch created (Git unavailable — risk 1).
