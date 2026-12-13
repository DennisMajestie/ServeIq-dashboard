import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PayoutBatch } from '@ombria/shared';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiInputComponent } from '../../ui/input.component';

export interface RiderPayoutCompleteDialogData {
  readonly batch: PayoutBatch;
}

@Component({
  selector: 'app-rider-payout-complete-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Mark payout completed">
      <app-ui-form-field label="Provider transfer reference" for="rp-complete-ref">
        <app-ui-input
          id="rp-complete-ref"
          [value]="reference()"
          (valueChange)="reference.set($event)"
        />
      </app-ui-form-field>
      <div dialog-actions class="rpc-actions">
        <app-ui-button variant="secondary" (click)="close('')">Cancel</app-ui-button>
        <app-ui-button [disabled]="!reference().trim()" (click)="close(reference().trim())">
          Mark Completed
        </app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .rpc-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class RiderPayoutCompleteDialogComponent {
  readonly data = inject<RiderPayoutCompleteDialogData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef<string>);
  readonly reference = signal('');

  close(value: string): void {
    this.ref.close(value);
  }
}
