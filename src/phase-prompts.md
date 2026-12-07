# OpenCode Phase Prompts: ServeIQ Dashboard Migration

Paste one prompt per session. Rules live in `AGENTS.md`, so the prompts only hold the task.

## How to run each phase

- Start a new session for every phase, and for every screen group inside the waves, so earlier work does not crowd the context.
- Paste the phase prompt. Start in Plan mode, read OpenCode's plan, correct it, then switch to Build mode.
- Ask for the verification output. Do not accept done without it.
- Reply with approval, update `/docs/migration-status.md`, merge the branch, then start the next session.

## Setup (once)

1. Save `AGENTS.md` at the root of the new dashboard repo.
2. Make the old ServeIQ monorepo readable as `/reference/serveiq` (a copy or a symlink, listed in `.gitignore`).
3. Create `/docs` with the two audit reports, `/docs/migration-status.md` (starting with the parity table) and `/docs/defect-register.md` (columns: screen, defect, severity, phase found).
4. Use one git branch per phase and commit when the phase is approved.

---

# TRACK A: DASHBOARD MIGRATION

## PHASE 0: Verify audits and finalize the mapping

```text
PHASE 0: VERIFY AUDITS AND FINALIZE THE MAPPING
Mode: read-only. Do not modify application code.

Read first: AGENTS.md, /docs/template-audit.md, /docs/serveiq-dashboard-audit.md.

Goal: confirm the audits against the code and produce the migration map.

Tasks:
1. In the template, spot-check the audit: build state, route file, shell component, CSS tokens. List every statement in the audit that is wrong.
2. In /reference/serveiq, spot-check the admin route file, guards, imports from libs/shared, and the five largest screens.
3. Write /docs/migration-map.md with one row per ServeIQ screen: screen, old route, new route, permission code, API endpoints, template layout used, wave or group, size (small, medium, large), notes.
4. Write /docs/shared-libs-plan.md: every symbol the admin app imports from the two shared libs, how each will reach the new repo (private package or copy), and what the waiter and public-menu apps need so they keep working.
5. Write /docs/public-pages-plan.md: how Landing, the 14 site pages, Public Menu and Tracking are relocated before the old admin app is deleted.
6. List risks and open questions.

Verify: every route in the ServeIQ admin route file appears in the map exactly once.
Deliverables: the three docs above.
Stop: post the phase report in the AGENTS.md format and wait for approval.
```

## PHASE 1: Template hardening

```text
PHASE 1: TEMPLATE HARDENING
Mode: build. Branch: phase-1-hardening.

Read first: AGENTS.md, /docs/template-audit.md, /docs/migration-map.md.

Goal: turn the template into a clean, empty, tested Angular shell with path routing. No ServeIQ screens yet.

Tasks:
1. Remove all smart-home pages, templates, assets, mock data, hard-coded copy and the ombria:* storage keys.
2. Remove the weather widget, scenes and media content. Move the camera wall and clip list components into /archive/template-components/, outside the build.
3. Switch to path routing (remove hash location). Make every route lazy-loaded. Add a not-found route.
4. Replace the root component's click dispatcher and DOM-as-state with Angular components, signals and inputs. Remove the page service's DOM mutation and the inline animation style snapshots.
5. Split the root component into shell, sidebar, header, mobile tab bar and overlays. Navigation comes from a typed route config, not hard-coded HTML.
6. Remove the dead code and dead CSS listed in the audit. Merge the duplicate glass override layer into the base rules. Reformat the minified templates.
7. Fix shell accessibility: focus trap and focus return in the command palette and dialogs, roles and aria-expanded on popovers, the duplicate live region.
8. Add lint, formatter, unit test runner and bundle budgets. Add smoke tests for the shell and the theme toggle.

Constraints: add no ServeIQ features. Keep the CSS tokens and the visual design.

Verify (show output): production build with no budget warnings; lint passes; tests pass; the app loads at a deep URL, not only at the root; theme and rail toggles work; no console errors.
Deliverables: hardened shell, updated /docs/migration-status.md.
Stop: post the phase report and wait for approval.
```

## PHASE 2: UI kit

