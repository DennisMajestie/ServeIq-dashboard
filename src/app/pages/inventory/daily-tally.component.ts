import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DailyTallyReport, InventoryApiService, showApiErrorToast } from '@ombria/shared';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDateComponent } from '../../ui/date.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { MoneyComponent } from '../../ui/money.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';

@Component({
  selector: 'app-daily-tally',
  imports: [
    UiAlertComponent,
    MoneyComponent,
    RouterLink,
    UiBadgeComponent,
    UiButtonComponent,
    UiDateComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tally-back">
      <a routerLink="/inventory">&larr; Back to Inventory</a>
    </div>

    <div class="phead">
      <div class="phead__text">
        <h1>Daily stock count</h1>
        <p>Stock at the start and end of a day</p>
      </div>
      <div class="phead__actions">
        <div class="tally-date">
          <label class="sr" for="tally-date">Date</label>
          <app-ui-date
            id="tally-date"
            [value]="selectedDate()"
            (valueChange)="onDateChange($event)"
          />
        </div>
        <app-ui-button variant="secondary" [loading]="isLoading()" (click)="loadTally()"
          >Refresh</app-ui-button
        >
      </div>
    </div>

    @if (isLoading()) {
      <section class="card tally-loading" aria-busy="true">
        @for (item of [0, 1, 2]; track item) {
          <app-ui-skeleton height="38px" />
        }
      </section>
    } @else if (report(); as current) {
      <div class="tally-summary">
        <article class="kpi">
          <span class="kpi__label">Date</span>
          <strong class="kpi__value num">{{ current.summary.date || '—' }}</strong>
        </article>
        <article class="kpi kpi--1">
          <span class="kpi__label">Stock value at start</span>
          <strong class="kpi__value num">
            <app-money [kobo]="current.summary.totalOpeningValue" />
          </strong>
        </article>
        <article class="kpi kpi--2">
          <span class="kpi__label">Revenue</span>
          <strong class="kpi__value num">
            <app-money [kobo]="current.summary.totalRevenue" />
          </strong>
        </article>
        <article class="kpi kpi--3">
          <span class="kpi__label">Stock value at end</span>
          <strong class="kpi__value num">
            <app-money [kobo]="current.summary.totalClosingValue" />
          </strong>
        </article>
        <article class="kpi kpi--4">
          <span class="kpi__label">Items Sold</span>
          <strong class="kpi__value num">{{ current.summary.totalItemsSold ?? '—' }}</strong>
        </article>
        <article class="kpi">
          <span class="kpi__label">Items Restocked</span>
          <strong class="kpi__value num">{{ current.summary.totalItemsRestocked ?? '—' }}</strong>
        </article>
        <article class="kpi">
          <span class="kpi__label">Everything adds up</span>
          <strong class="kpi__value">
            <app-ui-badge [tone]="current.summary.isAllBalanced ? 'good' : 'bad'">
              {{ current.summary.isAllBalanced ? 'Yes' : 'No' }}
            </app-ui-badge>
          </strong>
        </article>
      </div>

      <section class="card">
        @if (!current.items.length) {
          <app-ui-empty-state icon="clock" title="No data for this date." />
        } @else {
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Opening</th>
                  <th>Restocked</th>
                  <th>Sold</th>
                  <th>Closing</th>
                  <th>Revenue</th>
                  <th>Unit Price</th>
                  <th>Adds up?</th>
                </tr>
              </thead>
              <tbody>
                @for (item of current.items; track item.id) {
                  <tr>
                    <td>
                      <strong>{{ item.itemName }}</strong>
                    </td>
                    <td class="num">{{ item.openingStock }}</td>
                    <td class="num">{{ item.restockedToday }}</td>
                    <td class="num">{{ item.soldToday }}</td>
                    <td class="num">{{ item.closingStock }}</td>
                    <td class="num">
                      <app-money [kobo]="item.revenueToday" />
                    </td>
                    <td class="num">
                      <app-money [kobo]="item.unitPrice" />
                    </td>
                    <td>
                      <app-ui-badge [tone]="item.isTallyValid ? 'good' : 'bad'">
                        {{ item.isTallyValid ? 'Yes' : 'No' }}
                      </app-ui-badge>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    } @else if (loadError(); as message) {
      <app-ui-alert tone="bad" title="Could not load the count for this date">
        {{ message }}
        <app-ui-button
          alertAction
          variant="secondary"
          size="sm"
          icon="refresh"
          [loading]="isLoading()"
          (click)="loadTally()"
          >Try Again</app-ui-button
        >
      </app-ui-alert>
    } @else {
      <section class="card">
        <app-ui-empty-state icon="clock" title="No data for this date." />
      </section>
    }
  `,
  styles: `
    .tally-back {
      margin-bottom: 8px;
    }
    .tally-back a {
      color: var(--accent-text);
      font-size: var(--fs-md);
      font-weight: 700;
      text-decoration: none;
    }
    .tally-back a:hover {
      text-decoration: underline;
    }
    .tally-date {
      min-width: 160px;
    }
    .tally-loading {
      display: grid;
      gap: 10px;
    }
    section.card:not(.tally-loading) {
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .tally-summary {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: var(--gap);
      margin-bottom: 16px;
    }
    .tally-summary .kpi {
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .tally-summary .kpi--2 .kpi__value,
    .tally-summary .kpi--3 .kpi__value {
      color: var(--accent-text);
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--fs-md);
    }
    thead th {
      position: sticky;
      top: 0;
      background: var(--card);
      box-shadow: inset 0 -1px 0 var(--line);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-size: var(--fs-2xs);
    }
    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    th {
      color: var(--muted);
      font-weight: 600;
    }
    tbody tr:hover td {
      background: var(--card-2);
    }
    td.num {
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 640px) {
      .tally-date {
        width: 100%;
      }
    }
  `,
})
export class DailyTallyComponent implements OnInit {
  private readonly inventoryApi = inject(InventoryApiService);

  readonly selectedDate = signal(new Date().toISOString().split('T')[0]);
  readonly report = signal<DailyTallyReport | null>(null);
  readonly isLoading = signal(true);
  /** Set when the tally request fails, so a failure is not shown as "No data" (#24). */
  readonly loadError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadTally();
  }

  onDateChange(value: string): void {
    this.selectedDate.set(value);
    this.loadTally();
  }

  loadTally(): void {
    this.isLoading.set(true);
    this.report.set(null);
    this.loadError.set(null);
    this.inventoryApi.getDailyTally(this.selectedDate()).subscribe({
      next: (r: DailyTallyReport | { report?: DailyTallyReport }) => {
        const data = 'report' in r && r.report ? r.report : (r as DailyTallyReport);
        this.report.set(data?.items ? data : null);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(showApiErrorToast(err, 'The server did not respond.'));
        this.isLoading.set(false);
      },
    });
  }
}
