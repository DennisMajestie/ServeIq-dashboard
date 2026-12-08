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
  readonly completing = signal<ReadonlySet<string>>(new Set());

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
        this.processing.set(true);
        this.api.processRiderPayout(rider.riderId, data).subscribe({
          next: (result) => {
            this.processing.set(false);
            onDone();
            this.dialogs.open(RiderPayoutResultDialogComponent, {
              deliveriesPaid: result.deliveriesPaid,
              totalKobo: result.totalKobo,
              batchId: result.batch.id,
            });
          },
          error: (err: unknown) => {
            this.processing.set(false);
            this.toasts.toast(showApiErrorToast(err, 'Could not process payout'), { warn: true });
          },
        });
      });
  }

  complete(batch: PayoutBatch, onDone: () => void): void {
    this.dialogs.open(RiderPayoutCompleteDialogComponent, { batch }).closed.subscribe((value) => {
      const providerBatchId = typeof value === 'string' ? value.trim() : '';
      if (!providerBatchId) return;
      if (this.completing().has(batch.id)) return;
      this.completing.update((s) => new Set(s).add(batch.id));
      this.api
        .completePayoutBatch(batch.id, { providerBatchId })
        .pipe(finalize(() => this.clearCompleting(batch.id)))
        .subscribe({
          next: () => {
            this.toasts.toast('Payout batch marked completed');
            onDone();
          },
          error: () => this.toasts.toast('Failed to complete payout batch', { warn: true }),
        });
    });
  }

  private clearCompleting(id: string): void {
    this.completing.update((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  }
}