```text
PHASE 2: UI KIT
Mode: build. Branch: phase-2-ui-kit. Run as three sessions: 2a primitives, 2b data components, 2c overlays and forms.

Read first: AGENTS.md, /docs/template-audit.md, the Phase 1 shell and CSS tokens.

Goal: build the components the template lacks, in its visual style, using its CSS variables only.

2a Primitives: icon component (inline SVG set), button variants, status badge, empty state, skeleton, routed tabs with the sliding indicator, stepper.
2b Data: data table (sorting, loading, empty and error states, row actions, mobile card layout), pagination matching the backend meta shape, toast service with undo (replaces SweetAlert2 toasts).
2c Overlays and forms: dialog, confirm dialog and mobile bottom sheet on Angular CDK with focus trap and focus return; form fields (input, select, textarea, checkbox, switch, date, date range, file upload) with validation messages and aria-invalid.

Rules: no Material components, no SweetAlert2, no hard-coded colors. Document each component's inputs in a comment and give it a unit test. Add a dev-only component gallery route that is excluded from the production build.

Verify (show output): build, lint and tests pass; the gallery shows every component in dark and light themes at phone, tablet and desktop widths; keyboard-only walkthrough of dialog, table and form.
Deliverables: the kit, the gallery, updated migration-status.md.
Stop: post the phase report and wait for approval.
```

## PHASE 3: Foundation

```text
PHASE 3: FOUNDATION
Mode: build. Branch: phase-3-foundation.

Read first: AGENTS.md, /docs/shared-libs-plan.md, /docs/serveiq-dashboard-audit.md (sections 4 and 5), the old auth files in /reference/serveiq.

Goal: bring over the data layer, authentication and shared services so the new app talks to the real backend.

Tasks:
1. Deliver data-access and models as decided in /docs/shared-libs-plan.md. Use one import path.
2. Carry over BaseApiService, AuthService, the shared AuthInterceptor (single-flight 401 refresh, 402 redirect), ApiError handling and the domain API services. Register the interceptor the way the old app does. Do not carry over the unregistered functional authInterceptor.
3. Carry over authGuard, superAdminGuard, managerOrOwnerGuard, permissionGuard and PermissionService (owner and super_admin bypass unchanged). Skip the dead code listed in AGENTS.md.
4. Carry over CurrencyContextService, ThemeService (merged into the template theme mechanism), ChunkErrorHandler, the offline and realtime services and environment config.
5. Build the money component (wraps formatKobo, handles null and NaN) and the permission directive.
6. Build the Login screen as the first real screen: same fields, validation, role-based redirect and forgot-password link.
7. Configure local, staging and production environments. Do not hard-code the backend URL in code.

Verify against the real backend (show output and describe what you saw): login for each role, token refresh after expiry, the 402 redirect, impersonation, logout clears session state exactly as the old app does (record any difference in the defect register), CORS works from the new origin.
Deliverables: foundation code, Login screen, updated docs.
Stop: post the phase report and wait for approval.
```

## PHASE 4: Shell

```text
PHASE 4: SHELL
Mode: build. Branch: phase-4-shell.

Read first: AGENTS.md, /docs/migration-map.md, the old AdminShellComponent in /reference/serveiq.

Goal: a working application shell with permission-aware navigation, identical in behaviour to the old shell.

Tasks:
1. Generate the sidebar and mobile tab bar from the typed route config, filtered by permission codes and roles exactly as the old shell does, including the super admin sections.
2. Header: branch switcher (same storage keys and behaviour as the old app), user menu, logout, notifications with the 30 second poll, global search (debounced, client-side across tables, tabs and staff).
3. Subscription banner and the feedback widget.
4. Wire the command palette to the same search and to navigation.
5. Show only migrated screens in navigation. Add each route as its screen is migrated.

Verify: navigation for each role and a sample of permissions matches the old app side by side; the branch switch persists across reload; notifications poll; keyboard shortcuts and focus behaviour work; mobile layout works.
Deliverables: shell, updated migration-status.md.
Stop: post the phase report and wait for approval.
```

## PHASE 5: Pilot slice

