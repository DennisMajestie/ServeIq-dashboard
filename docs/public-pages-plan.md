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
| `/tracking/:code` | `/public/track/:code` → `StatusPageComponent` | Exists at a different path; needs redirect/alias decision |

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
