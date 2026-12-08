import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  PayoutBatch,
  PayoutBatchStatus,
  PayoutProvider,
  RiderLedgerEntry,
  RiderPayoutDetail,
  RiderPendingPayout,
  RidersApiService,
  LedgerType,
} from '@ombria/shared';
import { catchError, forkJoin, of } from 'rxjs';
import { MoneyComponent } from '../../ui/money.component';
import { UiBadgeComponent } from '../../ui/badge.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiTabsComponent, UiTabItem } from '../../ui/tabs.component';
import { RiderPayoutActionsService } from './rider-payout-actions.service';

export interface RiderPayoutDetailDialogData {
  readonly rider: RiderPendingPayout;
  readonly onChanged?: () => void;
}

@Component({
  selector: 'app-rider-payout-detail-dialog',
  imports: [
    MoneyComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiDialogComponent,
    UiTabsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Payout details — ' + (rider().riderName || 'Rider')">
      @if (loading()) {
        <p>Loading payout details...</p>
      } @else {
        <app-ui-tabs [items]="tabs" [(active)]="activeTab" label="Payout detail sections" />
        @if (activeTab() === 'ledger') {
          <div class="rp-list">
            @for (entry of ledger(); track entry.id) {
              <div class="rp-row">
                <span>{{ entry.description || ledgerType(entry.type) }}</span>
                <span class="num" [class.rp-credit]="entry.amountKobo > 0">
                  @if (entry.amountKobo > 0) {
                    +
                  }
                  <app-money [kobo]="entry.amountKobo" />
                </span>
              </div>
            } @empty {
              <p>No ledger entries.</p>
            }
          </div>
        } @else if (activeTab() === 'batches') {
          <div class="rp-list">
            @for (batch of batches(); track batch.id) {
              <div class="rp-row">
                <span>
                  {{ providerLabel(batch.provider) }} ·
                  <app-ui-badge [tone]="batchTone(batch.status)">{{ batch.status }}</app-ui-badge>
                </span>
                <span>
                  <app-money [kobo]="batch.totalKobo" />
                  @if (batch.status === 'pending') {
                    <app-ui-button
                      size="sm"
                      variant="secondary"
                      [disabled]="actions.completing().has(batch.id)"
                      [loading]="actions.completing().has(batch.id)"
                      (click)="complete(batch)"
                    >
                      Mark Completed
                    </app-ui-button>
                  }
                </span>
                @if (batch.failureReason) {
                  <p class="rp-failure">{{ batch.failureReason }}</p>
                }
              </div>
            } @empty {
              <p>No payout batches.</p>
            }
          </div>
        } @else {
          <div class="rp-list">
            @for (delivery of detail()?.deliveries || []; track $index) {
              <div class="rp-row">
                <span>{{ deliveryLabel(delivery) }}</span>
                <span class="num"><app-money [kobo]="deliveryKobo(delivery)" /></span>
              </div>
            } @empty {
              <p>No pending deliveries.</p>
            }
          </div>
        }
      }
      <div dialog-actions class="rp-detail-actions">
        <app-ui-button
          variant="secondary"
          [disabled]="actions.processing()"
          [loading]="actions.processing()"
          (click)="process()"
        >
          Process Payout
        </app-ui-button>
        <app-ui-button (click)="close()">Close</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    p {
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .rp-list {
      display: grid;
      gap: 6px;
      margin-top: 12px;
      min-width: min(440px, 84vw);
    }
    .rp-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 0;
      border-bottom: 1px solid var(--line);
      font-size: var(--fs-sm);
    }
    .rp-credit {
      color: var(--good);
    }
    .rp-failure {
      flex-basis: 100%;
      color: var(--bad);
    }
    .rp-detail-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      flex-wrap: wrap;
    }
  `,
})
export class RiderPayoutDetailDialogComponent implements OnInit {
  readonly data = inject<RiderPayoutDetailDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly api = inject(RidersApiService);
  readonly actions = inject(RiderPayoutActionsService);

  readonly tabs: readonly UiTabItem[] = [
    { id: 'ledger', label: 'Ledger' },
    { id: 'batches', label: 'Payout Batches' },
    { id: 'pending', label: 'Pending Deliveries' },
  ];
  readonly activeTab = signal('ledger');
  readonly loading = signal(true);
  readonly rider = signal<RiderPendingPayout>(this.data.rider);
  readonly detail = signal<RiderPayoutDetail | null>(null);
  readonly ledger = signal<readonly RiderLedgerEntry[]>([]);
  readonly batches = signal<readonly PayoutBatch[]>([]);

  ngOnInit(): void {
    this.load(this.data.rider);
  }

  load(rider: RiderPendingPayout): void {
    this.rider.set(rider);
    this.loading.set(true);
    const id = rider.riderId;
    forkJoin({
      detail: this.api.getRiderPendingPayouts(id).pipe(catchError(() => of(null))),
      ledger: this.api.getRiderLedger(id, 50).pipe(catchError(() => of([]))),
      batches: this.api.getRiderPayoutBatches(id, 20).pipe(catchError(() => of([]))),
    }).subscribe(({ detail, ledger, batches }) => {
      this.detail.set(detail ?? { deliveries: [], totalPayoutKobo: 0 });
      this.ledger.set(ledger ?? []);
      this.batches.set(batches ?? []);
      this.activeTab.set('ledger');
      this.loading.set(false);
    });
  }

  close(): void {
    this.ref.close();
  }

  process(): void {
    this.actions.process(this.rider(), () => {
      this.load(this.data.rider);
      this.data.onChanged?.();
    });
  }

  complete(batch: PayoutBatch): void {
    this.actions.complete(batch, () => {
      this.load({
        riderId: this.data.rider.riderId,
        riderName: '',
        pendingDeliveries: 0,
        totalPayoutKobo: 0,
      });
      this.data.onChanged?.();
    });
  }

  deliveryLabel(delivery: any): string {
    return delivery.orderNumber || delivery.id?.slice(0, 8) || delivery.customerName || 'Delivery';
  }

  deliveryKobo(delivery: any): number {
    return delivery.totalKobo || delivery.payoutKobo || delivery.deliveryFeeKobo || 0;
  }

  ledgerType(type: LedgerType): string {
    return type === LedgerType.DELIVERY_EARNING ? 'Earning' : type.replaceAll('_', ' ');
  }

  providerLabel(provider: PayoutProvider): string {
    return provider.charAt(0).toUpperCase() + provider.slice(1);
  }

  batchTone(status: PayoutBatchStatus): 'good' | 'info' | 'bad' | 'neutral' {
    if (status === PayoutBatchStatus.COMPLETED) return 'good';
    if (status === PayoutBatchStatus.PROCESSING) return 'info';
    if (status === PayoutBatchStatus.FAILED) return 'bad';
    return 'neutral';
  }
}
