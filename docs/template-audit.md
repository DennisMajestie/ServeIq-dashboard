# Template audit (claims to be verified in Phase 0)

> **Provenance.** The original audit report was not present in the new dashboard repo when this file was created. It is reconstructed from section 4 ("Audit findings that drive the plan") and rules 27–34 of the migration brief. Phase 0 verifies each claim against the code and records any wrong statement in `/docs/phase-0-context.md`. Do not treat the claims below as verified until that report is approved.

## Subject

The already-ported Umbrella/Ombria template in this repository (`C:\Users\charl\ombria`).

## Claims

1. **Foundation.** The template is Angular 22 with standalone components. Both template and ServeIQ use Angular 22, so ServeIQ services, guards, interceptors and models transfer directly.
2. **Routing.** Routing uses hash location and every route is eagerly loaded. There is no real-path deep linking. Path routing with lazy loading and a not-found route is required.
3. **Shell / DOM-as-state.** The root component uses a class-name-driven click dispatcher and stores UI state in aria attributes and CSS classes. `PageService` mutates the DOM and attaches behaviour by selector. Inline animation style snapshots are used. All of this must be replaced with Angular components, signals and inputs.
4. **Smart-home content.** Pages for rooms, devices, climate, energy, security, automations, media, home, settings and help exist, with mock data, hard-coded copy and `ombria:*` localStorage keys. These must be removed.
5. **Weather widget, scenes and media content** are present and must be removed. A camera wall and clip list exist and should be archived to `/archive/template-components/`.
6. **CSS tokens** are the design system to keep. There is a duplicate "glass" override layer merged into the base rules and dead CSS to remove. Templates are minified and need reformatting.
7. **Shell accessibility.** The command palette and overlays lack focus trap and focus return; popovers lack roles/`aria-expanded`; there is a duplicate live region.
8. **Provided kit.** The template supplies a shell, theme tokens, KPI cards, tiles, badges, chips, segmented controls, switches, toasts and a command palette.
9. **Missing kit.** No table, pagination, dialog, confirm, form components, wizard, kanban, print view, upload, timeline or skeleton. These must be built.
10. **Quality gates.** No lint, formatter, unit test runner or bundle budgets are configured (or they are insufficient). They must be enabled before the first screen is migrated.
11. **Icons.** The template uses inline SVG; these should be wrapped in one icon component.
12. **Charts.** The template's hand-built SVG charts are only acceptable for sparklines and simple bars; new charts use chart.js themed from the CSS variables.
13. **Overlays.** No Angular CDK dialogs; overlays must be rebuilt with CDK, focus trapping and restoration. NoSweetAlert2 / Angular Material in the new dashboard.

## Verification checklist (filled by Phase 0)

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | Angular 22 standalone | True | `package.json` `@angular/*` `^22.3.0`; standalone components. |
| 2 | Hash routing, eager routes | True | `app.config.ts:10` `withHashLocation()`; all routes use `component:`. |
| 3 | DOM-as-state root + PageService | True | `app.ts:253–437` click dispatcher; `page.service.ts:14–31` DOM mutation. |
| 4 | Smart-home pages, mock data, ombria:* keys | True | 10 page folders; `app.ts:66–74,473,482`. |
| 5 | Weather/scenes/media, camera wall + clips | Mostly true | No standalone weather component; only 2 references. Scenes/media/cameras/clips present. |
| 6 | CSS tokens, duplicate glass layer, minified templates | True | `base.css` 2 minified lines, 7 `:root` blocks, 45 glass rules. |
| 7 | Accessibility gaps | True | No CDK focus trap in overlays/palette; popover state in `UiService`. |
| 8 | Kit present | Partly wrong | KPI cards/tiles/chips/etc. are inline page markup, not reusable components. |
| 9 | Kit missing | Partly wrong | Plain `<table>` markup exists; no reusable table/pagination/dialog/form. |
| 10 | Quality gates absent | Wrong in part | Prettier configured, budgets set but exceeded; no ESLint script, 0 spec files. |
| 11 | Inline SVG icons | True | SVG icons inline in templates (e.g. `controls.svg`). |
| 12 | SVG charts | True | `.area__line`, `.bars__bar` hand-built SVG in energy/home. |
| 13 | No CDK overlays | True | `package.json` has no `@angular/cdk`, Material or SweetAlert2. |
