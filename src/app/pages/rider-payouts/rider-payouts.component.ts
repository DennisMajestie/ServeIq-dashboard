import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RiderPendingPayout, RidersApiService, showApiErrorToast } from '@ombria/shared';
import { MoneyComponent } from '../../ui/money.component';
import { UiAlertComponent } from '../../ui/alert.component';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiEmptyStateComponent } from '../../ui/empty-state.component';
import { UiIconComponent } from '../../ui/icon.component';
import { UiSkeletonComponent } from '../../ui/skeleton.component';
import { DialogService } from '../../ui/dialog.service';
import { RiderPayoutActionsService } from './rider-payout-actions.service';
import {
  RiderPayoutDetailDialogComponent,
  RiderPayoutDetailDialogData,
} from './rider-payout-detail-dialog.component';

@Component({
  selector: 'app-rider-payouts',
  imports: [
    UiAlertComponent,
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiEmptyStateComponent,
    UiIconComponent,
    UiSkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phead">
      <div class="phead__text">
        <h1>Rider Payouts</h1>
        <p>Review pending rider earnings and process payouts.</p>
      </div>
      <app-ui-button
        variant="secondary"
        [disabled]="isLoading()"
        [loading]="isLoading()"
        (click)="load()"
      >
        <app-ui-icon name="clock" [size]="16" />
        Refresh
      </app-ui-button>
    </div>

    @if (isLoading()) {
      <section class="card rp-loading" aria-busy="true">
        @for (line of [0, 1, 2]; track line) {
          <app-ui-skeleton height="72px" />
        }
      </section>
    } @else if (loadError(); as message) {
      <app-ui-alert tone="bad" title="Could not load pending payouts">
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
    } @else if (pending().length === 0) {
      <section class="card">
        <app-ui-empty-state
          icon="check"
          title="No pending payouts"
          message="All rider earnings have been paid out."
        />
      </section>
    } @else {
      <div class="rp-grid">
        @for (item of pending(); track item.riderId) {
          <section class="card rp-card">
            <header class="rp-card__head">
              <strong>{{ item.riderName }}</strong>
              <app-ui-badge tone="info">{{ item.pendingDeliveries }} deliveries</app-ui-badge>
            </header>
            <p class="rp-card__money">
              <span class="muted">Total payout</span>
              <strong class="num"><app-money [kobo]="item.totalPayoutKobo" /></strong>
            </p>
            <p class="rp-card__money">
              <span class="muted">Avg per delivery</span>
              <strong class="num"><app-money [kobo]="averagePayoutKobo(item)" /></strong>
            </p>
            <footer class="row-actions rp-card__actions">
              <app-ui-button
                variant="secondary"
                [disabled]="actions.processing()"
                [loading]="actions.processing()"
                (click)="process(item)"
              >
                {{ actions.processing() ? 'Processing...' : 'Process Payout' }}
              </app-ui-button>
              <app-ui-button variant="ghost" (click)="viewDetails(item)"
                >View Details</app-ui-button
              >
            </footer>
          </section>
        }
      </div>
    }
  `,
  styles: `
    .rp-loading {
      display: grid;
      gap: 10px;
      padding: var(--pad);
    }
    .rp-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: var(--gap);
    }
    .rp-card {
      display: grid;
      gap: 14px;
      box-shadow: var(--shadow-sm);
    }
    .rp-card__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--line);
    }
    .rp-card__head strong {
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .rp-card__money {
      display: grid;
      gap: 4px;
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-md);
      background: var(--well);
      font-size: var(--fs-sm);
    }
    .rp-card__money strong {
      font-size: var(--fs-xl);
      color: var(--ink);
    }
    .rp-card__money:first-of-type strong {
      color: var(--accent-text);
    }
    .rp-card__actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class RiderPayoutsComponent implements OnInit {
  private readonly api = inject(RidersApiService);
  private readonly dialogs = inject(DialogService);
  readonly actions = inject(RiderPayoutActionsService);

  readonly pending = signal<readonly RiderPendingPayout[]>([]);
  readonly isLoading = signal(true);
  /** Set when the pending list fails to load, so a failure is not shown as "No pending payouts" (#35). */
  readonly loadError = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loadError.set(null);
    this.api.getPendingPayouts().subscribe({
      next: (items) => {
        this.pending.set(items ?? []);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(showApiErrorToast(err, 'The server did not respond.'));
        this.isLoading.set(false);
      },
    });
  }

  averagePayoutKobo(item: RiderPendingPayout): number {
    return item.pendingDeliveries ? Math.round(item.totalPayoutKobo / item.pendingDeliveries) : 0;
  }

  process(rider: RiderPendingPayout): void {
    this.actions.process(rider, () => this.load());
  }

  viewDetails(rider: RiderPendingPayout): void {
    const data: RiderPayoutDetailDialogData = { rider, onChanged: () => this.load() };
    this.dialogs.open(RiderPayoutDetailDialogComponent, data);
  }
}
