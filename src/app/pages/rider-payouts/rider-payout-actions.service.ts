import { Injectable, inject, signal } from '@angular/core';
import {
  PayoutBatch,
  RiderPendingPayout,
  RidersApiService,
  showApiErrorToast,
} from '@ombria/shared';
import { ProcessPayoutRequest } from '@ombria/shared';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/toast.service';
import { DialogService } from '../../ui/dialog.service';
import { RiderPayoutCompleteDialogComponent } from './rider-payout-complete-dialog.component';
import { RiderPayoutProcessDialogComponent } from './rider-payout-process-dialog.component';
import { RiderPayoutResultDialogComponent } from './rider-payout-result-dialog.component';

@Injectable({ providedIn: 'root' })
export class RiderPayoutActionsService {
  private readonly api = inject(RidersApiService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  readonly processing = signal(false);
  /** Payout batches with a Mark Completed request in flight (#36 double-click guard). */
  readonly completingIds = signal<ReadonlySet<string>>(new Set());

  process(rider: RiderPendingPayout, onDone: () => void): void {
    if (this.processing()) return;
    this.dialogs
      .open(RiderPayoutProcessDialogComponent, {
        riderName: rider.riderName,
        totalKobo: rider.totalPayoutKobo,
      })
      .closed.subscribe((value) => {
        const data = value as ProcessPayoutRequest | undefined;
        if (!data) return;
        if (this.processing()) return;
        this.processing.set(true);
        this.api
          .processRiderPayout(rider.riderId, data)
          .pipe(finalize(() => this.processing.set(false)))
          .subscribe({
            next: (result) => {
              onDone();
              this.dialogs.open(RiderPayoutResultDialogComponent, {
                deliveriesPaid: result.deliveriesPaid,
                totalKobo: result.totalKobo,
                batchId: result.batch.id,
              });
            },
            error: (err: unknown) => {
              this.toasts.toast(showApiErrorToast(err, 'Could not process payout'), { warn: true });
            },
          });
      });
  }

  complete(batch: PayoutBatch, onDone: () => void): void {
    if (this.completingIds().has(batch.id)) return;
    this.dialogs.open(RiderPayoutCompleteDialogComponent, { batch }).closed.subscribe((value) => {
      const providerBatchId = typeof value === 'string' ? value.trim() : '';
      if (!providerBatchId || this.completingIds().has(batch.id)) return;
      this.setCompleting(batch.id, true);
      this.api
        .completePayoutBatch(batch.id, { providerBatchId })
        .pipe(finalize(() => this.setCompleting(batch.id, false)))
        .subscribe({
          next: () => {
            this.toasts.toast('Payout batch marked completed');
            onDone();
          },
          error: (err: unknown) =>
            this.toasts.toast(showApiErrorToast(err, 'Failed to complete payout batch'), {
              warn: true,
            }),
        });
    });
  }

  private setCompleting(id: string, completing: boolean): void {
    this.completingIds.update((ids) => {
      const next = new Set(ids);
      if (completing) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
