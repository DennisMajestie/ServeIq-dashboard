import { A11yModule } from '@angular/cdk/a11y';
import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, Injectable, type Type, inject } from '@angular/core';
import { UiButtonComponent } from './button.component';

export interface ConfirmData {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly tone?: 'primary' | 'danger';
}

@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly dialog = inject(Dialog);

  /** Opens a component inside a CDK dialog with focus trap and focus restoration. */
  open<T, D extends object>(
    component: Type<T>,
    data: D,
    panelClass = 'ui-dialog-panel',
  ): DialogRef<unknown, T> {
    return this.dialog.open(component, {
      data,
      panelClass,
      hasBackdrop: true,
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }

  /** Opens a component in a bottom-sheet panel. */
  openBottomSheet<T, D extends object>(component: Type<T>, data: D): DialogRef<unknown, T> {
    return this.open(component, data, 'ui-bottom-sheet-panel');
  }

  /** Opens a confirm dialog and resolves true only when confirmed. */
  confirm(data: ConfirmData): Promise<boolean> {
    const ref = this.open(ConfirmDialogComponent, data);
    return new Promise<boolean>((resolve) => {
      ref.closed.subscribe((result) => resolve(result === true));
    });
  }
}

@Component({
  selector: 'app-ui-confirm-dialog',
  imports: [A11yModule, UiButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="ui-dialog"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="data.title"
      cdkTrapFocus
    >
      <h2>{{ data.title }}</h2>
      <p>{{ data.message }}</p>
      <div class="ui-dialog__actions">
        <app-ui-button variant="secondary" (click)="close(false)">{{
          data.cancelLabel ?? 'Cancel'
        }}</app-ui-button>
        <app-ui-button [variant]="data.tone ?? 'primary'" (click)="close(true)">{{
          data.confirmLabel ?? 'Confirm'
        }}</app-ui-button>
      </div>
    </div>
  `,
  styles: `
    .ui-dialog {
      min-width: 280px;
    }
    h2 {
      margin: 0;
      font-size: var(--fs-xl);
      color: var(--ink);
    }
    p {
      margin: 0;
      color: var(--muted);
    }
    .ui-dialog__actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 8px;
    }
  `,
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);

  close(result: boolean): void {
    this.ref.close(result);
  }
}