```text
PHASE 5: PILOT SLICE
Mode: build. Branch: phase-5-pilot.

Read first: AGENTS.md (screen migration procedure), /docs/migration-map.md.

Goal: prove the kit and the procedure on three representative screens before scaling.

Screens: Departments (table plus modal CRUD), Dashboard (KPIs, charts, live data, 30 second poll), Customer Profile (detail page, tabs, timeline, consent form).

Tasks:
1. Migrate each screen with the screen migration procedure.
2. Theme chart.js from the template CSS variables and build a reusable chart wrapper.
3. Build the timeline component.
4. Write a short review in migration-status.md: which kit components needed changes, and what the next waves need that is missing.

Verify: parity rows complete for all three screens, compared side by side with the old app using the same account and data; build, lint and tests pass.
Stop: post the phase report and wait for approval. Fix kit problems found here before Wave A.
```

## PHASE 6: Wave A, simple CRUD

```text
PHASE 6: WAVE A, SIMPLE CRUD
Mode: build. One session and one branch per group.

Read first: AGENTS.md (screen migration procedure), /docs/migration-map.md, the Phase 5 review.

Groups:
A1: Suppliers, Riders, Reviews, Notifications
A2: Customers, Reservations, Audit Logs
A3: Admin Feedback, Plans, Payment Providers, Ads

Task: migrate every screen in the group with the screen migration procedure. Super admin screens (Audit Logs, Admin Feedback, Plans, Payment Providers, Ads) keep their super admin guard.

Extra checks: pagination meta and filters send the same query parameters as the old app (Customers, Audit Logs, Reviews); image upload works (Ads); each create, edit and delete flow keeps its double-submit protection.
Stop: after each group, post the phase report and wait for approval.
```

## PHASE 7: Wave B, dashboards and analytics

```text
PHASE 7: WAVE B, DASHBOARDS AND ANALYTICS
Mode: build. One session and one branch per group.

Read first: AGENTS.md (screen migration procedure), /docs/migration-map.md.

Groups:
B1: Analytics, Branch Analytics
B2: Revenue Analytics, System Health, Daily Tally
B3: Reports (five tabs)

Task: migrate every screen in the group with the screen migration procedure, using the chart wrapper from Phase 5.

Extra checks: totals, chart values and CSV exports match the old screens using identical data and date ranges; every money value is verified; every request keeps the same branch parameter convention as the old screen (branch_id or branchId), including requests that are unscoped today (log them, do not fix).
Stop: after each group, post the phase report and wait for approval.
```

## PHASE 8: Wave C, core operations

```text
PHASE 8: WAVE C, CORE OPERATIONS
Mode: build. One session and one branch per group.

Read first: AGENTS.md (screen migration procedure), /docs/migration-map.md.

Groups:
C1: Tables Management, Tabs list
C2: Table Detail, Tab Detail (split each into sub-components before migrating)
C3: Bills, Rider Payouts
C4: Menu, Inventory, Inventory Audit, Reconcile
C5: Staff, Shifts

Task: migrate every screen in the group with the screen migration procedure.

Extra checks: every mutation (add item, transfer, merge, void, close, discount, restock, reconcile, shift open and close) behaves like the old app, including its missing double-submit guards, which are logged and not fixed; Reconcile still sends its idempotency UUID; the Tables create fallback of businessId as branchId is reproduced and logged; bill receipt and print entry points work; stock and cash figures match the old screens.
Stop: after each group, post the phase report and wait for approval.
```

## PHASE 9: Wave D, live boards

```text
PHASE 9: WAVE D, LIVE BOARDS
Mode: build. One session and one branch per group.

Read first: AGENTS.md (screen migration procedure), /docs/migration-map.md.

Groups:
D1: Waiter Calls, Delivery Board
D2: KDS
D3: Order Queue (about 2,300 lines): first split it into board, order card, modals and action services in the old structure map, then migrate piece by piece.

Task: migrate every screen in the group with the screen migration procedure.

Extra checks: realtime socket events and polling intervals match the old app; every order state transition calls the same endpoint with the same payload; processing flags prevent repeated actions as before; behaviour on network loss and reconnect matches the old app; two browsers on the same branch stay in sync.
Stop: after each group, post the phase report and wait for approval.
```

## PHASE 10: Wave E, configuration and administration

