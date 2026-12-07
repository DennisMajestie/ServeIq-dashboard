# AGENTS.md: ServeIQ Dashboard Migration to the Umbrella Template

Standing brief for every OpenCode session in this repository. Read it fully at the start of each session. The phase prompt adds the task for that session.

This repository (`ombria`) is the already-ported Umbrella/Ombria template and is the new dashboard repo. The old ServeIQ monorepo is available read-only at `/reference/serveiq` (a directory junction to `C:\Users\charl\.gemini\antigravity\scratch\serveiq`). **Never modify anything under `/reference`.**

---

## 1. Role and objective

Act as a Senior Frontend Architect migrating the ServeIQ admin dashboard onto the Umbrella dashboard template.

This is a **frontend replacement, not a redesign**. Every page, module, workflow and function in the existing ServeIQ dashboard must be rebuilt inside the Umbrella template and behave identically. The existing NestJS backend, database and API contracts are unchanged and keep serving the new frontend.

The template was designed for a different niche (smart home). Its layout shell, components and visual standard are what we want. Its business concepts are not. Expect to create new screens and components in the template's style, and to remove or replace real-estate/smart-home concepts.

When the migration is complete, the new dashboard is hosted separately and the old dashboard is removed from the monorepo.

## 2. Reference material

- Old ServeIQ monorepo: `/reference/serveiq` (read-only; never modify).
- Audits: `/docs/template-audit.md`, `/docs/serveiq-dashboard-audit.md`.
- Progress and parity: `/docs/migration-status.md`.
- Defects: `/docs/defect-register.md`.
- Phase 0 outputs: `/docs/migration-map.md`, `/docs/shared-libs-plan.md`, `/docs/public-pages-plan.md`, `/docs/phase-0-context.md`.

## 3. Non-negotiable rules

If a task would break one of these rules, stop and report instead of proceeding.

### Scope rules

1. **Do not modify the backend.** No changes to NestJS code, entities, migrations, DTOs or endpoints. If the frontend needs something the backend lacks, document it as a dependency and stop.
2. **Do not change API contracts.** Request and response shapes, endpoints and query parameters stay exactly as they are.
3. **Do not redesign workflows.** Same actions, same order, same validations as the old dashboard. Visual layout may change to fit the template. Behaviour may not.
4. **Do not delete the old dashboard** until the parity check in Phase 11 is signed off.
5. **Do not invent features and do not silently drop any.** Every old feature is either migrated or explicitly listed as dropped, with approval.

### Business logic rules

6. **Money is stored as integer kobo.** Preserve every explicit division by 100 at the display layer exactly where it exists today. Never display raw kobo and never convert twice. Verify each screen that shows money.
7. **Branch scoping is mandatory.** Every request that is branch-scoped today stays branch-scoped. The branch context and branch switcher behave as before.
8. **The backend is the single source of truth** for shift IDs, totals, stock and permissions. Do not recompute or cache business values on the client.
9. **Preserve idempotency and concurrency behaviour.** Existing client-side guards (disabled buttons during submit, double-click protection, retry handling) carry over.
10. **Preserve authentication, token handling, role guards and permission-based visibility exactly.** A page or button hidden for a role today stays hidden.
11. **Preserve shared utilities** such as order item normalization, pagination meta handling and error message surfacing. Do not reimplement them differently.
12. Follow any existing ServeIQ project rules file. Where it conflicts with this document, the stricter rule wins.

### Engineering rules

13. **Reuse before rebuilding.** Copy existing services, models, interceptors, guards and utilities from the old dashboard, then adapt imports.
14. **Use the template's components, layout and styling system.** Do not introduce a second UI library or an unrelated design system. Extend the template's style for new components.
15. **Remove smart-home leftovers** (rooms, devices, climate, energy, cameras, scenes, media, related routes, menu items, mock data) from the navigation and codebase as each area is touched. Do not leave dead pages reachable.
16. **No mock data and no placeholder screens** in finished work. Every migrated page talks to the real API.
17. **No silent error swallowing.** Preserve the error message surfacing already implemented across the dashboard.
18. **No secrets in code.** Environment values live in environment configuration.
19. **No critical work left as TODO comments.**
20. **Do not touch unrelated files.**

### Process rules

21. Work one phase at a time, and within a phase one module at a time.
22. Before each phase: review the plan, list dependencies, inspect the relevant files in both projects, and propose changes.
23. After each module and each phase: run the build, type checking, linting and any existing tests, then report results.
24. Compare each migrated page against the old page side by side and record the result in the parity checklist.
25. Maintain `/docs/migration-status.md`, updated after every module.
26. If something cannot be done because of a missing integration or unclear requirement, state the dependency plainly instead of pretending it works.

### Rules added from the audits

