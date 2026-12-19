# CLAUDE.md — ServeIQ Dashboard

Read this file at the start of every session.

**Scope:** this repository is the ServeIQ admin dashboard, rebuilt on the Ombria (Umbrella)
template. It is the only project in scope here. Any other CLAUDE.md that loads from a parent
folder (for example `/Users/mac/Downloads/CLAUDE.md`, which describes a different website)
does not apply to this repo and must be ignored.

**Rules:** [AGENTS.md](AGENTS.md) is the binding rulebook (scope, money, branch scoping,
auth, engineering and process rules, confirmed decisions). Everything in it applies. This file
adds current status, commands, and the go-live plan. Where the two conflict, AGENTS.md wins;
stop and ask.

---

## 1. What this is

A frontend replacement of the ServeIQ admin dashboard, not a redesign. The existing NestJS
backend, database and API contracts are unchanged and serve this app. When this dashboard is
live and signed off, the old admin app is removed from the ServeIQ monorepo.

## 2. Stack and commands

| Layer | Choice |
|---|---|
| Framework | Angular 22, standalone components, signals, lazy path routing |
| Language | TypeScript (strict) |
| Overlays | Angular CDK (no Material, no SweetAlert2) |
| Charts | chart.js themed from CSS variables |
| Realtime | socket.io-client |
| Tests | Vitest via `ng test` (jsdom, fake-indexeddb) |
| Package manager | npm |

```bash
npm ci               # install (node_modules is not present on this machine yet)
npm start            # ng serve, http://localhost:4200
npm run lint
npm test
npm run build        # production build, must pass with no budget warnings
```

Every session ends with lint, test and build passing. Report the command output.

**macOS 12 on this machine:** the native Sass compiler (`sass-embedded`) needs macOS 14+ and
fails with "Tried writing to closed dispatcher". Use the pure-JS compiler locally:
`export NG_BUILD_SASS_EMBEDDED=false` before `npm test` / `npm run build` / `npm start`.
CI and hosting on current OSes don't need it.

## 3. Layout

```
src/app/core/        guards, branch/currency/permission/theme services, nav config, toasts
src/app/shell/       app shell (nav, header, branch switcher)
src/app/ui/          UI kit (template-styled components, money component, icon)
src/app/pages/       migrated screens, one folder per area
src/app/login/       auth entry
src/app/gallery/     kit gallery (dev only, excluded from prod routes)
src/environments/    environment.ts, .staging.ts, .production.ts
packages/shared/     models + data-access (API services, offline sync, realtime)
docs/                status, parity, defects, plans (see §5)
archive/             template components kept for the future operations live board
```

## 4. Environments

Production (`src/environments/environment.production.ts`):

- API: `https://serveiq-backend.onrender.com`
- Public menu: `https://serve-iq-menu.vercel.app`
- Waiter app: `https://serve-iq-waiter.vercel.app`

No secrets in code. Environment values stay in the environment files or host configuration.

## 5. Source-of-truth documents

| File | Purpose |
|---|---|
| [docs/migration-status.md](docs/migration-status.md) | Parity table, phase log, phase notes. Update after every module. |
| [docs/defect-register.md](docs/defect-register.md) | 63 logged defects. Fix only what the user approves. |
| [docs/public-pages-plan.md](docs/public-pages-plan.md) | Phase 11c plan |
| [docs/phase-0-context.md](docs/phase-0-context.md) | Risks and open questions |
| [docs/migration-map.md](docs/migration-map.md) | Old route → new route mapping |
| [src/phase-prompts.md](src/phase-prompts.md) | Phase definitions (Track A, Track B) |

## 6. Current status (2026-12-10)

| Phase | State |
|---|---|
| 0–10 | Complete. All 50 parity rows Done. Pulse dropped (decision 8, approval pending). |
| 11a parity audit | Complete. Signed off 2026-12-07 (merged to main). |
| 11b defect hardening | Complete. Signed off 2026-12-07 (merged to main). Fixed: #1, #2, #5, #6, #9–#20, #28, #30, #31, #37, #40, #41, #46, #50, #51, #54 (some partial, see migration-status 11b notes). All other defects from #21–#63 untouched. 299/299 tests, build 459.38 kB. Since then: POS payment settings and payment-provider fixes on main. |
| **11c public page relocation** | **Next. Not started. Blocked: ServeIQ monorepo not on this Mac.** |
| 11d deploy and retire | Not started |
| Track B (B1–B3) | Starts only after Track A sign-off |

## 7. Go-live plan

Going live means finishing Phase 11. Work one sub-phase at a time, then report and wait for
approval before starting the next.

### Before 11c: close out 11b

- [x] Add the 11b row to the phase log in `docs/migration-status.md`
- [x] Git initialised (baseline commit `31eb4f9` on `main`), dependencies installed, gates re-run
- [ ] User decides on the remaining open defects in #21–#63: fix now, or defer past launch
- [x] User signs off 11a and 11b (2026-12-07)
- [ ] User decides the Inventory Audit / Reconcile page guards vs backend `VIEW_INVENTORY` / `ADJUST_STOCK` (#39, #40)
- [ ] User approves dropping Pulse (decision 8)

### 11c: public page relocation (runs in the ServeIQ monorepo)

Follow [docs/public-pages-plan.md](docs/public-pages-plan.md). Landing, the marketing pages,
Public Menu and Tracking must work at their final URLs before anything is deleted from the
old admin app. Open questions to resolve first:

- [ ] The list of marketing pages: 11 are routed, but the brief says 14
- [ ] Final hostnames for the public site and `public-menu`
- [ ] `/tracking/:code`: alias in `public-menu` (recommended) or change the published links
- [ ] How long redirects from old public URLs stay in place (printed QR codes)

### 11d: deploy and retire

- [ ] Hosting target for this dashboard chosen (not decided yet)
- [ ] Production domain configured, SPA fallback to `index.html` (path routing needs it)
- [ ] Backend CORS allows the new origin (configuration only, no code change)
- [ ] Paystack return URLs, email links and waiter invite links point at the new origin
- [ ] Smoke test against the real backend with a login for every role
- [ ] Old and new dashboards run in parallel for an agreed period
- [ ] **Only after explicit user sign-off:** remove the old admin app and its config from the
      monorepo, update CI and deployment scripts, confirm `waiter` and `public-menu` still build

## 8. Blockers on this machine

1. **Old app not available.** `/reference/serveiq` was a Windows directory junction and does
   not exist on this Mac. Parity checks and 11c need the ServeIQ monorepo cloned locally, with
   the reference path updated here and in AGENTS.md. Never modify the reference copy.
2. **Backend access.** A reachable backend and test credentials for each role are needed for
   smoke tests.

## 9. Hard rules (summary of AGENTS.md; AGENTS.md wins)

- No backend or API contract changes. Behaviour matches the old dashboard exactly.
- Money is integer kobo, displayed only through the shared money component.
- Branch scoping, auth, role guards and permission visibility are preserved exactly.
- No mock data, no placeholder screens, no swallowed errors, no TODOs for critical work.
- Never delete the old admin app without explicit sign-off.
- After each phase, give the report in the AGENTS.md §7 format, then stop.
