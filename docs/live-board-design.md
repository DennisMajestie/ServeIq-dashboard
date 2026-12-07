# Phase B1: Operations live board — design

Status: **proposal, awaiting approval.** No code is written until this design is approved.
Building waits for Track A cutover (Phase 11d) per `src/phase-prompts.md`.

## 1. Goal

One screen per branch that shows what is happening on the floor right now: which tables are
seated and for how long, which orders are waiting, which waiter calls are unanswered, what is
running low, who is on shift and how sales are tracking. Built only from data ServeIQ already
has. Works for every restaurant on a tablet or wall display with no extra hardware.

## 2. Existing data sources

Everything the board needs already exists in the frontend's API layer. Nothing below requires a
backend change for version 1.

### 2.1 Realtime (socket.io, `/realtime` namespace, JWT auth)

| Channel | Events | Used today by | Notes |
|---|---|---|---|
| Orders | `order:created`, `order:updated`, `order:status` | KDS | Requires `emit('subscribe:orders', { branchId })` first. Payload treated as a trigger; KDS refetches. |
| Waiter calls | `waiter.request.created` / `queued` / `assigned` / `accepted` / `arrived` / `resolved` / `cancelled` | Waiter Calls | Payload `{ id, tableId, status, assignedWaiterId }`. Branch filtering is done by the backend from the JWT. |

There are no socket events for tables, tabs, stock, shifts or sales.

### 2.2 Polling used today

| Screen | Interval | What it reloads |
|---|---|---|
| Dashboard | 30 s | stats, peak hours, table velocity, peak efficiency |
| Order Queue | 15 s | pending, preparing, ready, pending cash, tables, shift, activity |
| KDS | 15 s (plus socket) | all KDS lists |
| Waiter Calls | 10 s (plus socket) | active + queue |
| Delivery Board | 10 s | jobs |
| Tables | 60 s | reservations only |

### 2.3 Board sections and their sources

| Section | API method(s) | Timing field | Refresh |
|---|---|---|---|
| Tables by status, time seated | `tablesApi.getAllTables()` + `tabsApi.getAllTabs({ status: 'open' })` | `Tab.openedAt` of the table's open tab (`Table.activeTab.id`) | 15 s poll; also refetch on any order event |
| Orders by stage, time waiting | `ordersApi.getPending()`, `getPreparing()`, `getReadyForPickup()`, `getPendingCash()`, `getOutForDelivery()` | `OrderGroup.createdAt`; item `timerStartedAt` / `timerEndsAt` for preparing | Order socket events trigger refetch; 15 s poll as fallback |
| Unanswered waiter calls | `waiterCallsApi.getActive()`, `getQueue()` | `WaiterCallDto.createdAt`, `acceptedAt` | Waiter-call socket events trigger refetch; 10 s poll as fallback |
| Open tabs | `tabsApi.getAllTabs({ status: 'open' })` (shared with the tables section) | `Tab.openedAt` | 15 s |
| Low stock | `inventoryApi.getAlerts()` | none (state only) | 60 s |
| Staff on shift | `shiftsApi.getCurrent(branchId)` → `assignedStaff` | `Shift.openedAt` | 60 s |
| Sales ticker | `branchesApi.getStats()` → `realTimeSales`, `dailyRevenue`, `openTabs` (kobo, via `<app-money>`) | none | 30 s (same as Dashboard) |

A live clock ticks once per second, client-side only, to update "time waiting" labels between
fetches. All money goes through `<app-money>`. No totals are recomputed on the client.

