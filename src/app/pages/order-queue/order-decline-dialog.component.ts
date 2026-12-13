import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiTextareaComponent } from '../../ui/textarea.component';

@Component({
  selector: 'app-order-decline-dialog',
  imports: [UiButtonComponent, UiDialogComponent, UiFormFieldComponent, UiTextareaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Decline Order">
      <app-ui-form-field label="Reason for declining" for="oq-reason" [required]="true">
        <app-ui-textarea
          id="oq-reason"
          [rows]="4"
          placeholder="e.g. Out of stock, Kitchen unavailable, Incorrect order..."
          [value]="reason()"
          (valueChange)="reason.set($event)"
        />
      </app-ui-form-field>
      @if (error()) {
        <p class="oq-error" role="alert">{{ error() }}</p>
      }
      <div dialog-actions class="oq-actions">
        <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
        <app-ui-button (click)="submit()">Decline</app-ui-button>
      </div>
    </app-ui-dialog>
  `,
  styles: `
    .oq-error {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--r-sm);
      background: var(--bad-soft);
      color: var(--bad);
      font-size: var(--fs-sm);
      font-weight: 600;
    }
    .oq-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class OrderDeclineDialogComponent {
  private readonly ref = inject(DialogRef<{ declineReason: string } | undefined>);
  readonly reason = signal('');
  readonly error = signal('');

  close(value: { declineReason: string } | undefined): void {
    this.ref.close(value);
  }

  submit(): void {
    const declineReason = this.reason().trim();
    if (!declineReason) {
      this.error.set('Please provide a reason');
      return;
    }
    this.close({ declineReason });
  }
}
