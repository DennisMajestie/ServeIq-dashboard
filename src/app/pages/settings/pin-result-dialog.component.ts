import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UiButtonComponent } from '../../ui/button.component';
import { UiDialogComponent } from '../../ui/dialog.component';

@Component({
  selector: 'app-pin-result-dialog',
  imports: [UiButtonComponent, UiDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-ui-dialog title="Staff PIN">
      <p>
        PIN: <strong>{{ data.pin }}</strong>
      </p>
      <div dialog-actions><app-ui-button (click)="close()">Done</app-ui-button></div>
    </app-ui-dialog>
  `,
  styles: `
    p {
      color: var(--muted);
    }
    strong {
      color: var(--ink);
      font-family: var(--font-mono, monospace);
    }
  `,
})
export class PinResultDialogComponent {
  readonly data = inject<{ pin: string }>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);

  close(): void {
    this.ref.close();
  }
}
