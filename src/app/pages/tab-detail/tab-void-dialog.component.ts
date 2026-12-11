import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field.component';
import { UiTextareaComponent } from '../../ui/textarea.component';

export interface TabVoidDialogData {
  readonly orderCount: number;
}

@Component({
  selector: 'app-tab-void-dialog',
  imports: [
    UiButtonComponent,
    UiDialogComponent,
    UiFormFieldComponent,
    UiTextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Void Tab?" [centered]="true">
      <p class="void-warning">
        @if (data.orderCount > 0) {
          This will void the tab, release the table, and restore stock for
          {{ data.orderCount }} ordered item{{ data.orderCount === 1 ? '' : 's' }}. Cannot be
          undone.
        } @else {
          This will void the tab and release the table. Cannot be undone.
        }
      </p>
      <form (submit)="submit($event)">
        <app-ui-form-field
          label="Reason for voiding"
          for="void-reason"
          [required]="true"
          [error]="error()"
        >
          <app-ui-textarea
            id="void-reason"
            [rows]="3"
            placeholder="e.g. Customer walked out"
            [value]="reason()"
            (valueChange)="reason.set($event)"
          />
        </app-ui-form-field>
        <div dialog-actions class="void-actions">
          <app-ui-button variant="secondary" (click)="close(undefined)">Cancel</app-ui-button>
          <app-ui-button variant="danger" type="submit" [disabled]="!reason().trim()"
            >Void Tab</app-ui-button
          >
        </div>
      </form>
    </app-ui-dialog>
  `,
  styles: `
    .void-warning {
      margin: 0 0 16px;
      color: var(--muted);
      font-size: var(--fs-md);
    }
    .void-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-top: 16px;
    }
  `,
})
export class TabVoidDialogComponent {
  readonly data = inject<TabVoidDialogData>(DIALOG_DATA);
  private readonly ref = inject<DialogRef<string | undefined>>(DialogRef);

  readonly reason = signal('');
  readonly error = signal('');

  submit(event: Event): void {
    event.preventDefault();
    const reason = this.reason().trim();
    if (!reason) {
      this.error.set('Please give a reason for voiding this tab.');
      return;
    }
    this.close(reason);
  }

  close(value: string | undefined): void {
    this.ref.close(value);
  }
}
