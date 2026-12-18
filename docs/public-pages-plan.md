# Public pages relocation plan

Status: proposal. Execute in Phase 11c. Nothing is deleted before the relocated pages work at their final URLs and the user signs off.

## Scope (from confirmed decision 3)

Move with the dashboard (in scope): `/login`, `/register`, `/reset-password`, `/payment-success` — handled in Phases 3 and 10 E3.

Out of this migration, before old-admin deletion:
- `/` Landing
- Site pages actually routed today: `/privacy`, `/terms`, `/contact`, `/pricing`, `/about`, `/features/split-payments`, `/features/qr-menu`, `/features/pos`, `/features/offline-mode`, `/compare/serveiq-vs-toast`, `/learn/bill-splitting-guide` (**11**, not the 14 stated in the brief — see open question).
- `/public/menu/:branchId`
- `/tracking/:code`

## Verified current state

The `public-menu` app in `/reference/serveiq/apps/public-menu` already has real-path equivalents:

| Old admin route | Destination in `public-menu` | Status |
|---|---|---|
| `/public/menu/:branchId` | `/public/menu/:branchId` → `MenuPageComponent` | Exists; needs parity check |
| `/tracking/:code` | `/public/track/:code` → `StatusPageComponent` | Exists at a different path. The new dashboard already issues `/public/track/:code` links; verified end to end by the user on 2026-12-10 (QR scanned from the new dashboard). Alias/redirect still needed for links issued by the old admin before cutover. |

`public-menu` routes use path routing already, so no hash-routing work is needed there. Its API calls go through the same shared libs; those libs must stay available to it per `/docs/shared-libs-plan.md`.

## Relocation steps

1. **Freeze URLs.** Record every inbound link that exists today: marketing copy, emails, QR codes, Paystack return URLs, waiter invites. `tracking/:code` and QR/menu links must keep working at their published paths.
2. **Public Menu.** Confirm `/public/menu/:branchId` in `public-menu` is behaviourally identical to the old admin page (same API calls, no auth, same ordering). If so, add a redirect from the old admin route to the `public-menu` origin at cutover, then retire the old route.
3. **Tracking.** Decide between (a) keeping `/tracking/:code` as an alias in `public-menu` pointing at `StatusPageComponent`, or (b) changing published links to `/public/track/:code`. Recommendation: add the alias — it preserves existing tracking links and needs no backend change. No redirect that drops the `:code` segment.
4. **Landing + site pages.** Create a small public Angular app (static-host friendly, path routing) in the monorepo, reusing the existing `apps/admin/src/app/site/*.page.ts` component sources verbatim and the landing component/template/styles. Routes: the 11 paths listed above. Keep `SitePageComponent`, `SiteFooterComponent`, `PageHeaderComponent` with them. Deploy on a public origin with clean URLs (SPA fallback to `index.html`).
5. **Verify each relocated page** against the old admin page: same copy, links, metadata tags and forms. No mock data.
6. **Cutover order.** Public site live → public-menu parity confirmed → redirects live at old URLs → observation period → only then remove the routes and components from the old admin app. Phase 11d performs the deletion after explicit sign-off.
7. **Backend untouched.** These are frontend relocations only; no endpoint, DTO or contract changes.

## Open questions

- Which three marketing pages make up the stated 14? Only 11 are routed. Need the list before deletion.
- Final hostnames/origins for the public site and `public-menu`, and who owns DNS/CORS configuration.
- Whether the old admin's `/public/menu` and `/tracking` routes must remain as redirects indefinitely (bookmarks, printed QR codes).
- The old top-level duplicate `/setup` route is dead code and is not relocated.

## Status update (2026-12-10)

Checked against the ServeIQ monorepo (`github.com/DennisMajestie/ServeIQ`, cloned at `/Users/mac/Downloads/ServeIQ`):

- **Public site:** already exists as an Astro app in `marketing/` (site `https://serveiqhq.com`, live). It has the landing page plus 8 of the 11 routed pages: about, pricing, features/{split-payments, qr-menu, pos, offline-mode}, compare/serveiq-vs-toast, learn/bill-splitting-guide. **Missing: privacy, terms, contact.** Its Login/Register links already point at the new dashboard (`serve-iq-dashboard-sage.vercel.app`).
- **Public menu:** live at `serve-iq-menu.vercel.app`. Tracking at `/public/track/:code` verified working with a QR from the new dashboard.
- **New dashboard:** live at `serve-iq-dashboard-sage.vercel.app`; the waiter app's `adminBaseUrl` already points there. Deep links work (SPA fallback in place).
- **Remaining 11c work:** add privacy, terms and contact to `marketing/`; add a `/tracking/:code` alias in `public-menu` (or a redirect on the old admin domain) for links issued before cutover; decide how long old-domain redirects stay up.
- **Config fix pending:** this dashboard's `waiterBaseUrl` (production and staging) is `https://serve-iq-one.vercel.app`, which is the old admin; the waiter app is `https://serve-iq-waiter.vercel.app`. Nothing reads the value today.

## Superadmin cutover to ombria (2026-12-17)

Signed off in `/docs/migration-status.md` under "Superadmin cutover sign-off". Superadmin now runs in this dashboard only; the old-design console in `/reference/serveiq/apps/admin` stays untouched and is retired at Phase 11d. The backend and its contracts are unchanged.

Steps owned by the user in the editable `feat/angular-landing` repo (cannot be done from here because `/reference` is read-only):

1. Point every Login/Register CTA at the new dashboard: in `apps/admin/src/app/landing/landing.component.html`, change the `routerLink="/login"` links on lines 15, 18, 578 and the `routerLink="/register"` links on lines 19, 532, 579 to absolute URLs `https://serve-iq-dashboard-sage.vercel.app/login` and `/register`. Leave Pricing, Features, About and other site-page links on the landing origin.
2. Add rewrites to `apps/admin/vercel.json` so old superadmin bookmarks land in the Ombria dashboard (the `/api/v1/(.*)` rewrite must stay first):

```json
{
  "source": "/app/admin/dashboard",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/dashboard"
},
{
  "source": "/app/admin/businesses",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/businesses"
},
{
  "source": "/app/admin/payment-providers",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/payment-providers"
},
{
  "source": "/app/admin/system-health",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/system-health"
},
{
  "source": "/app/admin/audit-logs",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/audit-logs"
},
{
  "source": "/app/admin/feedback",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/feedback"
},
{
  "source": "/app/admin/revenue",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/revenue"
},
{
  "source": "/app/admin/plans",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/admin/plans"
},
{
  "source": "/app/ads",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/ads"
},
{
  "source": "/app/autopilot",
  "destination": "https://serve-iq-dashboard-sage.vercel.app/autopilot"
}
```

3. Keep the old routes live during the observation period; remove them only after the cutover is accepted (Phase 11d). No backend or DNS change is required for these frontend rewrites.