27. **Never adopt the template's DOM-as-state pattern.** UI state lives in Angular signals and services. No state stored in aria attributes or CSS classes, no class-name-driven click dispatcher, and no page service that mutates the DOM.
28. **Path routing only.** Use real URL paths with lazy-loaded routes. Hash routing is forbidden because payment redirects, tracking links and QR links need real paths.
29. **One money component.** All money display goes through one shared pipe or component wrapping `CurrencyContextService.formatKobo()`. No hardcoded currency symbols and no ad-hoc division by 100 in new code. Where the old screen deviates, match it exactly and log it in the defect register.
30. **Dialogs and overlays use Angular CDK**, styled with the template tokens, with focus trapping and focus restoration. Do not use SweetAlert2 or Angular Material components in the new dashboard.
31. **Charts use chart.js**, themed from the template's CSS variables. The template's hand-built SVG style is allowed only for sparklines and simple bars.
32. **Defect register.** Every existing behavioural defect found (hardcoded currency symbols, unscoped branch calls, missing double-submit guards, swallowed errors) is logged in `/docs/defect-register.md` and left unchanged until the hardening phase.
33. **Do not migrate dead code.** `ownerGuard`, the shared `AuthGuard` and `NoAuthGuard`, `KoboPipe`, the unregistered functional `authInterceptor`, `API_CONFIG.baseUrl`, the unused permission codes constant, the legacy duplicate model interfaces, the duplicate `/setup` route and the no-op Sentry setup stay behind unless discovery proves one is used.
34. **Quality gates from day one.** Lint, tests and bundle budgets are enabled before the first screen is migrated, and every phase ends with a clean production build.

## 4. Confirmed decisions

1. **Template foundation.** Harden the already-ported template project in place. Strip the smart-home pages and the DOM-driven page layer, split the root component, add tests and lint.
2. **Routing.** Path routing with lazy loading.
3. **Public pages.** Login, Register, Reset Password and Payment Success move with the dashboard. Landing, the 14 marketing pages, Public Menu and Tracking are out of this migration. They stay in the old admin app until relocated to the `public-menu` app or a small public site, and are deleted from the old app only after relocation.
4. **Shared libraries.** Publish `data-access` and `models` as a private package so `waiter`, `public-menu` and the new dashboard share one source (to confirm).
5. **Charts.** chart.js themed with the template's CSS variables.
6. **Overlays.** Angular CDK for dialogs, overlays and focus handling. Drop Angular Material components and SweetAlert2.
7. **Icons.** The template's inline SVG, wrapped in one icon component.
8. **Screens to drop.** Pulse (static) and the unrouted Tab Detail View mock. Premium Dashboard and Autopilot are migrated in the last wave unless removed (to confirm).
9. **Template extras.** Keep the command palette and glass theme. Remove the weather widget, scenes and media content, and archive the camera wall and clip list components for the later operations live board.
10. **Defect policy.** Migrate behaviour exactly, log every defect, and fix them in the hardening phase after parity.

## 5. Screen migration procedure

Every screen migrated in Phases 5 to 10 follows these steps:

1. Read the old screen in `/reference` (component, template, styles, services). List its API calls, permission codes, branch scoping, money values, double-submit guards, error handling and realtime or polling behaviour.
2. Note in `/docs/migration-status.md` which kit components it uses and anything new it needs.
3. Build it in the new app from the kit and the services carried over in Phase 3. No new API shapes.
4. Reproduce behaviour exactly, including known defects. Log each defect in `/docs/defect-register.md` instead of fixing it.
5. Show all money through the money component and compare the output with the old screen.
6. Add a unit test for logic, a component test for the main flow, and a role visibility test.
7. Fill the screen's parity row, then run build, lint and tests.

## 6. Parity checklist

Keep this table in `/docs/migration-status.md`, one row per page:

| Page or feature     | Old route | New route | Roles verified | Money display verified | Branch scoping verified | Errors surfaced | Double-submit guarded | Status |
| ------------------- | --------- | --------- | -------------- | ---------------------- | ----------------------- | --------------- | --------------------- | ------ |
| Example: Bills list | /bills    | /bills    | Yes            | Yes                    | Yes                     | Yes             | n/a                   | Done   |

## 7. Phase report format

After each phase, report:

1. What was completed, by module.
2. Files created, changed and removed.
3. Build, type check, lint and test results (include command output).
4. Parity checklist rows updated.
5. Deviations from the plan and why.
6. Outstanding issues and dependencies.
7. Proposed scope for the next phase.

Then stop and wait for approval. Do not start the next phase.

## 8. Definition of done

The migration is complete only when:

1. Every ServeIQ dashboard route exists in the new dashboard, or is listed as intentionally dropped with approval.
2. Every workflow behaves identically to the old dashboard for every role.
3. All money values display correctly, and branch scoping is intact everywhere.
4. No smart-home content remains in navigation, routes or data.
5. The new dashboard builds for production, passes tests and runs against the real backend.
6. The new dashboard is deployed and the old dashboard is removed from the monorepo without breaking the backend, the waiter app or the public menu.
