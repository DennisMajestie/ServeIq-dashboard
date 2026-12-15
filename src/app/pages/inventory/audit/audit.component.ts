import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { AuditEntry, InventoryApiService, showApiErrorToast } from '@ombria/shared';
import { UiBadgeComponent, BadgeTone } from '../../../ui/badge.component';
import { UiAlertComponent } from '../../../ui/alert.component';
import { UiButtonComponent } from '../../../ui/button.component';
import { UiEmptyStateComponent } from '../../../ui/empty-state.component';
import { UiSkeletonComponent } from '../../../ui/skeleton.component';

@Component({
  selector: 'app-inventory-audit',
  imports: [
    UiAlertComponent,
    DatePipe,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Stock check</h1>
        <p>Compare what you should have with what was counted.</p>
      </div>
      <div class="audit-actions">
        <app-ui-button variant="secondary" (click)="goTo('/inventory')"
          >Back to Inventory</app-ui-button
        >
        <app-ui-button [loading]="isLoading()" (click)="load()">Refresh</app-ui-button>
      </div>
    </div>

    @if (isLoading()) {
      <section class="card audit-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="48px" />
        }
      </section>
    } @else if (loadError(); as message) {
      <app-ui-alert tone="bad" title="Could not load the stock check">
        {{ message }}
        <app-ui-button
          alertAction
          variant="secondary"
          size="sm"
          icon="refresh"
          [loading]="isLoading()"
          (click)="load()"
          >Try Again</app-ui-button
        >
      </app-ui-alert>
    } @else {
      <section class="card">
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Started with</th>
                <th>Restocked</th>
                <th>Sold</th>
                <th>Should be</th>
                <th>Counted</th>
                <th>Missing or extra</th>
                <th>Last restock</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of entries(); track entry.id) {
                <tr>
                  <td>{{ entry.itemName }}</td>
                  <td class="num">{{ entry.initialStock }}</td>
                  <td class="num">{{ entry.totalRestocked }}</td>
                  <td class="num">{{ entry.totalSold }}</td>
                  <td class="num">{{ entry.bookBalance }}</td>
                  <td class="num">{{ entry.actualBalance }}</td>
                  <td class="num">{{ slippage(entry) }}</td>
                  <td>{{ entry.lastRestockDate | date: 'short' }}</td>
                  <td>
                    <app-ui-badge [tone]="statusTone(entry.status)">{{
                      entry.status
                    }}</app-ui-badge>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9"><app-ui-empty-state title="No stock to check yet" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
  styles: `
    .audit-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .audit-loading {
      display: grid;
      gap: 10px;
      padding: 16px;
    }
    section.card:not(.audit-loading) {
      overflow: hidden;
      border-radius: var(--r-lg);
      box-shadow: var(--shadow);
    }
    .table thead th {
      background: var(--card);
      box-shadow: inset 0 -1px 0 var(--line);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-size: var(--fs-2xs);
    }
    .table tbody tr:hover td {
      background: var(--card-2);
    }
    .table td.num {
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 640px) {
      .audit-actions {
        width: 100%;
      }
    }
  `,
})
export class AuditComponent implements OnInit {
  private readonly api = inject(InventoryApiService);
  private readonly router = inject(Router);
  readonly entries = signal<readonly AuditEntry[]>([]);
  readonly isLoading = signal(true);
  /** Set when the audit request fails, so a failure is not shown as an empty audit (#39). */
  readonly loadError = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    this.api.getAudit().subscribe({
      next: (rows) => {
        this.entries.set(rows ?? []);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(showApiErrorToast(err, 'The server did not respond.'));
        this.isLoading.set(false);
      },
    });
  }

  goTo(path: string): void {
    void this.router.navigateByUrl(path);
  }

  slippage(entry: AuditEntry): string {
    return entry.slippage > 0 ? `+${entry.slippage}` : String(entry.slippage);
  }

  statusTone(status: AuditEntry['status']): BadgeTone {
    if (status === 'Balanced') return 'good';
    if (status === 'Shortage') return 'bad';
    if (status === 'Surplus') return 'info';
    return 'neutral';
  }
}