**Branch scoping caveat.** Several of these calls take no `branchId` and rely on the backend's
JWT branch context (logged as defects #6, #21, #47, #49). The board inherits that. When the
user switches branch, the board refetches everything and re-subscribes the order socket with
the new branch id.

## 3. Feed event model

The board has a feed column alongside the sections. Every feed entry uses one model, so a
camera source can be added later (Phase B2) without changing it:

```ts
interface LiveBoardEvent {
  id: string;                 // stable: `${source}:${type}:${entityId}:${occurredAt}`
  occurredAt: string;         // ISO timestamp
  branchId: string;
  source: 'system' | 'camera';
  type: LiveBoardEventType;   // see below
  severity: 'info' | 'warning' | 'critical';
  entity: { kind: 'table' | 'tab' | 'order' | 'waiter_call' | 'menu_item' | 'shift' | 'camera'; id: string; label?: string };
  message: string;            // human-readable, already formatted
}

type LiveBoardEventType =
  | 'order.created' | 'order.status_changed' | 'order.waiting_too_long'
  | 'waiter_call.created' | 'waiter_call.resolved' | 'waiter_call.unanswered'
  | 'table.seated' | 'table.released' | 'table.seated_too_long'
  | 'stock.low'
  | 'shift.opened' | 'shift.closed'
  | `camera.${string}`;       // reserved for B2 (queue_length, unattended_table, spill …)
```

**Where events come from in version 1.** The board builds feed events on the client:

- **From socket messages:** order and waiter-call events become `order.*` / `waiter_call.*` entries.
- **From differences between polls:** a table becoming occupied → `table.seated`; an item newly in
  `getAlerts()` → `stock.low`; shift status change → `shift.*`.
- **From threshold checks** on each clock tick (§4): `*.waiting_too_long`, `*.unanswered`,
  `*.seated_too_long`. Each alert fires once per entity per crossing; it doesn't repeat every
  second.

The feed is held in memory, capped at 100 entries, and cleared on reload. It is a live view,
not an audit log. A persistent, shared event history would need the backend (§5, D2).

## 4. Alert thresholds (per tenant)

| Threshold | Default | Severity when crossed | At 2× |
|---|---|---|---|
| Order waiting for approval (`pending`) | 5 min | warning | critical |
| Order in preparation past `timerEndsAt` | 0 min past timer | warning | critical at +10 min |
| Ready for pickup, not collected | 5 min | warning | critical |
| Waiter call unanswered (no `acceptedAt`) | 2 min | warning | critical |
| Table seated duration | 120 min | info | warning |

Version 1 ships these defaults in the frontend, read-only, and shows them on the board ("Alerts:
order 5 min, call 2 min, table 120 min"). Per-tenant editing needs somewhere to store the values
on the backend (§5, D1). Storing them in localStorage was rejected: it would differ between the
wall display and a manager's phone, which defeats the board.

## 5. Backend dependencies (not changed in this phase)

| # | Need | Proposed contract | Blocks |
|---|---|---|---|
| D1 | Per-tenant thresholds | Add to branch settings: `PATCH /branches/:id/settings` accepts `live_board_thresholds: { order_pending_min, order_ready_min, waiter_call_min, table_seated_min }` (integers, minutes); `GET /branches/:id` returns it. Missing → frontend defaults. | Editable thresholds only. Board works without it. |
| D2 | Shared event history (optional) | `GET /branches/:id/live-events?since=ISO&limit=100` returning `LiveBoardEvent[]`, plus a socket event `live:event` with the same shape. | Feed surviving reloads and matching across screens. Not needed for v1. |
| D3 | Table/tab socket events (optional) | `table:status` and `tab:opened` / `tab:closed` on `/realtime`, scoped like `subscribe:orders`. | Faster table updates than the 15 s poll. Not needed for v1. |

## 6. Screen design

- **Route:** `/live` (lazy-loaded), inside the shell. A "Full screen" toggle hides the shell nav for
  wall displays. No hash routing.
- **Access:** `permissionGuard('view_dashboard')`, the same as the Dashboard. No new permission code.
- **Layout:** uses the template's live-dashboard style.
  - **KPI strip on top:** sales today, open tabs, tables seated / total, orders waiting, unanswered calls.
  - **Main grid:** Orders by stage (columns: Pending → Preparing → Ready → Cash → Out for delivery), Tables
    (tiles coloured by status with time seated), Waiter calls.
  - **Side column:** feed, low stock and staff on shift.
- **Responsive:** tablet portrait (768 px) stacks the feed under the main grid. Wall display
  (≥1280 px landscape) shows everything without scrolling.
- **State:** Angular signals in one `LiveBoardStore` service. No DOM-as-state (rule 27).
- **Lifecycle:** polling and the 1 s tick pause when the tab is hidden (`visibilitychange`) and
  resume with an immediate refetch. The socket listeners are removed on destroy, because Waiter
  Calls and KDS share the same socket.
- **Errors:** each section shows its own error state with the backend message (`showApiErrorToast`)
  and keeps its last good data, marked "stale since HH:mm". No silent swallowing.
- **Reuse:** existing API services, `BranchContextService`, `<app-money>`, chart.js only if a sparkline
  is wanted for the sales ticker. Nothing from the archived camera components in v1.

## 7. Verification plan

- Two browsers on the same branch: an order approved in one appears in the other within a
  second (socket) and a table status change within 15 s (poll).
- Thresholds: unit tests with a fake clock for each alert crossing once, escalating at 2×, and
  clearing when resolved.
- Branch switch: everything refetches; the order socket is re-subscribed with the new branch.
- Hidden tab: no requests while hidden; one immediate refetch on return.
- Tablet (768 px) and wall (1920×1080) layouts checked; reduced motion respected.
- Role test: a user without `view_dashboard` cannot reach `/live`.

## 8. Track B rules

Track B can include backend work, so before building starts it gets its own `AGENTS.md`
(`docs/track-b/AGENTS.md`) that scopes in D1–D3 as separate, approved backend tasks. Track A's
frontend rules otherwise still apply: money via `<app-money>`, branch scoping, no mock data, no
swallowed errors, path routing.

## 9. Decisions needed

1. Approve the section list and layout (§6).
2. Approve the default thresholds (§4) or give your own.
3. Ship v1 with read-only default thresholds, or wait for D1 so tenants can edit them?
4. Route name `/live` and access via `view_dashboard`. OK, or restrict to managers and owners?
