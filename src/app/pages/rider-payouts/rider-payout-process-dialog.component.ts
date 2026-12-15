import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PayoutProvider, ProcessPayoutRequest } from '@ombria/shared';
import { MoneyComponent } from '../../ui/money.component';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiOption, UiSelectComponent } from '../../ui/select.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';
import { RiderPayoutActionsService } from './rider-payout-actions.service';

export interface RiderPayoutProcessDialogData {
  readonly riderName: string;
  readonly totalKobo: number;
}

const PROVIDERS: readonly UiOption[] = [
  { value: PayoutProvider.MANUAL, label: 'Manual' },
  { value: PayoutProvider.PAYSTACK, label: 'Paystack' },
  { value: PayoutProvider.FLUTTERWAVE, label: 'Flutterwave' },
];

@Component({
  selector: 'app-rider-payout-process-dialog',
  imports: [
    MoneyComponent,
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiInputComponent,
    UiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog [title]="'Process payout — ' + data.riderName">
      <p>Total to pay: <app-money [kobo]="data.totalKobo" /></p>
      <app-ui-form-field label="How are you paying?" for="rp-provider">
        <app-ui-select
          id="rp-provider"
          [options]="providers"
          [value]="provider()"
          (valueChange)="onProvider($event)"
        />
      </app-ui-form-field>
      <app-ui-form-field label="Transfer reference (optional)" for="rp-reference">
        <app-ui-input
          id="rp-reference"
          [value]="reference()"
          (valueChange)="reference.set($event)"
        />
      </app-ui-form-field>
      <div dialog-actions class="rp-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button
          [disabled]="actions.processing()"
          [loading]="actions.processing()"
          (click)="confirm()"
        >
          {{ actions.processing() ? 'Processing...' : 'Process Payout' }}
        </app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    p {
      margin: 0 0 4px;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--accent-soft);
      color: var(--accent-text);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .rp-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class RiderPayoutProcessDialogComponent {
  readonly data = inject<RiderPayoutProcessDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<ProcessPayoutRequest | undefined>);
  readonly actions = inject(RiderPayoutActionsService);
  readonly providers = PROVIDERS;
  readonly provider = signal<PayoutProvider>(PayoutProvider.MANUAL);
  readonly reference = signal('');

  close(value: ProcessPayoutRequest | undefined): void {
    this.ref.close(value);
  }

  onProvider(value: string): void {
    if (
      value === PayoutProvider.MANUAL ||
      value === PayoutProvider.PAYSTACK ||
      value === PayoutProvider.FLUTTERWAVE
    ) {
      this.provider.set(value);
    }
  }

  confirm(): void {
    if (this.actions.processing()) return;
    const providerBatchId = this.reference().trim();
    this.close({ provider: this.provider(), providerBatchId: providerBatchId || undefined });
  }
}
