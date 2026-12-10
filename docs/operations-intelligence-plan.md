# Track B: operations intelligence and live floor board — plan

Status: **proposal, awaiting approval.** No code is written until this plan is approved.
Companion design: [live-board-design.md](live-board-design.md) (the live floor board, already
designed in detail).

## 1. Goal

Today the dashboard shows numbers. The owner has to work out what they mean. This track makes
the dashboard tell the owner what to look at and what to do:

| Owner question | Feature |
|---|---|
| "Are we doing better or worse than last week?" | **F1 Period comparison** |
| "Which dishes actually make money?" | **F2 Menu profitability** |
| "What will run out before the next delivery?" | **F3 Stock-out warnings** |
| "Where am I losing money or stock?" | **F4 Loss alerts** |
| "What is happening on the floor right now?" | **F5 Live floor board** |

Each feature is built from data the backend already returns. Where a feature would be better
with a backend change, that change is listed as a dependency (§8). None is required for version 1.

## 2. Ground rules for Track B

Track A's rulebook (`AGENTS.md`) forbids new features and client-side business values. Track B
needs its own rulebook before any code is written. Proposed rules, for approval:

1. **Existing figures stay server-sourced.** Revenue, totals, stock levels and bills still come
   only from the backend, exactly as now.
2. **Derived insights may be computed in the browser** (a percentage change, a margin, days of
   stock left) only from server figures, and are always labelled as an estimate with the
   inputs shown on hover, e.g. "≈ 3 days left (12 in stock, ~4 sold per day over 14 days)".
3. **No silent gaps.** If an input is missing (no cost price, no sales history), the feature says
   so ("Add a cost price to see margin") instead of showing zero.
4. **Branch scope is the backend's.** Every report endpoint is scoped by the login's branch; none
   accepts a `branchId` (confirmed from the live API docs, 2026-12-10). Features show data for the
   current branch only and say so. Cross-branch comparison waits for backend work (§8, D4).
5. **Money only through `<app-money>`.** Integer kobo everywhere.
6. Same engineering rules as Track A: signals, lazy routes, error states with the backend
   message, in-flight guards, tests for every derived calculation, lint/test/build passing.

## 3. F1 Period comparison

**What the owner sees.** Every headline figure on Dashboard, Analytics and Reports gets a change
badge against the previous period of the same length: "Revenue ₦2.1m **▲ 12% vs last week**".
A period picker offers: today vs same day last week, this week vs last week, this month vs last
month, and custom range vs the range before it.

**Data.** `GET /reports/sales` and `GET /reports/items` called twice: once for the chosen range,
once for the previous range of equal length. `GET /reports/peak-hours` the same way for an
hour-by-hour overlay ("this Friday vs last Friday").

**Figures compared.** Revenue, orders, average ticket (revenue ÷ orders), each top item's
quantity sold, each hour's orders.

**Edge cases.** Previous period zero → show "new" instead of a percentage. Partial current day →
compare against the same hours of the comparison day, not the whole day.

**Backend change:** none. **Size:** small.

## 4. F2 Menu profitability

**What the owner sees.** A "Menu performance" view that sorts every dish into four groups:

| | High margin | Low margin |
|---|---|---|
| **Sells a lot** | **Stars**: protect, never run out | **Workhorses**: review price or portion cost |
| **Sells little** | **Puzzles**: promote, move up the menu | **Dogs**: consider removing |

Each dish shows quantity sold, revenue, selling price, cost price, margin per unit and total
margin for the period. Sortable table plus the four-box chart.

**Data.**
- Sales per dish: `GET /reports/items` (or `/inventory/bestsellers`) → `quantitySold`, `revenueKobo`.
- Price and cost: `GET /menu-items` → `priceKobo`, `costPriceKobo`.
- Margin per unit = price − cost. Total margin = margin per unit × quantity sold (labelled estimate,
  rule 2; it ignores discounts, which are not broken down per dish).
- "Sells a lot" and "high margin" are split at the menu's median, so the groups adjust to each
  restaurant.

**Known gap.** Cost price is only reliable for stock-tracked items. Dishes without one are listed
under "Cost missing" with a link to add it, never counted as 100% margin.

**Backend change:** none for v1. A per-dish margin endpoint that accounts for discounts would be
more accurate (§8, D1). **Size:** medium.

## 5. F3 Stock-out warnings

