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
      <div
        class="confirm__mark"
        [class.confirm__mark--danger]="data.tone === 'danger'"
        aria-hidden="true"
      >
        ?
      </div>
      <h2>{{ data.title }}</h2>
      <p>{{ data.message }}</p>
      <div class="ui-dialog__actions">
        <app-ui-button variant="secondary" (click)="close(false)">{{
          data.cancelLabel ?? 'Cancel'
        }}</app-ui-button>
        <app-ui-button [variant]="data.tone === 'danger' ? 'danger' : 'brand'" (click)="close(true)">{{
          data.confirmLabel ?? 'Confirm'
        }}</app-ui-button>
      </div>
    </div>
  `,
  styles: `
    .ui-dialog {
      min-width: 300px;
      display: grid;
      justify-items: center;
      text-align: center;
      padding: 8px 4px 4px;
    }
    .confirm__mark {
      width: 72px;
      height: 72px;
      display: grid;
      place-items: center;
      border: 3px solid var(--brand);
      border-radius: var(--r-full);
      color: var(--brand);
      font-size: 40px;
      font-weight: 300;
      line-height: 1;
      margin-bottom: 16px;
    }
    .confirm__mark--danger {
      border-color: var(--bad);
      color: var(--bad);
    }
    h2 {
      margin: 0;
      font-size: var(--fs-xl);
      font-weight: 700;
      color: var(--ink);
    }
    p {
      margin: 8px 0 0;
      color: var(--muted);
      font-size: var(--fs-md);
    }
    .ui-dialog__actions {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-top: 22px;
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
