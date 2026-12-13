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
  showApiErrorToast,
} from '@ombria/shared';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import { ToastService } from '../../core/toast.service';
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
                      [disabled]="actions.completingIds().has(batch.id)"
                      [loading]="actions.completingIds().has(batch.id)"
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
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--well);
      font-size: var(--fs-sm);
    }
    .rp-credit {
      color: var(--good);
      font-weight: 700;
    }
    .rp-failure {
      flex-basis: 100%;
      margin: 0;
      padding: 8px 10px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-weight: 600;
    }
    .rp-detail-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      flex-wrap: wrap;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class RiderPayoutDetailDialogComponent implements OnInit {
  readonly data = inject<RiderPayoutDetailDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly api = inject(RidersApiService);
  readonly actions = inject(RiderPayoutActionsService);
  private readonly toasts = inject(ToastService);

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
    // Same empty fallbacks as before; failures are named and the backend message toasted (#35).
    const failed: { part: string; err: unknown }[] = [];
    const orFallback = <T>(source: Observable<T>, part: string, fallback: T): Observable<T> =>
      source.pipe(
        catchError((err: unknown) => {
          failed.push({ part, err });
          return of(fallback);
        }),
      );
    forkJoin({
      detail: orFallback<RiderPayoutDetail | null>(
        this.api.getRiderPendingPayouts(id),
        'pending deliveries',
        null,
      ),
      ledger: orFallback(this.api.getRiderLedger(id, 50), 'ledger', [] as RiderLedgerEntry[]),
      batches: orFallback(
        this.api.getRiderPayoutBatches(id, 20),
        'payout batches',
        [] as PayoutBatch[],
      ),
    }).subscribe(({ detail, ledger, batches }) => {
      if (failed.length) {
        this.toasts.toast(
          showApiErrorToast(
            failed[0].err,
            `Could not load ${failed.map((f) => f.part).join(', ')}.`,
          ),
          { warn: true },
        );
      }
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