```text
PHASE 10: WAVE E, CONFIGURATION AND ADMINISTRATION
Mode: build. One session and one branch per group.

Read first: AGENTS.md (screen migration procedure), /docs/migration-map.md.

Groups:
E1: Settings (seven sections, one session per section if needed)
E2: Roles, POS Management
E3: Business Setup, Register, Reset Password, Payment Success
E4: Billing, Businesses, Admin Dashboard, Autopilot and Premium Dashboard (only if kept)

Task: migrate every screen in the group with the screen migration procedure.

Extra checks: Settings saves hit the same endpoints per section and the branch feature flags and QR generation still work; the Roles permission editor saves and refreshes the current user the same way; the wizards keep their step validation; the Paystack return URL and Payment Success verification work on the new path routes; impersonation from Businesses still switches context correctly.
Stop: after each group, post the phase report and wait for approval.
```

## PHASE 11: Parity, hardening and cutover

```text
PHASE 11: PARITY, HARDENING AND CUTOVER
Run as four sessions: 11a parity audit (read-only), 11b defect fixes, 11c public page relocation, 11d deploy and retire.

Read first: AGENTS.md, /docs/migration-status.md, /docs/defect-register.md, /docs/public-pages-plan.md.

11a: Compare every row of the parity table against the old app. Re-test every route, role, money display and branch scenario. List gaps. Fix only parity gaps, not defects.
11b: Go through the defect register with me, one item at a time. Fix only the items I approve, each in its own commit with a test.
11c: Execute /docs/public-pages-plan.md. Landing, marketing pages, Public Menu and Tracking must work at their final location before anything is deleted.
11d: Production build and full test suite. Deploy the new dashboard to the new host. Configure domain, CORS and environment values. Run both dashboards in parallel for the agreed period. After my sign-off, remove the old admin app and its now-unused config from the monorepo, update CI and deployment scripts, and confirm the waiter and public-menu apps still build.

Verify: each sub-phase ends with build and test output. Never delete the old admin app without my explicit sign-off.
Stop: after each sub-phase, post the phase report and wait for approval.
```

---

# TRACK B: AFTER CUTOVER

These are new features, so they start only after Track A is signed off. Unlike Track A, they may need backend changes, so give each track its own `AGENTS.md` that states what is in scope instead of reusing the migration rule that forbids backend changes.

## PHASE B1: Operations live board

```text
PHASE B1: OPERATIONS LIVE BOARD
Mode: plan first. Do not write code until the design is approved.

Read first: AGENTS.md, the migrated Dashboard, Order Queue, KDS, Waiter Calls and Tables screens, and the realtime service.

Goal: one live board for a branch, built only from data ServeIQ already has, working for every restaurant with no extra hardware.

Tasks:
1. Write /docs/live-board-design.md: list every existing realtime and polling source, and the board sections: tables by status with time seated, orders by stage with time waiting, unanswered waiter calls, open tabs, low stock, staff on shift, sales ticker.
2. Define one event model for the feed: id, timestamp, branch, source (system or camera), type, severity, entity reference, message. The model must allow a camera source later without changes.
3. Define per-tenant alert thresholds (order waiting minutes, waiter call unanswered minutes, table seated duration).
4. List any backend change needed as a separate dependency with a proposed contract. Do not change the backend inside this task.
5. After approval, build the board with the template's live dashboard layout, KPI strip and feed styling, branch-scoped and permission-guarded.

Verify: two browsers stay in sync; thresholds raise alerts; the board is usable at tablet width on a wall display.
Stop: post the design and wait for approval, then post the phase report.
```

## PHASE B2: Camera events (optional add-on)

```text
PHASE B2: CAMERA EVENTS
Mode: read-only research and design. Start only after at least some restaurants confirm they have AI cameras and want this.

Goal: a design for receiving camera events into the live board feed, without building video streaming.

Tasks:
1. Document the event formats of the camera systems the customers actually have.
2. Propose a webhook ingestion contract that maps vendor events (queue length, unattended table, spill) to the feed event model, with per-tenant authentication.
3. Document privacy requirements: consent notices, retention period, access roles, and Nigeria data protection obligations.
4. Propose how the archived camera wall and clip list components would show events and, later, video.

Stop: post the design and wait for approval. Write no implementation code.
```

## PHASE B3: Customer retention v1

Run the manual-first retention plan (its phases 0 to 7) from its own document. It touches the backend and the new dashboard, so use the same session method as above (new session per phase, Plan mode first, verification output, approval before the next phase), and keep its own `AGENTS.md`.