**What the owner sees.** On Inventory and the Dashboard: "**Runs out soon**" with days of stock
left per item, sorted soonest first, plus a suggested reorder quantity. Items already below their
reorder level (today's alerts) stay as they are; this adds the warning *before* that point.

**Data.**
- Current stock: `GET /inventory` → `quantityInStock`, `reorderLevel`.
- Usage rate: units sold over the last 14 days from `GET /inventory/bestsellers?dateFrom&dateTo`,
  divided by 14.
- Days left = stock ÷ daily usage. Warning when below a threshold (default 3 days).
- Suggested reorder = enough for N days (default 7) minus stock on hand.
- The backend already offers `GET /ai/insights/restock` ("AI-powered restock recommendations").
  Its response shape is not documented. If it returns per-item recommendations, use it as a
  second opinion next to the simple estimate; decide after inspecting a real response.

**Edge cases.** No sales in 14 days → "No recent sales" instead of infinite days. New item with
under 3 days of history → "Not enough history yet".

**Backend change:** none for v1. **Size:** small to medium.

## 6. F4 Loss alerts

**What the owner sees.** A "Losses" panel on the Dashboard and a dedicated page listing, for the
chosen period:

| Alert | Source | Trigger (default) |
|---|---|---|
| Stock missing (slippage) | `GET /reports/stock-variance`, `GET /inventory/audit` | Any item short by more than 5% of expected, or its worst week vs its usual |
| Cash short at shift close | `GET /shifts/summary`, `GET /reports/shifts` | Any shift with a negative cash variance; repeated shortfalls flagged by staff member |
| Voided tabs | `GET /tabs?status=void` (if supported) | More voids than usual for the day of week |
| Heavy discounting | bills with discounts (source to confirm) | Discount share of revenue above usual |

Each alert links to the detail behind it (the audit row, the shift report, the tab).

**"Usual"** is the average of the previous 4 same-length periods, computed from the same
endpoints (rule 2, labelled).

**Unknowns to resolve before build.** Whether `GET /tabs` filters by `status=void` and returns the
void reason and who voided; where discount totals are available per bill. If neither is
available, v1 ships slippage and cash alerts only, and the other two become backend requests
(§8, D2).

**Backend change:** none for slippage and cash. Possibly D2 for voids and discounts. **Size:** medium.

## 7. F5 Live floor board

Fully designed in [live-board-design.md](live-board-design.md): one `/live` screen per branch
with tables by status and time seated, orders by stage and time waiting, unanswered waiter calls,
open tabs, low stock, staff on shift and a sales ticker, plus a live feed and alert thresholds
(order waiting 5 min, call unanswered 2 min, table seated 120 min). Works on a tablet or wall
display, no extra hardware.

**Addition from this plan:** the board's low-stock section also shows F3's "runs out today"
items, and its feed raises F4 cash-short alerts when a shift closes.

**Backend change:** none for v1 (thresholds read-only). Editable thresholds need D3.
**Size:** large.

## 8. Backend dependencies (not part of v1)

| # | Need | Unlocks |
|---|---|---|
| D1 | Per-dish margin endpoint including discounts and modifiers | Exact profitability instead of an estimate |
| D2 | Void and discount reporting (who, when, why, amount) | F4 void and discount alerts if `GET /tabs` cannot provide them |
| D3 | Per-branch settings for alert thresholds (`live_board_thresholds`, stock-out days) | Owners editing thresholds; same values on every device |
| D4 | `branchId` (or "all branches") on the report endpoints | Real per-branch comparison, fixing Branch Analytics (defect #22) |

These go to the backend owner as proposals. The backend repo is separate and private.

## 9. Delivery order

| Step | Contents | Why this order |
|---|---|---|
| **B0** | Track B rulebook (§2) agreed and written as `AGENTS.track-b.md` | Track A rules forbid this work |
| **B1** | F1 Period comparison | Smallest, visible everywhere, proves the pattern |
| **B2** | F2 Menu profitability + F3 Stock-out warnings | Both reuse items/bestsellers data; biggest money impact |
| **B3** | F4 Loss alerts (slippage + cash first) | Needs the "usual" baseline built in B1 |
| **B4** | F5 Live floor board | Largest; benefits from F3/F4 feeding its alerts |

Each step: design check → build → lint/test/build → deploy to a preview → owner tries it on real
data → sign-off → next step.

## 10. Questions for the owner

1. Do restaurants enter a **cost price** for most dishes today? F2 depends on it.
2. What **comparison** matters most: same day last week, or week vs week?
3. For F3, how many **days ahead** should "runs out soon" warn (default 3), and how many days of
   stock should a reorder cover (default 7)?
4. For F4, which loss matters most to your customers: missing stock, cash shortfalls, voids or
   discounts?
5. Is the live board for a **wall screen**, a manager's **tablet**, or both?
6. Should F1–F4 appear on the existing Dashboard, or as a new "Insights" page?
